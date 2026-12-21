# Browser support

What has actually been verified, on what, and what to check before claiming more.

## Verified

| Area | Chromium | Firefox | Safari |
|---|---|---|---|
| Import, metadata, poster frame | Yes | Not run | Not run |
| Trim, split, reorder, delete | Yes | Not run | Not run |
| Sequence playback | Yes | Not run | Not run |
| Text overlay, preview and export | Yes | Not run | Not run |
| Music, mix and fade | Yes | Not run | Not run |
| Export, progress, cancel, download | Yes | Not run | Not run |
| Autosave and restore | Yes | Not run | Not run |
| Undo and redo | Yes | Not run | Not run |

"Chromium" here means headless Chromium driven by Playwright, on Linux. The
versions of Firefox and Safari are unverified — that is the honest state of the
project, and the reason the e2e suite exists.

## Running the checks yourself

```bash
npx playwright install chromium firefox webkit
npm run test:e2e
```

Add the projects you want to `playwright.config.ts`:

```ts
projects: [
  { name: 'chromium', use: { ...devices['Desktop Chrome'] } },
  { name: 'firefox', use: { ...devices['Desktop Firefox'] } },
  { name: 'webkit', use: { ...devices['Desktop Safari'] } },
],
```

To use a browser you already have instead of Playwright's download:

```bash
CLIPORA_CHROMIUM=/usr/bin/chromium npm run test:e2e
```

## What is most likely to break, and where to look

**Safari and IndexedDB.** Safari evicts site data after seven days without a
visit, so a saved project can disappear. The restore banner simply will not
appear — nothing breaks, but the promise of "your work is still here" is weaker
on Safari than on Chrome. Worth a line of copy in the UI eventually.

**Safari and `decodeAudioData` on MP4.** Used only in my own verification
scripts, not in the app. Not a risk to users.

**Autoplay.** The preview calls `video.play()` and `audio.play()` from a click,
so it is fine. The e2e suite passes `--autoplay-policy=no-user-gesture-required`
to make headless runs deterministic; a real browser does not need it.

**`canvas.roundRect`.** Used by the text backing plate. There is a `fillRect`
fallback for browsers without it, so text still renders — just with square
corners. Chrome 99+, Firefox 112+, Safari 16+ have it.

**Memory.** FFmpeg.wasm's heap caps near 2 GB regardless of browser. Safari is
the tightest on memory and the most likely to fail a long export. The pre-flight
check warns before that happens, but the thresholds were set by reasoning, not by
testing on Safari.

**Colour looks.** The preview uses a CSS filter and the export uses FFmpeg
`eq`/`colorbalance`. Both are supported everywhere; the two just do not match
exactly. This is a known approximation, not a bug.

## WebCodecs — evaluated, not adopted

WebCodecs (`VideoDecoder` / `VideoEncoder`) would replace the FFmpeg.wasm encode
path with hardware-accelerated decoding and encoding. It is genuinely faster —
typically several times — and it avoids the 2 GB wasm heap entirely, which is the
single biggest constraint on the product.

It is not in this version because it is not a swap, it is a rewrite of the export
engine:

- WebCodecs gives you raw decode and encode primitives, not a pipeline. You
  would own frame scheduling, timestamps, audio mixing and MP4 muxing (through
  `mp4-muxer` or `mp4box.js`).
- The filter graph — trim, scale, pad, looks, text, concat, audio mix — has to be
  rebuilt by hand on a canvas, and it has to match the current output exactly.
- Browser support is good but uneven, so FFmpeg.wasm has to stay as the fallback,
  which means maintaining two export paths.

The right time to do it is when a real user hits the memory ceiling, or when
export speed becomes the thing people complain about. Until then, one working
path beats two half-finished ones.

## Transitions — why they are still missing

`xfade` is easy in the export. The problem is the preview: the editor plays the
timeline with a single `<video>` element, so it cannot show two clips
cross-fading at once. Shipping transitions that only appear after export would
break the rule this project has kept since Milestone 3 — that the canvas shows
what the file will contain.

Doing it properly means a two-element preview that ping-pongs between sources and
cross-fades their opacity, plus a playback engine that keeps both in sync. That
is a feature in its own right, not a compatibility fix.
