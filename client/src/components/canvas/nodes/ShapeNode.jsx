import { memo, useMemo } from 'react';
import { Group, Rect, Ellipse, Line, Arrow } from 'react-konva';
import { rootProps } from '@/features/annotations/canvasInteractions.js';
import { normPointsToFlat, normBoxToImage } from '@/utils/coordinates.js';
import { dashArray, hasColor } from '@/utils/style.js';

function strokeProps(a, hitWidth) {
  const stroke = hasColor(a.stroke) && a.strokeWidth > 0 ? a.stroke : undefined;
  return {
    stroke,
    strokeWidth: a.strokeWidth,
    dash: dashArray(a.dash, a.strokeWidth),
    lineCap: 'round',
    lineJoin: 'round',
    hitStrokeWidth: Math.max(a.strokeWidth, hitWidth),
  };
}

function ShapeNode({ a, imageSize, interactive, hitWidth }) {
  const flat = useMemo(
    () => (a.points?.length ? normPointsToFlat(a.points, imageSize) : null),
    [a.points, imageSize]
  );
  const box = useMemo(() => normBoxToImage(a, imageSize), [a, imageSize]);
  const root = rootProps(a, interactive);

  if (a.kind === 'line' || a.kind === 'arrow') {
    if (!flat) return null;
    const heads = a.arrowStart || a.arrowEnd;
    return (
      <Group {...root}>
        {heads ? (
          <Arrow
            points={flat}
            {...strokeProps(a, hitWidth)}
            fill={a.stroke}
            pointerLength={a.pointerSize}
            pointerWidth={a.pointerSize * 0.85}
            pointerAtBeginning={a.arrowStart}
            pointerAtEnding={a.arrowEnd}
          />
        ) : (
          <Line points={flat} {...strokeProps(a, hitWidth)} />
        )}
      </Group>
    );
  }

  if (a.kind === 'freehand') {
    if (!flat) return null;
    return (
      <Group {...root}>
        <Line points={flat} {...strokeProps(a, hitWidth)} tension={a.smoothing} />
      </Group>
    );
  }

  const fill = hasColor(a.fill) ? a.fill : undefined;
  const common = {
    ...strokeProps(a, hitWidth),
    fill,
    fillEnabled: !!fill,
  };

  let shape;
  if (a.kind === 'ellipse' || a.kind === 'circle') {
    shape = (
      <Ellipse x={box.width / 2} y={box.height / 2} radiusX={Math.max(0.5, box.width / 2)} radiusY={Math.max(0.5, box.height / 2)} {...common} />
    );
  } else if (a.kind === 'highlight') {
    shape = (
      <Rect
        width={box.width}
        height={box.height}
        {...common}
        cornerRadius={Math.min(a.cornerRadius * 0.25, box.width / 2, box.height / 2)}
        globalCompositeOperation="multiply"
      />
    );
  } else {
    shape = (
      <Rect
        width={box.width}
        height={box.height}
        {...common}
        cornerRadius={a.kind === 'roundRect' ? Math.min(a.cornerRadius, box.width / 2, box.height / 2) : 0}
      />
    );
  }

  return (
    <Group {...root}>
      <Group id={`${a.id}__tf`} name="tf-target" annId={a.id} x={box.x} y={box.y} rotation={a.rotation}>
        {shape}
      </Group>
    </Group>
  );
}

export default memo(ShapeNode);
