# Changelog

What actually shipped, in the order it shipped. The PRD says what the product is;
this file says when each part arrived.

## 1.9.0 — Persistence hygiene

Milestone M2 of the roadmap. No new user-facing features.

- **Media is written once, not on every save.** The IndexedDB schema moved to
  version 2: the project record now holds metadata only, and each file lives in
  its own `media` record, written the first time its id appears and deleted when
  the project stops referencing it. A repeat save writes zero media.
- **Orphaned audio no longer occupies storage.** Autosave persists only assets a
  clip or the music track still points at. The asset stays in memory so undo can
  bring the track back, but it is never written again.
- **The stored format is versioned.** Records carry `version: 2`, version 1
  records are migrated on open (blobs moved out of the project record), and a
  record from a newer format is refused with a message instead of being read as
  if it were current.
- **A failed save no longer destroys the previous one.** Every write happens in a
  single transaction, so an abort leaves the last good project intact; a quota
  failure retries without the files and reports `structure-only`.
- 18 new tests over storage, migration, quota, transaction failure and asset
  references; 162 unit tests total.

## 1.8.1 — Audit fixes

From `docs/PRODUCT_AUDIT.md`. No new features.

- Fixed: loading a saved project created an object URL per asset just to count
  them, and never revoked any of them. A five-file project leaked five pinned
  blobs on every page load.
- Fixed: splitting a clip dropped the transition on that boundary instead of
  moving it to the right-hand piece and clamping it to the shorter duration.
- Fixed: `selectedOverlayId` could be set to `undefined`, which its type forbids.
- Accessibility: the export dialog now traps Tab, focuses itself on open, exposes
  `role="progressbar"` with `aria-valuenow`, and announces each phase through a
  live region.
- Fixed: the export dialog still used dark-theme surfaces (`bg-white/[0.07]`) and
  a gradient stop (`accent-2`) that no longer existed after the 1.8 redesign.
- 6 new regression tests; 144 unit tests total.

## 1.8.0 — Premium light studio

- Complete visual rebuild: the dark graphite editor became a light creative
  studio. White panels on a warm off-white window, one violet accent, the video
  canvas kept dark so colour is judged honestly.
- Inter Variable, Lucide icons behind one wrapper that fixes the stroke weight,
  a 4/8px spacing rhythm, 16px panels and 12px controls.
- Every region redesigned: header with brand, project name and live save state;
  media library with a real empty state and look-style cards; canvas with a
  segmented aspect control and a floating transport; inspector with sectioned
  rows, look swatches that preview the filter and grouped transition controls;
  timeline with a proper ruler, thumbnail strips, trim handles and a text lane.
- Fixed: selecting a clip left the text inspector open.
- Fixed: the timeline chrome left too little room for clip labels.

## 1.7.1 — Fix a race in "Start fresh"

- The restore banner hid itself immediately on click while the IndexedDB delete
  was still in flight, so reloading straight afterwards could find the project
  again. It now stays until the record is really gone.
- The end-to-end test waits for that instead of guessing, which is what CI was
  failing on.

## 1.7.0 — Documentation and CI

- Documentation reconciled with the code: README limits, PRD scope, architecture
  and deployment all described older states.
- GitHub Actions: typecheck, lint, unit tests and build on every push, plus a
  separate job for the browser tests.
- The privacy claim became an automated test instead of a manual check.

## 1.6.0 — Transitions

- Fade, wipe and slide on the boundary after a clip, 0.2–2 s, never more than
  half of either neighbour.
- Clips now overlap, so a transition shortens the project. Timeline maths
  (starts, duration, playhead mapping) accounts for the overlaps.
- Preview plays with two stacked `<video>` elements and cross-fades them.
- Export uses `xfade` and `acrossfade` where a transition exists and pairwise
  `concat` where it does not, so cuts and transitions coexist.
- Fixed: deleting a clip left its transition orphaned.

## 1.5.0 — Compatibility

- Playwright suite: 10 end-to-end tests over import, edit, text, transition,
  export and recovery.
- `docs/BROWSER-SUPPORT.md`: what is verified where, what to check before
  claiming Firefox or Safari, and why WebCodecs and transitions were not adopted
  at that point.

## 1.4.0 — Looks, volume and presets

- Colour looks (warm, cool, mono, vivid, fade) per clip, CSS in the preview and
  `eq`/`colorbalance` in the export — the one deliberate approximation.
- Per-clip volume.
- Export resolution cap and quality preset (CRF 18 / 23 / 28).
- Fixed: the resolution ceiling could not lower the output, only raise it.

## 1.3.0 — Music

- Background music with volume and fade-out, mixed with `amix normalize=0`.
- The music loops in the export, so a short track covers a long project.
- Preview keeps a hidden `<audio>` in step with the video.
- Fixed: audio duration was read after cleanup, so every file reported zero.

## 1.2.0 — Text overlays

- Text with nine positions, drag to place, size, colour, weight, backing plate,
  and its own time range on the timeline.
- Rendered to a transparent PNG in the browser and composited with `overlay`, so
  the preview and the export share one renderer instead of two that must agree.

## 1.1.0 — Undo, autosave and recovery

- Undo/redo over every structural edit, with bursts coalesced into one step.
- Debounced autosave of the project and its media to IndexedDB, and a restore
  offer on the next visit.
- Fixed: the autosave wiped the saved project on load, before the restore offer
  could read it.

## 1.0.0 — Launch configuration

- Vercel configuration and deployment runbook. Cloudflare Pages was ruled out:
  its 25 MiB per-file limit rejects the 31 MB FFmpeg core.
- Issue template, PRD change to the hosting platform.

## 0.5.0 — Hardening

- 65 unit tests, error boundary, export pre-flight limits, refresh guard.
- Privacy measured: 12 requests during a full import and export, all same-origin.

## 0.4.1 — Interface rebuild

- Graphite floating panes, draggable splitters, collapsible timeline, canvas that
  adopts the first clip's shape.
- Fixed: the trim handles had moved off the clip edge and stopped working.

## 0.4.0 — Export

- FFmpeg.wasm self-hosted from the app's own origin, filter graph for trim,
  scale, pad and concat, progress, cancel, download.
- Fixed: the browser's audio guess produced a filter graph asking for a stream
  that did not exist, and the encoder's exit code was not checked.

## 0.3.0 — Editing

- Clip model where timeline position is derived, not stored.
- Trim, split, reorder, delete, and a playback engine that plays the sequence.

## 0.2.0 — Media

- Import, validation, local metadata probing, poster frames, media library,
  playback in the canvas.

## 0.1.0 — Foundation

- Vite, React, TypeScript strict, Tailwind, the editor shell, the PRD and the
  architecture notes.
