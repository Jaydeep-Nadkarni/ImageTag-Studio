import { memo } from 'react';
import { Layer } from 'react-konva';
import { useEditorStore } from '@/stores/editorStore.js';
import { useViewportStore } from '@/stores/viewportStore.js';
import LabelNode from './nodes/LabelNode.jsx';
import MagnifierNode from './nodes/MagnifierNode.jsx';
import TextNode from './nodes/TextNode.jsx';
import ShapeNode from './nodes/ShapeNode.jsx';
import MarkerNode from './nodes/MarkerNode.jsx';
import MeasureNode from './nodes/MeasureNode.jsx';

/** Hit tolerance in image px, quantised to powers of two so zooming rarely re-renders nodes. */
const hitBucket = (zoom) => 2 ** Math.round(Math.log2(12 / zoom));

function AnnotationLayer({ image, interactive }) {
  const annotations = useEditorStore((s) => s.annotations);
  const imageSize = useEditorStore((s) => s.image);
  const calibration = useEditorStore((s) => s.calibration);
  const editingTextId = useEditorStore((s) => s.editingTextId);
  const tool = useEditorStore((s) => s.tool);
  const hitWidth = useViewportStore((s) => hitBucket(s.zoom));
  const live = interactive && tool === 'select';
  if (!imageSize) return null;

  return (
    <Layer name="annotation-layer" listening={live}>
      {annotations.map((a) => {
        if (!a.visible) return null;
        switch (a.type) {
          case 'label':
            return <LabelNode key={a.id} a={a} imageSize={imageSize} interactive={live} hitWidth={hitWidth} />;
          case 'magnifier':
            return <MagnifierNode key={a.id} a={a} imageSize={imageSize} image={image} interactive={live} hitWidth={hitWidth} />;
          case 'text':
            return <TextNode key={a.id} a={a} imageSize={imageSize} interactive={live} isEditing={editingTextId === a.id} />;
          case 'shape':
            return <ShapeNode key={a.id} a={a} imageSize={imageSize} interactive={live} hitWidth={hitWidth} />;
          case 'marker':
            return <MarkerNode key={a.id} a={a} imageSize={imageSize} interactive={live} />;
          case 'measure':
            return (
              <MeasureNode key={a.id} a={a} imageSize={imageSize} calibration={calibration} interactive={live} hitWidth={hitWidth} />
            );
          default:
            return null;
        }
      })}
    </Layer>
  );
}

export default memo(AnnotationLayer);
