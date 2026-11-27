import {
  MousePointer2,
  Hand,
  MapPin,
  Search,
  Type,
  Minus,
  MoveUpRight,
  Square,
  RectangleHorizontal,
  Circle,
  Egg as EllipseIcon,
  PenLine,
  Highlighter,
  Hash,
  Ruler,
  Crosshair,
} from 'lucide-react';

// kind: how the canvas handles the pointer for this tool
//   click  — single click creates
//   drag   — press, drag, release creates
//   special — custom flow (magnifier fixed mode, select, pan)
export const TOOLS = {
  select: { id: 'select', label: 'Select', icon: MousePointer2, shortcut: 'V', kind: 'special' },
  pan: { id: 'pan', label: 'Pan', icon: Hand, shortcut: 'H', kind: 'special' },
  label: { id: 'label', label: 'Point label', icon: MapPin, shortcut: 'L', kind: 'click' },
  magnifier: { id: 'magnifier', label: 'Magnifier', icon: Search, shortcut: 'M', kind: 'special' },
  text: { id: 'text', label: 'Text', icon: Type, shortcut: 'T', kind: 'click' },
  marker: { id: 'marker', label: 'Numbered marker', icon: Hash, shortcut: 'N', kind: 'click' },
  line: { id: 'line', label: 'Line', icon: Minus, shortcut: '\\', kind: 'drag', shapeKind: 'line' },
  arrow: { id: 'arrow', label: 'Arrow', icon: MoveUpRight, shortcut: 'A', kind: 'drag', shapeKind: 'arrow' },
  rect: { id: 'rect', label: 'Rectangle', icon: Square, shortcut: 'R', kind: 'drag', shapeKind: 'rect' },
  roundRect: { id: 'roundRect', label: 'Rounded rectangle', icon: RectangleHorizontal, shortcut: 'U', kind: 'drag', shapeKind: 'roundRect' },
  circle: { id: 'circle', label: 'Circle', icon: Circle, shortcut: 'C', kind: 'drag', shapeKind: 'circle' },
  ellipse: { id: 'ellipse', label: 'Ellipse', icon: EllipseIcon, shortcut: 'E', kind: 'drag', shapeKind: 'ellipse' },
  freehand: { id: 'freehand', label: 'Freehand', icon: PenLine, shortcut: 'P', kind: 'drag', shapeKind: 'freehand' },
  highlight: { id: 'highlight', label: 'Highlight region', icon: Highlighter, shortcut: 'G', kind: 'drag', shapeKind: 'highlight' },
  measure: { id: 'measure', label: 'Measure', icon: Ruler, shortcut: 'D', kind: 'drag' },
  calibrate: { id: 'calibrate', label: 'Calibrate scale', icon: Crosshair, shortcut: 'K', kind: 'drag' },
};

export const TOOL_GROUPS = [
  ['select', 'pan'],
  ['label', 'marker', 'magnifier', 'text'],
  ['arrow', 'line', 'rect', 'roundRect', 'circle', 'ellipse', 'freehand', 'highlight'],
  ['measure', 'calibrate'],
];

export const SHORTCUT_TO_TOOL = Object.fromEntries(
  Object.values(TOOLS).map((t) => [t.shortcut.toLowerCase(), t.id])
);

export const TOOL_HINTS = {
  select: 'Click to select · Shift-click to add · Drag on empty space to marquee-select · Double-click text to edit',
  pan: 'Drag to pan · Scroll to zoom',
  label: 'Click a point on the image to place an information label',
  magnifier: 'Click the area you want to magnify',
  magnifierFixedDest: 'Now click where the magnified view should appear · Esc to cancel',
  text: 'Click to place a text box',
  marker: 'Click to place the next numbered marker',
  line: 'Drag to draw a line · Shift snaps to 45°',
  arrow: 'Drag to draw an arrow · Shift snaps to 45°',
  rect: 'Drag to draw a rectangle',
  roundRect: 'Drag to draw a rounded rectangle',
  circle: 'Drag to draw a circle',
  ellipse: 'Drag to draw an ellipse',
  freehand: 'Draw freely while holding the mouse button',
  highlight: 'Drag over the region to highlight',
  measure: 'Drag between two points to measure',
  calibrate: 'Drag along an object of known length, then enter its real size',
};
