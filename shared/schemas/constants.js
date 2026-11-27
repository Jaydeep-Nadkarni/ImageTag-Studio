// Shared constants used by the client, the export viewer and the optional server.
// Plain ES modules with no dependencies so every runtime can import them.

export const APP_NAME = 'ImageTag Studio';
export const APP_VERSION = '1.0.0';

/** Version of the project/annotation data model. Bump when the shape changes. */
export const SCHEMA_VERSION = 1;

/** Version of the .itag ZIP container layout. */
export const ITAG_FORMAT = 'imagetag-studio-project';
export const ITAG_FORMAT_VERSION = 1;

export const ANNOTATION_TYPES = ['label', 'magnifier', 'text', 'shape', 'marker', 'measure'];
export const SHAPE_KINDS = ['line', 'arrow', 'rect', 'roundRect', 'circle', 'ellipse', 'freehand', 'highlight'];
export const BOX_SHAPE_KINDS = ['rect', 'roundRect', 'circle', 'ellipse', 'highlight'];
export const POINT_SHAPE_KINDS = ['line', 'arrow', 'freehand'];
export const MEASURE_KINDS = ['distance', 'horizontal', 'vertical'];

export const DASH_STYLES = ['solid', 'dashed', 'dotted'];
export const CONNECTOR_STYLES = ['solid', 'dashed', 'dotted', 'none'];

/** Font keys map to CSS font stacks; stacks work for both DOM and canvas. */
export const FONT_STACKS = {
  sans: 'Inter, "Segoe UI", system-ui, -apple-system, Helvetica, Arial, sans-serif',
  serif: 'Georgia, "Times New Roman", Times, serif',
  mono: '"JetBrains Mono", Consolas, "Courier New", monospace',
  arial: 'Arial, Helvetica, sans-serif',
  helvetica: 'Helvetica, Arial, sans-serif',
  verdana: 'Verdana, Geneva, sans-serif',
  times: '"Times New Roman", Times, serif',
  courier: '"Courier New", Courier, monospace',
};
export const FONT_KEYS = Object.keys(FONT_STACKS);
export const FONT_LABELS = {
  sans: 'System Sans',
  serif: 'Georgia',
  mono: 'Monospace',
  arial: 'Arial',
  helvetica: 'Helvetica',
  verdana: 'Verdana',
  times: 'Times New Roman',
  courier: 'Courier New',
};

export const UNITS = ['px', 'mm', 'cm', 'm', 'in', 'ft', 'µm', 'km'];

export const SUPPORTED_IMAGE_MIME = [
  'image/jpeg',
  'image/png',
  'image/webp',
  'image/gif',
  'image/bmp',
  'image/avif',
  'image/svg+xml',
];

export const MIME_EXTENSIONS = {
  'image/jpeg': 'jpg',
  'image/png': 'png',
  'image/webp': 'webp',
  'image/gif': 'gif',
  'image/bmp': 'bmp',
  'image/avif': 'avif',
  'image/svg+xml': 'svg',
};

export const LIMITS = {
  maxImageBytes: 200 * 1024 * 1024,
  maxImagePixels: 150_000_000,
  maxImageSide: 30_000,
  maxAnnotations: 5000,
  maxPoints: 5000,
  maxTitle: 300,
  maxDescription: 5000,
  maxText: 10000,
  maxName: 120,
  maxItagBytes: 400 * 1024 * 1024,
};
