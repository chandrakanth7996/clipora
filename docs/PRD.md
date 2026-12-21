# Clipora — Product Requirements Document

| Field | Value |
|---|---|
| Product | Clipora |
| Document | Product Requirements Document (PRD) |
| Version | 1.3 |
| Date | 20 December 2026 |
| Status | Living document. Section 2.6 records what is built; `CHANGELOG.md` records when. |
| Owner | Chandu G |
| Repository | `docs/PRD.md` |
| Related documents | `SRS.md`, `ARCHITECTURE.md`, `TEST_PLAN.md`, `DEPLOYMENT.md` |

---

## 1. Purpose of this document

This PRD defines what Clipora is, who it is for, what the first release must do, and what it deliberately will not do. Every later document — architecture, test plan, deployment, GitHub issues — derives from this one.

When a decision is disputed during development, this document wins. Changes to scope are made here first, with a version bump and a dated entry in section 14.

---

## 2. Product overview

### 2.1 Vision

A free, simple, privacy-first video editor that runs entirely in the browser, letting anyone perform essential editing tasks without installing software or paying a subscription.

### 2.2 Problem

People who need to make a short video — a class project, a reel, a product clip — run into four recurring obstacles:

1. The basic features they need sit behind a paid plan.
2. Professional editors present a timeline, a mixer and a scopes panel before the user has cut a single frame.
3. Many online editors require uploading a personal video to an unknown server before any editing can begin.
4. Desktop software means an install, a licence and disk space for a task that takes two minutes.

### 2.3 Solution

A browser-based editor where the video never leaves the device. The user imports a file, trims and arranges clips on a timeline, sets an output shape, and exports an MP4 directly to their downloads folder. No account, no upload, no install.

### 2.4 Positioning

Clipora does not compete with CapCut, Premiere Pro or DaVinci Resolve on capability. It competes on the cost of starting: zero install, zero signup, zero upload, zero rupees. The product is a fast path to a finished clip, not a studio.

### 2.5 Non-goals

- Not a professional NLE. No multi-track compositing, colour grading or keyframing in v1.
- Not a cloud product. No server-side storage or rendering at any phase.
- Not an AI product. No automatic captions, background removal or generative features in v1.
- Not a mobile product in v1.

---

## 2.6 What is actually built

The MVP in this document was delivered across milestones 1–6 and then extended.
`CHANGELOG.md` holds the version-by-version history; this is the current state.

| Capability | State |
|---|---|
| Import video, read metadata, poster frame | Built |
| Trim, split, reorder, delete | Built |
| Aspect ratio 16:9 / 9:16 / 1:1 | Built |
| Sequence playback | Built |
| Text overlays | Built |
| Background music with volume and fade | Built |
| Colour looks and per-clip volume | Built |
| Transitions (fade, wipe, slide) | Built |
| Export to MP4 with progress, cancel, download | Built |
| Export resolution and quality presets | Built |
| Undo/redo | Built |
| Autosave and project recovery | Built |
| Export pre-flight memory checks | Built |
| Error boundary | Built |
| Accounts, cloud projects, sharing | Not built, not planned before v2 |
| Image overlays, multiple video tracks | Not built |
| Keyframes, speed control, captions | Not built |
| WebCodecs export path | Evaluated, not adopted — see `BROWSER-SUPPORT.md` |

**Verified where?** Chromium only. Firefox and Safari are covered by the same
Playwright suite but have not been run. That gap is stated in
`BROWSER-SUPPORT.md` and is the main open risk.

## 3. Target users

### 3.1 Primary — the short-form creator

Posts to Reels, Shorts or TikTok. Needs to cut a long recording down to a tight clip and set it to 9:16. Works on a laptop. Cares about speed and about not paying a monthly fee.

### 3.2 Secondary — the student

Assembling a presentation or assignment video from several phone recordings. Low tolerance for complexity, high tolerance for a slow export. May not know what a codec is.

### 3.3 Tertiary — the privacy-conscious user

Has a reason not to upload a video to a third-party service — client material, personal footage, an internal recording. Chose Clipora specifically because processing is local.

### 3.4 Explicitly not a target in v1

Professional editors, teams needing collaboration, and mobile-only users. Designing for these now would distort the interface and the scope.

---

## 4. Scope

### 4.1 In scope — MVP (v1.0)

Import, preview, trim, split, reorder and merge, aspect ratio, timeline preview, MP4 export, export progress, download. Single video track.

### 4.2 Deferred — Phase 2

Text overlays, background music, volume control, transitions, image overlays, filters, export quality presets, multiple video tracks.

### 4.3 Excluded — not planned for any near-term release

AI editing, automatic subtitles, background removal, cloud project storage, user accounts, collaboration, colour grading, keyframe animation, paid tiers, mobile browser support.

### 4.4 Resolved scope decisions

| Decision | Resolution | Rationale |
|---|---|---|
| Text overlays in v1 | **Shipped in v1.2** | Deferred at first because `drawtext` needs a bundled font and escaping. Solved by rendering text to a transparent PNG in the browser and compositing it with `overlay`, so preview and export share one renderer. |
| Background music in v1 | **Shipped in v1.3** | Deferred until the cut-edit-export loop was proven. Fixed level with a fade-out; no ducking. |
| Aspect ratio in v1 | **Included** (FR-07) | One `scale` + `pad` filter chain. Low cost, high value for the primary user. |
| Backend | None | No accounts, no storage, no server rendering. Nothing for a backend to do. |
| Desktop app | Deferred | A Tauri wrapper around native FFmpeg is the answer when browser memory limits bind. Not before. |

---

## 5. User stories

| ID | Story | Acceptance |
|---|---|---|
| US-01 | As a creator, I want to open the site and start editing without an account, so I can finish a clip in one sitting. | Landing page to usable editor with a file loaded, no signup, under 30 seconds on a normal connection. |
| US-02 | As a creator, I want to drop a video in and see it play, so I know the file is supported before I invest time. | Drag-drop and file-picker both work; metadata (duration, resolution, size) shown within 3 seconds; playback controls respond immediately. |
| US-03 | As a student, I want to cut the boring start and end off a clip, so the video gets to the point. | Trim handles set in and out points; exported file contains exactly that range. |
| US-04 | As a creator, I want to cut a long recording into two parts and delete one, so I keep only the good take. | Split at the playhead creates two clips; deleting one removes its time from the timeline. |
| US-05 | As a student, I want to join several recordings into one video, so I can submit a single file. | Clips play in timeline order and export as one continuous MP4. |
| US-06 | As a creator, I want to change a landscape clip to 9:16, so it fits Reels without black bars. | Selecting 9:16 changes the preview frame and the exported dimensions. |
| US-07 | As a creator, I want to see the edited result before exporting, so I do not waste five minutes on a wrong export. | Timeline playback reflects trims, splits, order and aspect ratio, with no export required. |
| US-08 | As a privacy-conscious user, I want proof my video is not uploaded, so I can use this for sensitive material. | Zero network requests carrying media bytes during import, edit and export; verifiable in the browser network panel. |
| US-09 | As a creator, I want to know the export is progressing and be able to stop it, so the app does not feel frozen. | Progress percentage updates during export; UI stays interactive; cancel stops the job and frees memory. |
| US-10 | As a returning user, I want my project back after an accidental refresh, so I do not lose 20 minutes of work. | Project state (not necessarily media) restored from local storage on reopen, with a clear prompt. |

---

## 6. Functional requirements

Priority: **Must** = v1 blocks release without it. **Should** = v1 if time allows. **Could** = later.

| ID | Requirement | Priority | Notes |
|---|---|---|---|
| FR-01 | Import video files from the device via file picker and drag-and-drop | Must | Accept `video/mp4`, `video/quicktime`, `video/webm`. Reject others with a clear message. |
| FR-02 | Display imported media in a library with name, duration, resolution and size | Must | Duration and dimensions read locally from the file, not from a server. |
| FR-03 | Preview playback of the loaded source | Must | Play, pause, seek, frame-step, volume mute. |
| FR-04 | Trim a clip by setting in and out points | Must | Non-destructive. Source time preserved in the project model. |
| FR-05 | Split a clip at the playhead | Must | Produces two clips referencing the same source with different ranges. |
| FR-06 | Reorder and merge clips into one sequence | Must | Drag to reorder on the timeline. Export joins in timeline order. |
| FR-07 | Set output aspect ratio: 16:9, 9:16, 1:1 | Must | Changes preview frame and export dimensions. Letterbox or crop, user's choice. |
| FR-08 | Preview the edited timeline as a continuous sequence | Must | Composed in the browser from the source files; no server rendering. |
| FR-09 | Export the timeline as an MP4 file | Must | H.264 video, AAC audio, `yuv420p`, faststart. |
| FR-10 | Show export progress and allow cancellation | Must | Progress reported from the worker. Cancel terminates the job and releases memory. |
| FR-11 | Download the exported file to the device | Must | Standard browser download; correct filename and extension. |
| FR-12 | Autosave the project to local storage and offer recovery | Should | IndexedDB. Media blobs may be excluded if too large; state is still restored. |
| FR-13 | Undo and redo | Should | At minimum for trim, split, delete and reorder. |
| FR-14 | Keyboard shortcuts for play, split, undo, export | Could | Documented in a shortcuts panel. |

---

## 7. Non-functional requirements

Each requirement below has a measurable target, so it can be tested rather than assumed.

| ID | Requirement | Target |
|---|---|---|
| NFR-01 | Privacy | No user media leaves the device. Verified by inspecting network traffic during a full edit-and-export cycle. |
| NFR-02 | Performance — UI responsiveness | No frame longer than 100 ms on the main thread during editing. All FFmpeg work runs in a Web Worker. |
| NFR-03 | Performance — export | A 60-second 1080p clip exports in under 120 seconds on a mid-range laptop (4-core, 8 GB RAM). |
| NFR-04 | Usability | A first-time user completes import, trim and export without documentation. Validated with 3 test users. |
| NFR-05 | Compatibility | Chrome 100+, Edge 100+, Firefox 115+ supported. Safari 16.4+ best-effort in v1. |
| NFR-06 | Reliability | Invalid or corrupt files produce a readable error, never a silent failure or an unhandled exception. |
| NFR-07 | Reliability — memory | Approaching the memory ceiling triggers a warning before the tab crashes. |
| NFR-08 | Maintainability | UI components contain no FFmpeg command strings. All media operations live behind a service boundary. |
| NFR-09 | Cost | Zero mandatory recurring infrastructure cost at launch. |
| NFR-10 | Security | No `eval`, no remote code, no third-party script that receives media. Input files validated by type and header before processing. |
| NFR-11 | Accessibility | Keyboard reachable controls, visible focus, labelled inputs. Target WCAG 2.1 AA for contrast and labels. |
| NFR-12 | Localisation-ready | No hard-coded user-facing strings in components; all text through a single strings module. |

---

## 8. Technical constraints

These are engineering realities that shape the product, not preferences.

### 8.1 Memory ceiling

The single-thread FFmpeg.wasm build holds the entire input and output in WebAssembly memory, which caps around 2 GB. A 500 MB source plus an output of similar size will crash the tab.

**Product consequence:** v1 is designed for clips up to roughly 5 minutes or 300 MB, whichever comes first. The import screen states this limit. Files beyond it are accepted with a warning, not silently processed.

### 8.2 Single-threaded processing

The single-thread build avoids the cross-origin isolation headers (`COOP`/`COEP`) that multithreading requires, which keeps deployment simple on any static host. The cost is speed.

**Product consequence:** export is slow. Progress feedback is a Must requirement (FR-10), not a nicety.

### 8.3 Preview is not rendered by FFmpeg

Preview uses an HTML5 `<video>` element driven by `currentTime` and playback ranges. FFmpeg runs once, at export.

**Product consequence:** any feature that cannot be previewed this way is out of scope for v1. This is why text overlays and transitions are deferred — both need a canvas compositing pipeline to preview honestly.

### 8.4 Licensing

FFmpeg.wasm's published core is typically compiled with GPL components (x264). A distributed bundle containing it falls under GPL obligations.

**Product consequence:** keep the frontend source open. Before any commercial launch, review the exact build flags. This is a legal question, not an engineering one — take advice before monetising.

### 8.5 Export parameters

Fixed for v1: MP4 container, H.264 video, AAC audio, `yuv420p` pixel format, `+faststart`, source frame rate preserved, 1080p maximum output height unless the source is smaller.

---

## 9. Interface requirements

| Area | Responsibility |
|---|---|
| Top bar | Project name, new project, undo, redo, export |
| Left panel | Media library — imported files with metadata, add-media button |
| Centre | Preview frame, transport controls, aspect-ratio selector |
| Bottom | Timeline — clip strip, playhead, trim handles, split and delete actions |
| Right panel | Selected clip properties — source name, in point, out point, duration |
| Export dialog | Resolution, aspect ratio confirmation, estimated size, progress, cancel, download |
| Empty state | One clear action: import a video |

Layout targets desktop widths from 1280 px up. Below 1024 px, the editor shows a message that a larger screen is recommended rather than shipping a broken layout.

---

## 10. Data model

Original media and timeline clips are separate concepts. One source file may appear in many clips with different ranges.

Source time and timeline time are always distinct fields. Conflating them is the most common source of synchronisation bugs in this class of application.

```ts
type AspectRatio = '16:9' | '9:16' | '1:1';

interface MediaAsset {
  id: string;
  name: string;
  mimeType: string;
  sizeBytes: number;
  durationSec: number;
  width: number;
  height: number;
  hasAudio: boolean;
  // Blob held in memory or OPFS; never transmitted.
  source: Blob | FileSystemFileHandle;
}

interface Clip {
  id: string;
  assetId: string;       // reference to MediaAsset.id
  sourceInSec: number;   // trim start, in source time
  sourceOutSec: number;  // trim end, in source time
  // timeline position is DERIVED from array order, not stored.
}

interface Project {
  schemaVersion: 1;
  id: string;
  name: string;
  aspectRatio: AspectRatio;
  clips: Clip[];         // single video track, ordered
  createdAt: string;     // ISO 8601
  updatedAt: string;
}
```

**Design rule:** a clip's timeline start is computed by summing the durations of preceding clips. Storing it as well would create two sources of truth that drift apart after every reorder.

---

## 11. Acceptance criteria

The MVP ships when every row passes on Chrome, and the first eight pass on Firefox.

| Feature | Pass condition |
|---|---|
| Import | A 30-second 1080p MP4 imports and shows correct duration and resolution |
| Preview | Play, pause and seek work; no visible stutter on a local file |
| Trim | Exporting a 5s–15s trim of a 30s clip produces a file whose duration is 10s ±0.2s |
| Split | Splitting at 10s yields two clips of 10s and 20s; deleting the second exports a 10s file |
| Merge | Two clips export as one continuous file of the expected combined duration |
| Aspect ratio | Selecting 9:16 produces a file with 9:16 dimensions and correct letterboxing or crop |
| Timeline preview | The preview plays clips in order with trims applied, without exporting |
| Export | Output opens and plays in VLC and in a browser tab outside Clipora |
| Progress | Percentage updates at least once per second during a 60-second export |
| Cancel | Cancelling mid-export returns the UI to a usable state and does not download a partial file |
| Download | Filename is sensible, extension is `.mp4`, file is not truncated |
| Privacy | Network panel shows no request carrying media bytes during the full cycle |
| Invalid file | A `.txt` renamed to `.mp4` produces a readable error, not a crash |
| Oversized file | A file above the stated limit warns before processing |

---

## 12. Success metrics

Measured manually in v1; no analytics SDK in the MVP.

| Metric | Target |
|---|---|
| Export success rate on supported browsers | Above 95% for files within stated limits |
| Median time from landing page to first export | Under 5 minutes for a new user |
| Export crash rate (tab out of memory) | Below 2% |
| Return usage within 7 days | Tracked qualitatively via feedback; no target in v1 |
| Media uploaded to any server | Zero, always |

---

## 13. Risks

| Risk | Likelihood | Impact | Mitigation |
|---|---|---|---|
| Tab crashes on large files | High | High | Stated limits, pre-flight size check, warning before processing, cancel support |
| Export too slow to feel usable | High | High | Progress UI, worker isolation, keyframe-aligned stream copy where accuracy allows |
| Safari behaves differently | Medium | Medium | Best-effort support in v1; documented limitation; test early, not at the end |
| Timeline UI consumes the schedule | High | Medium | Build it early in Milestone 3; it is the real work, not the FFmpeg calls |
| GPL obligations missed before launch | Low | High | Keep source open; review build flags before any commercial step |
| Scope creep back into text and music | Medium | Medium | This document; section 4.4 is the record of the decision |
| Single-maintainer burnout | Medium | High | Milestones sized in days, not weeks; ship the small thing |

---

## 14. Change log

| Version | Date | Change |
|---|---|---|
| 1.3 | 21 Dec 2026 | Reconciled with the implementation: text, music, looks, transitions and autosave are built, so the scope table and roadmap now say so. Section 2.6 records the current state; release history moved to CHANGELOG.md. |
| 1.2 | 21 Dec 2026 | Host changed from Cloudflare Pages to Vercel: Pages enforces a 25 MiB per-file limit and the 31 MB FFmpeg core cannot be deployed there. No change to scope. |
| 1.1 | 20 Dec 2026 | Renamed from Subclip to Clipora. No change to scope, requirements or architecture. |
| 1.0 | 20 Dec 2026 | Initial approved scope. Text overlays and background music deferred to Phase 2; aspect ratio added to v1; backend removed; product named Clipora. |

---

## 15. Release plan

| Milestone | Scope | Done when |
|---|---|---|
| 1 — Foundation | Repo, Vite + React + TS, layout shell, docs | App runs locally with the editor layout and an empty state |
| 2 — Media | Import, library, metadata, preview playback | A video imports and plays, metadata correct |
| 3 — Editing | Trim, split, reorder, delete, aspect ratio, timeline preview | Timeline preview reflects all edits without exporting |
| 4 — Export | FFmpeg.wasm worker, progress, cancel, download | A trimmed clip exports and plays elsewhere |
| 5 — Hardening | Error states, memory warnings, Firefox pass, test suite | All acceptance criteria in section 11 pass |
| 6 — Launch | Vercel deployment, README, feedback path | Public URL serves a working editor over HTTPS |

---

## 16. Open decisions

| Item | Status | Owner |
|---|---|---|
| Product name "Clipora" — trademark and domain availability | Unverified. Check `.app`, `.com`, `.in` and a trademark search before buying anything. | Chandu |
| Output resolution presets (720p / 1080p choice) | Deferred to Phase 2 | — |
| Crop versus letterbox as the default for aspect-ratio changes | Default to letterbox in v1; revisit after user feedback | — |
| Analytics | Not in v1 | — |

---

## 17. Glossary

| Term | Meaning |
|---|---|
| Source time | A position inside an original media file, in seconds |
| Timeline time | A position in the edited sequence, after trims and reordering |
| Clip | A reference to a source file plus an in and out point |
| Asset | An imported original media file |
| Stream copy | Re-muxing without re-encoding; fast, but cuts snap to keyframes |
| Keyframe | A fully encoded frame; stream-copy cuts must land on one |
| COOP / COEP | Headers required for shared memory and multithreaded WebAssembly |
