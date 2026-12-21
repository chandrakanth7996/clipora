# Clipora

A free, privacy-first video editor that runs entirely in your browser. Import a clip, trim it, arrange it, export an MP4 — and the video never leaves your device.

**Status: v1.9.0 — premium light interface, persistence hygiene.** Import, trim, split, reorder, play and export an MP4 — all in the browser with FFmpeg.wasm. Test suite, error boundary and export pre-flight checks are in. See [docs/PRD.md](docs/PRD.md) for the full plan.

---

## Requirements

- **Node.js 20.19+** (or 22.12+). Check with `node -v`.
- npm 10+ (ships with Node).

## Run it locally

```bash
npm install
npm run dev
```

Open the URL it prints, usually http://localhost:5173.

## Scripts

| Command | What it does |
|---|---|
| `npm run dev` | Dev server with hot reload |
| `npm run build` | Typecheck, then production build into `dist/` |
| `npm run preview` | Serve the production build locally |
| `npm run typecheck` | TypeScript only, no emit |
| `npm run lint` | ESLint over the project |

## Project structure

```
clipora/
├── public/                     static assets served as-is
├── src/
│   ├── app/                    application shell (App.tsx)
│   ├── components/
│   │   ├── common/             EmptyState, PanelHeader
│   │   ├── editor/             EditorLayout — the screen composition
│   │   ├── media-library/      imported media panel
│   │   ├── preview/            preview stage and canvas controls
│   │   ├── properties/         selected-clip panel
│   │   ├── timeline/           timeline and clip track
│   │   └── toolbar/            top bar
│   ├── features/               feature modules (empty until Milestone 2)
│   ├── services/               ffmpeg, media, storage (empty until Milestone 2)
│   ├── store/                  Zustand project state
│   ├── styles/                 Tailwind entry
│   ├── types/                  domain model
│   └── utils/                  cn(), formatting helpers
├── docs/
│   ├── PRD.md                  product requirements — source of truth
│   └── ARCHITECTURE.md         layers and the rules that hold them
├── index.html
├── vite.config.ts
├── tsconfig.json
└── eslint.config.js
```

Folders marked "empty until Milestone 2" contain a `.gitkeep` so they survive in git.

## Path alias

`@/` maps to `src/`. Use it everywhere instead of `../../`:

```ts
import { useEditorStore } from '@/store/editorStore';
```

## Git workflow

The repository is already initialised. Daily loop:

```bash
git pull
# ... work ...
git add .
git commit -m "feat(media): import video and read metadata"
git push
```

Each milestone gets a branch, then a pull request into `main`:

```bash
git checkout -b feat/milestone-2-media-import
# ... work ...
git add .
git commit -m "feat(media): import video and read metadata"
git push -u origin feat/milestone-2-media-import
```

Commit messages follow Conventional Commits: `feat:`, `fix:`, `chore:`, `docs:`, `refactor:`, `test:`. Scope in brackets where it helps — `feat(timeline): drag to reorder clips`.

Clone on another machine:

```bash
git clone https://github.com/chandrakanth7996/clipora.git
cd clipora
npm install
npm run dev
```

`node_modules/` and `dist/` are ignored. Never commit either.

## Tests

```bash
npm test           # unit tests, jsdom, no browser needed
npm run test:watch
npm run test:e2e   # Playwright: builds, serves and drives the real app
```

138 unit tests cover the export command builder, the project model and its
transition maths, the store's clip, history and transition operations, project
storage, file validation, formatting, the clip block and the error boundary.

11 end-to-end tests drive the built app in a real browser: import, a refused file,
drag-trim, split with undo and redo, delete, adding text and checking the canvas
actually paints, adding a transition, a full export to a downloadable MP4, and
autosave with restore, and a privacy check that no media leaves the origin.

The e2e suite needs browsers once:

```bash
npx playwright install chromium
```

Or point it at one you already have: `CLIPORA_CHROMIUM=/usr/bin/chromium npm run test:e2e`.

See [docs/BROWSER-SUPPORT.md](docs/BROWSER-SUPPORT.md) for what is verified in
which browser, and what to check before claiming Firefox or Safari support.

## Text overlays

Add text with **+ Text** in the timeline toolbar, then edit it in the inspector:
content, one of nine positions (or drag it on the canvas), size, colour, weight, a
backing plate, and its start and end.

The important part is how it renders. The browser draws the text onto a canvas
with `services/text/render.ts`, and the export renders the *same* function to a
transparent PNG at the output resolution, which FFmpeg composites over the
sequence with a time window. Preview and export share one renderer, so they
cannot drift apart — the usual failure in editors that draw text twice, once in
DOM and once in a filter.

The trade-off: no `drawtext`, so no font file to bundle and no escaping rules to
get wrong, but one PNG per overlay held in memory during the encode.

## Transitions

A transition sits on the boundary after a clip and joins it to the next one.
Fade, Wipe and Slide, 0.2–2 seconds, never more than half of either clip.

The important consequence: **the clips overlap**, so adding a transition makes
the project shorter by its duration. That is how `xfade` works and how every
real editor behaves, and it means the timeline maths — clip starts, total
duration, which clip is under the playhead — all take the overlaps into account.

The preview uses two stacked `<video>` elements: one plays the timeline, the
other fades in during the overlap. The export uses `xfade` and `acrossfade` with
the same offsets. Boundaries without a transition are joined pairwise with
`concat`, so transitions and hard cuts coexist in one timeline.

## Looks, volume and export presets

Each clip can carry a colour look (Warm, Cool, Mono, Vivid, Fade) and its own
volume. The export dialog offers a resolution cap (Source / 1080p / 720p / 480p)
and a quality preset (CRF 18 / 23 / 28).

Colour is the one place where preview and export are **not** pixel-identical: the
preview uses a CSS filter and the export uses FFmpeg's `eq`/`colorbalance`. They
are close, not equal — a CSS filter cannot express exactly what `eq` does. The
inspector says so. Everything geometric — trim, scale, pad, text, transitions of
volume — stays exact.

Colour is the only approximation in the app; everything else — trim, scale,
padding, text and transitions — is produced by the same rules in both places.

## Music

**Add music** in the inspector takes an MP3, M4A, WAV, OGG or FLAC and places it
under the whole project, with a volume slider and a fade-out at the end.

The music loops in the export, so a 30-second track covers a two-minute project,
and it is mixed with `amix ... normalize=0` so the clip audio keeps its level
instead of both being halved. The trade-off is deliberate: no sidechain
compression, so the music does not duck under speech. Ducking is on the list for
a later version; a fixed level is predictable and cheap to reason about.

The preview keeps a hidden `<audio>` element in step with the video: the video is
the master clock and the music corrects itself when it drifts more than 250 ms.

## Design

A light studio: white panels on a warm off-white window, one violet accent, and a
dark canvas so video colour is judged honestly rather than against a tinted
surround. Inter Variable throughout, Lucide icons behind a single wrapper that
fixes stroke weight, a 4/8 px spacing rhythm, 16 px panels and 12 px controls.

Colour, type and spacing live as tokens in `src/styles/index.css`. Components use
those tokens rather than raw values, so the whole interface can be retuned in one
place. Selected states always pair colour with a border or a `aria-pressed`, so
they are never communicated by hue alone.

## Autosave and recovery

The project is written to IndexedDB about a second after you stop editing, media
included. On the next visit a banner offers to restore it; nothing is restored
without your say-so. If the browser refuses to store the files (quota), the
timeline structure is kept and the media is dropped, and the banner says how many
clips could not come back.

Undo and redo cover every structural edit: import, trim, split, reorder, delete,
aspect ratio and the project name. `Ctrl+Z` / `Ctrl+Shift+Z`. A burst of small
edits — dragging a trim handle — collapses into a single undo step.

## How export works

Encoding runs in the browser with FFmpeg.wasm (single-threaded core, H.264 + AAC, MP4).

The 31 MB wasm core and the FFmpeg worker are not committed. `npm install` runs `scripts/copy-ffmpeg-core.mjs`, which copies them out of `node_modules` into `public/ffmpeg/`. If that folder is missing, run:

```bash
node scripts/copy-ffmpeg-core.mjs
```

Nothing is uploaded: the core is served from your own origin, and the video bytes only move between the page and a Web Worker.

## Known limits

- Files up to roughly 5 minutes or 300 MB. The wasm memory ceiling is about 2 GB;
  the export dialog warns past 350 MB and refuses past 800 MB.
- Desktop browsers only: Chrome 100+, Edge 100+, Firefox 115+, Safari 16.4+.
  Only Chromium is verified — see [docs/BROWSER-SUPPORT.md](docs/BROWSER-SUPPORT.md).
- Single video track, one text lane, one music track. No image overlays, no
  multi-track compositing, no keyframes, no captions.
- Colour looks are approximated in the preview (CSS) versus the export (FFmpeg).
- The preview runs at whatever the source decodes at; there is no proxy media.

## Deploying

The build is static files, but the FFmpeg core is a 31 MB wasm file, which rules
out hosts with small per-file limits — Cloudflare Pages caps files at 25 MiB and
will reject this build. Vercel is configured and recommended. See
[docs/DEPLOYMENT.md](docs/DEPLOYMENT.md) for the settings, headers and the
verification checklist.

```bash
npm run build     # prebuild copies the FFmpeg core, then Vite builds to dist/
```

## Documentation

- [Product audit](docs/PRODUCT_AUDIT.md)
- [Roadmap](docs/ROADMAP.md)
- [Product requirements](docs/PRD.md)
- [Architecture](docs/ARCHITECTURE.md)
- [Browser support](docs/BROWSER-SUPPORT.md)
- [Deployment](docs/DEPLOYMENT.md)

## Licence

Not yet chosen. FFmpeg.wasm is typically built with GPL components; review before distributing commercially. See PRD section 8.4.
