# ImageTag Studio — Architecture

## Overview

```
client/   React + Vite SPA (JS/JSX only). Works fully offline / without the server.
server/   Optional Express utilities (health, image conversion, thumbnails).
shared/   Plain ES modules shared by both: constants, annotation + project schemas.
```

The client is the product. The server only adds conveniences (e.g. converting
TIFF/HEIF uploads that browsers cannot decode). Every server call is guarded by
a health probe and silently skipped when the server is down.

## Data model

Defined once in `shared/schemas/annotationSchema.js` as field specs. The spec
drives defaults (`createAnnotation`), validation of untrusted data
(`sanitizeAnnotation`) and “reset style” (`getStyleDefaults`).

Project record (IndexedDB `projects` table, and `project.json` inside `.itag`):

```js
{
  id, name, schemaVersion, createdAt, updatedAt,
  image: { width, height, mimeType, fileName, size },
  annotations: Annotation[],          // array order == z-order (last = top)
  calibration: { pxPerUnit|null, unit, precision, refP1, refP2, refDistance },
  settings: { background, canvasBackdrop },
}
```

Common annotation fields: `id, type, name, visible, locked, opacity, createdAt`.

| type        | geometry (normalised)            | key properties |
|-------------|----------------------------------|----------------|
| `label`     | `anchor`, `labelPos`, `autoPlace`| title, description, number, typography, box, connector, anchor dot |
| `magnifier` | `source`, `dest` (lens centre)   | mode movable/fixed, shape circle/square, size, magnification 1–10, border, connector |
| `text`      | `x`, `y` (top-left), `rotation`  | text, width, font, bold/italic/underline, align, colours, border |
| `shape`     | `points[]` or `x,y,w,h,rotation` | kind line/arrow/rect/roundRect/circle/ellipse/freehand/highlight, stroke/fill/dash |
| `marker`    | `pos`                            | number, autoNumber, title, description, size, colours |
| `measure`   | `p1`, `p2`                       | kind distance/horizontal/vertical, caps, label, precision |

Visual sizes (font size, stroke width, lens size, …) are stored in **original
image pixels**; their defaults scale with the image (`imageUnit = max(w,h)/1000`).

## Coordinate systems

All math lives in `client/src/utils/coordinates.js`.

1. **Normalised** (storage): `x,y ∈ [0,1]` relative to the original image.
2. **Image px == logical canvas**: every Konva layer uses 1 unit = 1 original
   image pixel. Components convert normalised → image px with `normToImage`
   and friends — never ad-hoc.
3. **Screen**: CSS px in the canvas container. Only the Konva `Stage` carries
   the viewport transform `{ zoom, x, y }`:  `screen = image * zoom + pan`.

Because zoom/pan exist only on the Stage, annotations can never drift from the
photo when zooming, panning or resizing. Exports clone the layers into an
offscreen stage with an identity transform, so output is always at original
resolution (× optional scale factor) regardless of the editor viewport.

HTML overlays (text editing textarea, hit hints) use `imageToScreen` with the
current viewport.

## Rendering architecture (react-konva)

```
<Stage scale=zoom position=pan>           (CanvasStage.jsx)
  <Layer name="image-layer" listening=false>   original photo (+ frame)
  <Layer name="annotation-layer">               AnnotationLayer.jsx
      one memoised node per annotation, keyed by id, name "annotation-root"
  <Layer name="ui-layer">                        SelectionOverlay + DraftLayer
      Transformer, endpoint/anchor/source handles, marquee, drawing previews
```

* Annotation nodes are `React.memo` components that receive the annotation
  object; Zustand updates replace only the changed object, so a drag re-renders
  just the dragged items.
* UI chrome (handles, transformer, marquee) lives in a separate layer so it is
  never part of an export and redraws independently.
* The image layer does not listen to events; clicks on the photo hit the Stage.
* Cursor coordinates go to a tiny store consumed only by the bottom bar.

### Magnifier engine (`features/magnifier/magnifierGeometry.js`)

A lens is a `Group` with a `clipFunc` (circle / rounded square) at `dest`. Inside
it a `Konva.Image` draws the **original image element** with a `crop` equal to
the source region (`size / magnification` around `source`) intersected with the
image bounds, placed so the source point maps to the lens centre. Areas outside
the photo show `outsideColor`. This is rendered live every frame from the
original pixels — no pre-made crops — so it is accurate at every zoom level and
in exports. `source` and `dest` are independent fields: dragging the lens edits
`dest` only, the source handle edits `source` only, and magnification changes
neither.

### Labels (`features/annotations/labelLayout.js`)

Pure layout function measures text with a shared offscreen `Konva.Text`, then
returns box size, text positions, connector points and (if `autoPlace`) an
automatic box position chosen from four quadrants around the anchor. Dragging
the box writes `labelPos` and turns `autoPlace` off; the anchor never moves.

## State (Zustand)

* `editorStore` — document (annotations, calibration, settings, name), selection,
  active tool and tool options, text-editing id, undo/redo stacks.
* `viewportStore` — zoom/pan, container size, cursor position.
* `uiStore` — panel visibility, save status, toasts, dialogs.

### Undo / redo (`features/history/history.js`)

Snapshot-based (`{annotations, calibration, settings}`); annotations are
immutable so snapshots share unchanged objects. Interactive gestures call
`beginTransaction()` on drag start, apply transient updates while moving and
`endTransaction()` on drop, producing one history entry per gesture. Inspector
edits pass a `mergeKey` so consecutive keystrokes in one field coalesce.
Stack depth: 200.

## Persistence (`services/db.js`, Dexie)

Tables: `projects` (metadata + annotations), `images` (original blob keyed by
project id), `thumbnails` (small JPEG blobs). Listing projects never loads the
original image. `useAutosave` saves 600 ms after the last change, flushes on
`visibilitychange`/`pagehide`, and regenerates the thumbnail at most every few
seconds. No `localStorage` is used for image data.

### `.itag` format (`features/projects/itagFormat.js`)

ZIP (JSZip) containing:

```
manifest.json      { format: "imagetag-studio-project", formatVersion, schemaVersion, files{...} }
project.json       project record (no blob)
image/original.<ext>
thumbnail.jpg      optional
```

Import validates the manifest, version, sizes, project JSON (via the shared
schema), and decodes the image to verify it, then stores it under a new id.

## Export (`features/export/`)

* **PNG/JPG** — `renderProjectCanvas` clones the image + annotation layers into
  an offscreen `Konva.Stage` sized to the export area (image bounds, or image ∪
  all annotations), adds a background layer, and calls `toCanvas({pixelRatio})`.
  Scale is clamped to browser canvas limits.
* **Interactive HTML** — a standalone, read-only document with the original
  image and a transparent annotation overlay PNG embedded as data URLs, the
  annotation data embedded as JSON (escaped), and a small vanilla viewer that
  draws magnifiers live from the original image (draggable lenses + hover
  loupe), renders hotspots for labels and markers, and shows descriptions in a
  panel. All user text is inserted with `textContent`, never `innerHTML`.
* **.itag** — see above.

## Desktop shell (`desktop/`)

Electron wrapper around the production web build — no separate UI code.

* `src/main.js` serves `client/dist` (packaged: `resources/web`) from a
  privileged custom scheme `app://bundle/` (standard + secure), so
  BrowserRouter routes, IndexedDB and `fetch` behave as on a normal HTTPS
  origin. Unknown extension-less paths fall back to `index.html`; path
  traversal is rejected.
* Renderer: `contextIsolation`, `sandbox`, no Node integration; navigation and
  `window.open` are locked to the app origin (web links go to the system browser).
* `src/preload.js` exposes `window.imagetagDesktop`: `convertImage`,
  `rendererReady`, `onOpenFile`, `onMenuCommand`, `onBeforeClose`/`readyToClose`.
* `src/imageService.js` — Sharp conversion (replaces `/api/process-image`);
  `client/src/services/apiClient.js` uses it automatically when present.
* `client/src/components/common/DesktopIntegration.jsx` opens files handed over
  by the OS/menu (`.itag` → import, images → new project) and performs the close
  handshake: main intercepts `close`, renderer awaits `saveNow()`, then confirms
  (4 s safety timeout). `will-prevent-unload` is ignored so the web app's
  beforeunload guard never blocks closing.
* Files passed at launch are queued until the renderer reports ready; a single
  instance lock routes later double-clicks to the open window (`open-file` on macOS).
* `--smoke-test` loads the app hidden, checks IndexedDB, the bridge, native TIFF
  conversion and (when a file argument is given) that it opens in the editor,
  then prints a `SMOKE {...}` JSON line and exits with 0/1.
* Packaging: electron-builder (`build` in `desktop/package.json`), NSIS on
  Windows, dmg on macOS, AppImage on Linux; Sharp is unpacked from the asar.

## Optional server

`server/server.js` → `src/app.js` with routes in `src/routes/api.js`:

| Route | Purpose |
|-------|---------|
| `GET /api/health` | liveness |
| `GET /api/version` | app/schema versions |
| `GET /api/config` | limits and capabilities |
| `POST /api/process-image` | convert/resize/rotate an upload to PNG/JPEG/WebP (Sharp) |
| `POST /api/generate-thumbnail` | thumbnail JPEG |

Uploads use Multer memory storage with size + MIME limits; parameters are
validated; errors are JSON.
