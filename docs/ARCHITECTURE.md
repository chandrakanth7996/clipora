# Clipora — Architecture

Companion to `PRD.md`. This describes how the code is organised and the rules that keep it that way. It grows with each milestone.

## Shape of the system

There is no backend. The deployed artifact is a set of static files. The user's browser is the entire runtime.

```
┌─────────────────────────────────────────────────┐
│ Browser                                          │
│                                                  │
│  React UI  ──▶  Store (Zustand)  ──▶  Services   │
│  components      project state        ffmpeg     │
│                                       media      │
│                                       storage    │
│                                                  │
│  Device storage: Blobs in memory, IndexedDB      │
└─────────────────────────────────────────────────┘
```

## Layers

| Layer | Folder | May import | Must not |
|---|---|---|---|
| App shell | `src/app` | components, store | call services directly |
| Components | `src/components` | store, types, utils | contain FFmpeg command strings |
| Features | `src/features` | store, services, types | render full page layout |
| Services | `src/services` | types, utils | import React |
| Store | `src/store` | types | import services or components |
| Types | `src/types` | nothing | — |
| Utils | `src/utils` | nothing | — |

The dependency arrow points one way: components → store → services. A service never reaches back into the UI.

## Rules that prevent the known bugs

**1. Timeline position is derived, never stored.** `clipTimelineStart()` in `src/types/project.ts` sums the durations of preceding clips. Storing a `timelinePosition` field as well creates a second source of truth that drifts after every reorder.

**2. Source time and timeline time never mix.** A `Clip` stores `sourceInSec` and `sourceOutSec` only — positions inside the original file. Where the clip sits in the sequence is computed.

**3. Assets and clips are separate.** One `MediaAsset` can back many `Clip`s with different ranges. Deleting a clip never touches the asset.

**4. Preview does not go through FFmpeg.** Preview uses an HTML5 `<video>` element with `currentTime` and playback ranges. FFmpeg runs once, at export, in a Web Worker.

**5. All media processing is behind `src/services`.** Components ask for an outcome; they do not build filter graphs.

## What exists today

- **Import** — video via picker or window-wide drop, audio for the music track,
  metadata and a poster frame read locally
- **Timeline** — clips with trim, split, reorder, delete; transitions on the
  boundaries between them; text overlays on their own lane
- **Preview** — two stacked `<video>` elements cross-fading at transitions, a
  canvas text layer, a hidden `<audio>` kept in step with the video
- **Export** — FFmpeg.wasm in a worker: per-clip trim/scale/pad/look, pairwise
  `concat` or `xfade`, text composited from browser-rendered PNGs, music mixed
  with `amix`, progress, cancel, download
- **State** — Zustand store with an undo history, debounced autosave to
  IndexedDB (project and media), and a restore offer on the next visit
- **Quality** — 138 unit tests, 10 Playwright tests, strict TypeScript, ESLint

### Layer rules in practice

| Concern | Lives in | Never |
|---|---|---|
| FFmpeg command building | `services/ffmpeg/exportPlan.ts` | touches the DOM |
| FFmpeg lifecycle | `services/ffmpeg/client.ts` | knows about clips |
| Text rendering | `services/text/render.ts` | knows about React |
| Persistence | `services/storage/projectStore.ts` | knows about UI |
| Playback | `features/timeline/useTimelinePlayback.ts` | builds filter graphs |

The preview and the export both call `services/text/render.ts`. That is
deliberate: text drawn twice by two different renderers is the classic way these
apps drift apart.

## Deferred decisions

- shadcn/ui: never adopted. The components are hand-built with Tailwind; the
  dialogs and menus are small enough not to need it.
- Router: not installed. The app is one screen. Add when a landing page or project list appears.
- Testing: Vitest and Playwright arrive in Milestone 5.
