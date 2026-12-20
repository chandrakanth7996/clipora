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

## What exists in Phase 1

- Vite + React 19 + TypeScript (strict) + Tailwind CSS v4
- Editor layout: top bar, media panel, preview stage with aspect-ratio control, timeline, properties panel, status bar
- `src/types/project.ts` — the domain model and derived-value helpers
- `src/store/editorStore.ts` — project name, aspect ratio, clip list
- Placeholder folders for services and features, each with a `.gitkeep`

## What is deliberately absent

FFmpeg.wasm, file import, video playback, trim, split, merge, export, IndexedDB persistence, routing, authentication. Each arrives in the milestone named in `PRD.md` section 15.

## Deferred decisions

- shadcn/ui: not installed in Phase 1. Add with `npx shadcn@latest init` when the first real dialog or form needs it.
- Router: not installed. The app is one screen. Add when a landing page or project list appears.
- Testing: Vitest and Playwright arrive in Milestone 5.
