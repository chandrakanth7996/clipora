# Clipora — Product and Technical Audit

**Version audited:** 1.8.0 (local source, the source of truth)
**Date:** 21 December 2026
**Method:** every finding below was read from the source at the cited file and line, or reproduced by running the app. Nothing here is inferred from documentation.

---

## 1. What the product actually is

| Measure | Value |
|---|---|
| Source files under `src/` | 55 (38 non-test) |
| Lines of application code | ~5,500 |
| Unit tests | 138 across 10 files |
| End-to-end tests | 11 (Playwright, Chromium) |
| Dependencies | 7 runtime, 16 development |
| Bundle | 312 KB JS (96 KB gzip), 40 KB CSS |
| Hosting requirement | static files + a 31 MB wasm core |

**Implemented and verified:** import (picker and window-wide drop), local metadata probing, poster frames chosen by luminance, single video track with trim/split/reorder/delete, transitions (fade/wipe/slide) with overlap semantics, text overlays with nine positions and drag-to-place, background music with volume and fade, colour looks, per-clip volume, aspect ratios, sequence playback across clips, undo/redo with coalescing, debounced autosave to IndexedDB with media, restore offer, export to MP4 with resolution and quality presets, progress, cancel and download, error boundary, export pre-flight limits, privacy test.

That is a real editing loop, not a demo. The weak points are in what surrounds it — project management, accessibility, and a few resource-handling bugs.

---

## 2. Findings

Severity: **P0** blocks core functionality or creates a serious reliability failure. **P1** required before public launch. **P2** important improvement. **P3** future.

### P0 — none

I looked for a genuine blocker and did not find one. The core loop — import, edit, preview, export — works and is covered by tests on Chromium. Calling something P0 to look thorough would be dishonest, so this section is deliberately empty. The nearest thing to a reliability failure is P1-2 below.

### P1 — required before launch

**P1-1. Object URLs are leaked on every page load with a saved project.**
`src/features/project/useProjectRestore.ts:66` calls `rebuild(project)` only to count how many clips would be lost. `rebuild` creates a `URL.createObjectURL` for every stored asset (line 30) and the array is discarded. Those URLs are never revoked. A project with five media files leaks five object URLs, each pinning its blob in memory, on every load until navigation.

**P1-2. A split silently discards the transition on that boundary.**
`src/store/editorStore.ts` — `splitClipAt` filters transitions with `afterClipId !== clip.id` and then maps over the survivors looking for `afterClipId === clip.id`. That condition can never be true after the filter, so the map is dead code and the transition is dropped instead of moving to the right-hand clip. Cutting a clip where a transition sits loses the transition with no message.

**P1-3. `selectedOverlayId` can hold `undefined`, which its type forbids.**
`src/store/editorStore.ts:304`: `set({ selectedClipId, selectedOverlayId: selectedClipId ? null : undefined })`. Zustand merges the object, so `undefined` is written into state rather than skipped. The declared type is `string | null`. Nothing breaks today because comparisons are by id, but it is a type lie that will bite the first code that does `=== null`.

**P1-4. The export dialog is not accessible.**
No focus trap, no `aria-live` for progress, no `role="progressbar"`. Tab escapes the modal into the editor behind it; a screen reader gets no announcement when export starts, progresses or completes. Verified by grep across `src/components`: zero matches for `aria-live`, `role="progressbar"` or any trap.

**P1-5. Five core modules have no unit tests.**
`useTimelinePlayback.ts`, `useExport.ts`, `services/media/ingest.ts`, `useAutosave.ts` and `PreviewStage.tsx` are exercised only through end-to-end tests. Those catch breakage but not edge cases: a clip shorter than a transition, a seek past the end, a quota failure mid-save. The playback engine in particular is the most intricate code in the app and has no direct test.

**P1-6. Removing music never releases its file.** *Resolved in 1.9.0.*
`removeMusic` clears the track but leaves the audio asset in `assets`, so the blob stays in IndexedDB through every subsequent autosave. Repeat across projects and the storage quota fills with orphans. The fallback is `structure-only`, which quietly stops persisting media.

**P1-7. Below 1180 px the inspector is unreachable.**
The properties panel is hidden by a media query with no alternative. On a 1024 px laptop the user can still trim, but cannot change a look, edit text, adjust music or add a transition. This is a functional loss, not a layout preference.

### P2 — important improvements

**P2-1. Autosave rewrites every media blob on every save.** *Resolved in 1.9.0.* `useAutosave.ts:64` maps all assets through `toStoredAsset`, which includes the `Blob`. A 200 MB project is re-cloned into IndexedDB 1.2 s after every edit. It works; it is wasteful and the main reason saving a large project feels heavy.

**P2-2. `hasAudio` is a guess that defaults to true.** Chrome reports nothing useful, so the clip-volume slider appears for silent clips. Export already probes the real streams, so the UI and the export disagree about the same file.

**P2-3. No tooltips beyond `title` attributes.** Icon-only buttons rely on the OS tooltip: slow, unstyled, invisible on touch.

**P2-4. Keyboard support is thin.** Space, Ctrl+Z, Ctrl+Shift+Z and nothing else. No delete, no split, no arrow-key scrubbing, no shortcut reference.

**P2-5. There is one project.** No project list, no rename from a home screen, no duplicate, no delete, no import/export of a `.clipora` file. The product behaves like a single-document editor.

**P2-6. No timeline zoom.** The ruler always fits the project width, so a five-minute edit gives each second 3 px and trimming becomes impossible.

**P2-7. The fade timer in the playback engine is not cleared on unmount.** `useTimelinePlayback` schedules a `setTimeout` to swap the active element after a cross-fade and never cancels it. Navigating away mid-fade leaves a pending callback.

### P3 — future

Chroma key, keyframes, masks, picture-in-picture, multi-track compositing, waveforms, subtitles and SRT, speed ramps, PWA/offline install, WebCodecs export path.

---

## 3. Architecture assessment

**Good.** Layers hold: `services/ffmpeg/exportPlan.ts` builds commands and touches no DOM; `services/text/render.ts` is shared by preview and export, which is why text matches the file; the store owns one representation of timeline position (derived, never stored); the preview engine and the export both consume the same overlap maths.

**Weak.** Three seams are thin:

1. **The playback engine is a hook, not a service.** `useTimelinePlayback` holds element references, timers, sequencing and cross-fade logic in one 250-line hook with no unit test. It is the riskiest file in the repository.
2. ~~**Persistence has no schema version beyond a literal `version: 1`.**~~ Resolved in 1.9.0: the format is versioned, version 1 records are migrated, and a newer record is refused.
3. **The store is one flat object.** It works at this size, but `EditorState` mixes project data, selection, transient import state and history. As multi-track arrives, that will need slicing.

**Documentation.** Reconciled in 1.7.0 and accurate as of 1.8.0. The PRD carries a "what is actually built" table, which is what stopped it drifting. There is no `docs/TEST_PLAN.md` and no git tags — releases exist only as changelog entries and zip names.

---

## 4. Performance and memory

- **Export** is the memory ceiling: the wasm heap caps near 2 GB, and pre-flight refuses past 800 MB of source. Honest, but untested against a genuinely large file.
- **Import** holds the original `File` plus an object URL per asset. Correct, and the URL is revoked on removal.
- **Autosave** is the main avoidable cost (P2-1).
- **Timeline rendering** maps every clip to a React node. Fine at ten clips; at two hundred it will need windowing. Not yet justified by any real project.
- **No profiler data exists.** Every performance claim in this audit is a reading of the code, not a measurement, except export timing (~10 s for a 5 s 720p project in headless Chromium).

---

## 5. Privacy and security

Verified, not asserted: `e2e/privacy.spec.ts` records every request during a full import, trim, text add and export, and asserts that all traffic is same-origin and that none is a write. It passes.

Gaps: no validation of a `.clipora` project file because that feature does not exist yet (P2-5 will need it); `hasAudio`, `kind` and other stored fields are trusted on load; there is no CSP header in `vercel.json`.

---

## 6. Resolved since this audit

| Finding | Release |
|---|---|
| P1-1 object URLs leaked on restore | 1.8.1 |
| P1-2 a split dropped its transition | 1.8.1 |
| P1-3 `selectedOverlayId` could be `undefined` | 1.8.1 |
| P1-4 export dialog not accessible | 1.8.1 |
| P1-6 orphaned audio never released | 1.9.0 |
| P2-1 every save re-cloned every blob | 1.9.0 |
| Stored format unversioned | 1.9.0 |

Still open from this audit: P1-5 (five core modules without unit tests),
P1-7 (inspector unreachable below 1180 px), P2-2 to P2-7.

## 7. Recommended order

1. **Fix P1-1 to P1-3** — small, self-contained, with regression tests. (Done in 1.8.1.)
2. **P1-4 accessibility** — focus trap, `aria-live`, progressbar semantics.
3. **P1-5 tests** for the playback engine and the export hook before touching either.
4. **P1-6 and P2-1** together — both are persistence hygiene.
5. **P1-7** — a slide-over inspector so small laptops keep every control.
6. Then the roadmap: project management, then timeline zoom, then multi-track.

Multi-track must not start until the playback engine has unit tests and a real project model, because it multiplies everything the engine does today.
