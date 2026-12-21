# Clipora — Roadmap

Sequenced by dependency, not by ambition. Each milestone ships working software
with tests, a changelog entry and a version bump. Nothing here is dated, because
estimates for browser video work have been wrong every time I have guessed.

The rule that governs the order: **do not build a feature the preview and the
export cannot both reproduce.** Every milestone below keeps that invariant.

---

## M1 — Foundation repairs (v1.8.1) — done

Bugs found in the audit, no new features.

- Object URLs leaked on every restore
- A split silently dropped the transition on that boundary
- `selectedOverlayId` could hold `undefined`
- Accessibility: focus trap, `aria-live`, progressbar semantics on export

**Done when:** regression tests exist for each, and the suite is green.

---

## M2 — Persistence hygiene (v1.9) — done

- Media moved to its own object store, written once per asset id and deleted
  when the project stops referencing it
- Autosave persists only referenced assets; orphaned audio stays in memory for
  undo but leaves storage
- Stored format versioned to 2, with a migration from 1 and a clear refusal of
  anything newer
- Every save is one transaction, so a failure leaves the previous save intact

**Done when:** editing a 200 MB project does not re-clone the blobs on each
keystroke, and an orphaned asset can no longer fill the quota. Both hold, and
the tests assert the media write count directly.

---

## M3 — Test the engine before growing it (v1.9.x)

The playback engine is the most intricate code in the repository and has no unit
tests. Multi-track multiplies everything it does.

- Unit tests for `useTimelinePlayback` with fake media elements: cut, cross-fade,
  seek into an overlap, seek past the end, clip shorter than a transition
- Unit tests for `useExport`'s phase machine and failure paths
- Unit tests for `ingest` and `useAutosave`

**Done when:** the engine can be refactored without a browser.

---

## M4 — Project management (v2.0)

Turn a single document into an application.

- Project list: recent, thumbnails, last modified
- New, open, rename, duplicate, delete with confirmation
- `.clipora` file export and import, validated as untrusted input
- Missing-media detection with a re-link path

**Done when:** a user can hold two projects, close the tab, and come back to both.

---

## M5 — Timeline you can work in (v2.1)

Before multi-track, the single track has to be usable on a real edit.

- Zoom, with horizontal scrolling and a fit-to-window control
- Snapping to clip boundaries and to the playhead
- Keyboard: delete, split, frame stepping, playhead nudging
- Shortcut reference panel

**Done when:** a five-minute project can be trimmed accurately.

---

## M6 — Multi-track (v2.2)

The largest change since the export engine. Gated on M3.

- N video tracks with z-order, visibility, mute and lock
- Clips move between tracks
- Overlapping clips composed in preview and in export
- Track-aware project model, one source of truth for position

**Done when:** the preview composition and the exported file agree for a project
with two overlapping video tracks, and undo covers every track operation.

---

## M7 — Text and subtitles (v2.3)

- Multiple text elements (already modelled) with font family, italic, outline
- Subtitle track: timed segments, splitting, styling
- SRT import and export
- Transcription is explicitly out of scope until this is solid

**Done when:** a subtitle track survives export and round-trips through SRT.

---

## M8 — Audio studio (v2.4)

- Multiple audio clips, trimming and splitting like video
- Fades per clip
- Waveforms, generated in a worker and cached in IndexedDB
- Voiceover recording where permission allows

**Done when:** waveforms are real decoded peaks, not placeholders, and audio stays
in sync through a cross-fade.

---

## M9 — Visual tools (v2.5)

- Transform: crop, scale, position, rotate, flip
- Colour: brightness, contrast, saturation, temperature
- Speed control, with the source/timeline/audio relationship defined before it ships

**Done when:** every control has a preview representation and an export filter
that agree, and the approximation (if any) is documented in the UI.

---

## Deliberately not planned

Keyframes, masks, chroma key, picture-in-picture, motion tracking and AI features
are real product directions, but each is a project of its own and none of them
belong before the editor is reliable for the simple case. They are recorded here
so they are not forgotten, not so they are scheduled.

---

## Standing constraints

- No backend for video processing; media never leaves the device
- No feature whose preview and export disagree
- No new dependency without a reason that survives review
- Every bug found gets a regression test
- Documentation ships with the code that makes it true
