# Implementation Plan

Status legend: [x] done · [~] partial · [ ] todo

## Phase 0 — Foundations
- [x] Repository scaffold (client / server / shared)
- [x] ARCHITECTURE.md, CLAUDE.md, README.md, this plan
- [x] Annotation + project schema (`shared/schemas`) — single field-spec drives defaults, validation and reset-style
- [x] Coordinate utilities (`client/src/utils/coordinates.js`)

## Phase 1 — Setup, dashboard, upload
- [x] Vite + React 18 + Tailwind 3 + React Router (route-level code splitting)
- [x] Dexie database (`projects`, `images`, `thumbnails`), project service
- [x] Image validation/decoding, SVG rasterisation, size/megapixel limits, thumbnails
- [x] Dashboard: drop zone (page-wide), recent projects, lazy thumbnails, search, rename, duplicate, delete confirm, import/export `.itag`

## Phase 2 — Canvas engine
- [x] Stage with image / annotation / ui layers; viewport only on Stage
- [x] Zoom around cursor, pan (Space, middle mouse, Hand tool), fit, 100 %, resize keeps centre
- [x] Selection: click, Shift-click, marquee; group drag; Transformer resize/rotate
- [x] Bottom bar: zoom menu, image size, cursor in px + normalised

## Phase 3 — Annotations
- [x] Point labels — anchor, independent box drag, auto/manual placement, straight/elbow connector, styles
- [x] Text — textarea overlay editing, styles, rotation, width resize, corner scale
- [x] Shapes — line, arrow, rect, rounded rect, circle, ellipse, freehand, highlight (multiply)
- [x] Numbered markers — auto/custom numbering, renumber auto/all, titles/descriptions

## Phase 4 — Magnifier
- [x] Live clip + crop rendering from the original image, image-bounds handling
- [x] Movable (click → drag lens) and fixed (click source → click destination) modes
- [x] Circle / square, 1–10×, border, connector, source ring, shadow; source & dest handles

## Phase 5 — Measurements, inspector, layers
- [x] Distance / horizontal / vertical, arrow/tick caps, prefix, precision
- [x] Calibration tool + dialog, document scale panel (unit, px/unit, decimals, clear)
- [x] Contextual inspector with sections and reset style; multi-selection panel
- [x] Layers panel: select, rename, hide, lock, drag-and-drop ordering; z-order commands

## Phase 6 — History & persistence
- [x] Snapshot undo/redo, gesture transactions, merge keys (200 steps)
- [x] Keyboard shortcuts (incl. tool letters, nudge, z-order)
- [x] Debounced autosave, Ctrl+S, flush on hide/unload, recovery after refresh

## Phase 7 — Export
- [x] PNG 1×/2×/3×/custom, JPG quality/background, at original resolution, clamped to canvas limits
- [x] Export area: image bounds or include overflow
- [x] Interactive standalone HTML (hotspots, list, details, draggable magnifiers, loupe; CSP; textContent only)
- [x] `.itag` ZIP export/import with manifest, versioning, sanitising, path checks
- [x] Export preview page with sandboxed HTML preview

## Phase 8 — Server, performance, testing
- [x] Express API: health, version, config, process-image, generate-thumbnail (Multer 2, Sharp, validation, limits)
- [x] Client API integration with health probe and graceful fallback (TIFF conversion)
- [x] Performance: memoised nodes, viewport outside document store, quantised hit widths, separate image layer, object URL cleanup, lazy thumbnails/routes
- [x] Unit tests (36): coordinates, magnifier geometry, measurements, history, schema, `.itag`, escaping
- [x] Browser verification (see below)

## Verification log (manual, in-browser)

- Upload JPG (2400×1600), PNG, TIFF via server; TIFF without server shows a clear error.
- Labels: created at click point; box dragged independently, anchor unchanged.
- Magnifier: lens centre shows exactly the source grid point; lens drag changes `dest` only;
  magnification edits keep `source`; corner source shows out-of-image colour.
- Export: PNG 2400×1600 / 2× 4800×3200; exported lens-centre pixel equals source pixel.
- HTML: hostile title rendered as text (no script execution); viewer lens pixel matches source.
- `.itag`: round-trip identical annotations + calibration; non-zip / foreign / hostile data rejected or sanitised.
- Calibration: 398.6 px = 40 mm → 9.966 px/mm; measurement updated to mm.
- Undo/redo of drags, typing coalesced into one step; multi-drag of selection; marquee; transformer resize.
- Large image 8000×6000 with 300 annotations: open ≈1.8 s, update ≈4 ms/frame, full-res export ≈0.9 s.

## Known limitations / next ideas

- Konva text has no rich text; formatting applies per text box.
- HTML export renders static annotations as an overlay image; magnifiers and hotspots are live.
- Browser canvas limits cap very large exports (scale is reduced automatically with a notice).
- Freehand shapes are moved as a whole (no per-point editing).

## Desktop app
- [x] Electron 45 shell with app:// protocol, sandboxed renderer, preload bridge
- [x] Native Sharp conversion, .itag file association, single instance, File menu, close-time save flush
- [x] Smoke test (unpacked + packaged): load, IndexedDB, TIFF conversion, open .itag/TIFF from argv, persistence across restarts
- [x] Windows NSIS installer (unsigned); macOS/Linux targets configured but not built here
