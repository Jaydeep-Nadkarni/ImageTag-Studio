# ImageTag Studio

A professional, local-first image annotation editor. Upload a photograph, click
any point to attach information tags, add live magnified callouts, draw shapes
and arrows, place numbered markers, take calibrated measurements — then export
high-resolution PNG/JPG, a standalone interactive HTML page, or a portable
`.itag` project.

Everything runs in the browser and is stored in IndexedDB. The Express server is
optional.

## Quick start

Requirements: Node.js 18+ (tested on Node 22).

```bash
npm run install:all     # installs client and server dependencies
npm run dev             # http://localhost:5173
```

Optional utility server (TIFF/HEIF conversion, thumbnails):

```bash
npm run dev:server      # http://localhost:4174 — the client proxies /api to it
```

Other scripts:

```bash
npm test                # unit tests (Vitest)
npm run build           # production build -> client/dist
```

## Desktop app (Windows / macOS / Linux)

The `desktop/` folder wraps the same app in Electron.

```bash
npm --prefix desktop install   # once (also part of npm run install:all)
npm run desktop:dev            # Electron + Vite hot reload
npm run desktop:start          # build the web app and run it in Electron
npm run desktop:dist           # build installer -> desktop/release/
npm run desktop:smoke          # headless self-test (load, IndexedDB, native conversion)
```

On Windows `desktop:dist` produces `desktop/release/ImageTag Studio Setup 1.0.0.exe`
(per-user NSIS installer with Start-menu and desktop shortcuts). Build macOS
`.dmg` / Linux `AppImage` on those platforms (`npx electron-builder --mac` / `--linux`).

What the desktop build adds:

- **`.itag` file association** — double-clicking a project opens it in the app
  (single instance: files open in the running window).
- **File menu** — New Project from Image (Ctrl/⌘ N), Open Project (Ctrl/⌘ O), All Projects.
- **Native image conversion** — TIFF/HEIF and other Sharp-readable formats are
  converted in the main process; no server needed.
- **Safe close** — unsaved edits are flushed before the window closes.
- Native save dialogs for exports (remembers the last folder).

Projects live in the app's own storage (`%APPDATA%/ImageTag Studio` on Windows),
separate from projects created in a web browser — move them with `.itag` export/import.
The installer is unsigned, so Windows SmartScreen will warn on first run until it
is code-signed.

## Features

| Area | What you can do |
|------|-----------------|
| Dashboard | Drag-and-drop or browse to create a project, recent projects with lazy thumbnails, search, rename, duplicate, delete (with confirmation), import/export `.itag` |
| Canvas | Zoom around cursor (wheel), pan (Space+drag, middle mouse, Hand tool), fit / 100 %, selection, Shift-click multi-select, marquee, move, resize, rotate |
| Point labels | Anchor + independently draggable label box, automatic or manual placement, straight/elbow connectors, title, description, optional number, full typography and styling |
| Magnifiers | Movable or fixed-position callouts, circle or square lens, 1–10×, live rendering from the original pixels, independent source/destination, connector, source ring, shadow |
| Text | Multiline text boxes, double-click to edit on canvas, font/size/bold/italic/underline/alignment, colours, border, rotation, resize |
| Shapes | Line, arrow, rectangle, rounded rectangle, circle, ellipse, freehand, highlight; stroke, fill, width, dash, opacity, rotation |
| Markers | Auto-numbering, custom numbers, renumber, size/colour, linked title and description |
| Measurements | Distance, horizontal, vertical dimensions with arrows or ticks, labels, precision, calibration tool (pixels when uncalibrated) |
| Layers | Select, rename, hide/show, lock/unlock, drag-and-drop ordering, bring forward/back |
| Inspector | Contextual sections — Content, Position, Dimensions, Appearance, Connector, Advanced — with reset style |
| History | Undo/redo for every edit; drags and transforms are single steps; typing coalesces |
| Storage | Debounced autosave, manual save, recovery after refresh, multiple projects |
| Export | PNG (1×/2×/3×/custom), JPG (quality + background), interactive HTML, `.itag` — at original resolution by default |

## Keyboard shortcuts

| Action | Keys |
|--------|------|
| Undo / Redo | Ctrl/⌘ Z · Ctrl/⌘ Shift Z (or Ctrl Y) |
| Duplicate | Ctrl/⌘ D |
| Save | Ctrl/⌘ S |
| Delete selection | Delete / Backspace |
| Cancel / deselect | Esc |
| Pan | Space + drag, middle mouse |
| Zoom | Mouse wheel · Ctrl + / Ctrl − · Ctrl 0 (fit) · Ctrl 1 (100 %) |
| Nudge | Arrow keys (Shift = ×10) |
| Layer order | `]` / `[` forward/backward · Ctrl `]` / Ctrl `[` front/back |
| Tools | V select · H pan · L label · N marker · M magnifier · T text · A arrow · `\` line · R rect · U rounded rect · C circle · E ellipse · P freehand · G highlight · D measure · K calibrate |

## Supported images

Browser-decodable: JPG, PNG, WebP, GIF (first frame), BMP, AVIF, SVG (rasterised).
With the optional server running: TIFF and other formats Sharp can read are
converted automatically. Limits: 200 MB per file, 150 megapixels, 30 000 px per side.

## Coordinate model (summary)

Annotations are stored in **normalised image coordinates** (0–1). The Konva
world is laid out in **original image pixels**; only the Stage carries the
viewport transform (zoom/pan) to **screen** pixels. All conversions live in
`client/src/utils/coordinates.js`. See [ARCHITECTURE.md](ARCHITECTURE.md).

## Project format (.itag)

A ZIP archive with `manifest.json`, `project.json`, `image/original.<ext>` and an
optional `thumbnail.jpg`. Imports are validated and sanitised; see
[ARCHITECTURE.md](ARCHITECTURE.md#itag-format-featuresprojectsitagformatjs).

## Optional server API

| Method | Route | Description |
|--------|-------|-------------|
| GET | `/api/health` | `{ status: "ok" }` |
| GET | `/api/version` | app, schema and format versions |
| GET | `/api/config` | limits and Sharp capabilities |
| POST | `/api/process-image` | multipart `image` + `format` (png/jpeg/webp), `maxSize`, `quality`, `rotate` |
| POST | `/api/generate-thumbnail` | multipart `image` + `size`, `quality` → JPEG |

Environment: `PORT` (4174), `HOST` (127.0.0.1), `MAX_UPLOAD_MB` (100),
`CORS_ORIGINS`. The client uses `/api` via the Vite proxy; set `VITE_API_BASE`
to point elsewhere and `ITAG_API_URL` to change the proxy target.

## Repository layout

```
client/   React + Vite app (JavaScript/JSX)
desktop/  Electron shell (main process, preload, packaging)
server/   optional Express utilities
shared/   annotation + project schemas, constants
test-assets/  sample images used for manual testing
```

Further reading: [ARCHITECTURE.md](ARCHITECTURE.md), [CLAUDE.md](CLAUDE.md),
[IMPLEMENTATION_PLAN.md](IMPLEMENTATION_PLAN.md).
