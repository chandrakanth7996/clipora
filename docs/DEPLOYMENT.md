# Deploying Clipora

The build is a folder of static files. There is no server, no database and no
runtime environment to configure. The only unusual part is a 31 MB WebAssembly
file, and that decides which hosts will accept the site.

## Why Vercel and not Cloudflare Pages

The PRD originally named Cloudflare Pages. It cannot host this build.

Cloudflare Pages enforces a **hard 25 MiB limit on every individual file**. The
FFmpeg core (`ffmpeg-core.wasm`) is about 31 MB, so the deploy fails with
`Asset "/ffmpeg/core/ffmpeg-core.wasm" is over the 25MB limit`. This is not a
plan limit — a paid plan does not lift it.

Vercel's Hobby plan allows 100 MB per uploaded file, and build output files have
no per-file ceiling, so a 31 MB asset is fine.

The workaround on Cloudflare would be to host the core in an R2 bucket and point
`coreURL`/`wasmURL` at it. That adds an external service, a CORS configuration
and a second thing to break. Not worth it for v1.

Netlify is also possible but it recommends staying under 10 MB per file and
warns that larger files "may cause the deploy to stall". Avoid it for this
project.

## Deploying to Vercel

### One-time setup

1. Push the repository to GitHub (it already is).
2. In Vercel: **Add New → Project → Import** the `clipora` repository.
3. Vercel reads `vercel.json` and the settings below. Confirm them:

   | Setting | Value |
   |---|---|
   | Framework preset | Vite |
   | Build command | `npm run build` |
   | Output directory | `dist` |
   | Install command | `npm install` |
   | Node version | 20.x (from `engines` and `.nvmrc`) |

4. Deploy.

### What happens during a build

`npm install` runs `postinstall`, and `npm run build` runs `prebuild`. Both run
`scripts/copy-ffmpeg-core.mjs`, which copies the FFmpeg worker and wasm core out
of `node_modules` into `public/ffmpeg/`. Those files are gitignored, so a fresh
clone has no core until one of those steps runs. Vercel always runs install
before build, so the core is always present in the output.

If a build ever fails with a missing `public/ffmpeg`, that script did not run.
Check the install step in the build log.

### Cache headers

Set in `vercel.json`:

- `/assets/*` — hashed by Vite, cached for a year, immutable.
- `/ffmpeg/*` — cached for 7 days with `stale-while-revalidate`. Long enough to
  avoid re-downloading 31 MB on every visit, short enough that upgrading the
  core reaches users within a week. If you need instant propagation, fingerprint
  the path in `copy-ffmpeg-core.mjs` instead.
- `/index.html` — `no-cache`, so a deploy is picked up immediately.

### If you add a Content-Security-Policy

WebAssembly is blocked unless the policy includes `'wasm-unsafe-eval'`:

```
Content-Security-Policy: script-src 'self' 'wasm-unsafe-eval'; worker-src 'self' blob:;
```

There is no CSP in `vercel.json` today, so this only matters if you add one.

### Cross-origin isolation

Not needed. Clipora uses the single-threaded FFmpeg core, which does not require
`SharedArrayBuffer`, so no `Cross-Origin-Opener-Policy` or
`Cross-Origin-Embedder-Policy` headers are set. Adding them would break nothing
but buys nothing either.

## Custom domain

1. Vercel → Project → Settings → Domains → add your domain.
2. Point the DNS record Vercel shows you (an `A` record or a `CNAME`).
3. HTTPS is provisioned automatically.

Nothing in the app depends on the hostname, so this is purely cosmetic.

## Rolling back

Vercel keeps every deployment. Project → Deployments → pick an earlier one →
**Promote to Production**. There is no database migration to reverse, so a
rollback is instant and complete.

## Verifying a deploy

1. Open the URL. The footer must show the version you expect — `v1.0.0` for the
   first release. A stale footer means a cached page.
2. Import a short video. It should appear with a thumbnail and a duration.
3. Trim it, export, download. The first export pauses while the 31 MB core
   downloads; the second is fast because the file is cached.
4. Open DevTools → Network, clear it, and repeat steps 2–3. Every request should
   be to your own domain. No request should carry video bytes anywhere.

## Cost

Hobby plan: free, including 100 GB of bandwidth per month. The core is 31 MB, so
that is roughly 3,000 first-time visitors before bandwidth matters, and far more
once browsers cache it.

Hobby is for **non-commercial** use. If Clipora ever takes payments, adds ads or
becomes a business, that is the point to move to Pro.

## What is not deployed

Nothing else is needed. There are no accounts and no cloud storage: a project
lives in the browser's IndexedDB on one machine and is offered back the next time
that browser opens the site. Closing the tab does not lose it, but clearing site
data, using private mode, or opening the site on another device does.

Safari evicts site data after seven days without a visit, so the promise is
weaker there. See [BROWSER-SUPPORT.md](BROWSER-SUPPORT.md).
