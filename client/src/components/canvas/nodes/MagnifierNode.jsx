import { memo, useCallback, useMemo } from 'react';
import { Group, Line, Circle, Rect, Image as KImage } from 'react-konva';
import { computeMagnifier, roundRectPath } from '@/features/magnifier/magnifierGeometry.js';
import { rootProps, onLensDragStart, onLensDragMove, onLensDragEnd } from '@/features/annotations/canvasInteractions.js';
import { dashArray, hasColor } from '@/utils/style.js';

/**
 * Live magnifier. The lens content is the ORIGINAL image element drawn with a
 * crop of the source region and clipped to the lens shape — no pre-rendered crop.
 */
function MagnifierNode({ a, imageSize, image, interactive, hitWidth }) {
  const g = useMemo(() => computeMagnifier(a, imageSize), [a, imageSize]);
  const live = interactive && !a.locked;
  const { half, size, radius } = g;
  const isCircle = a.shape === 'circle';

  const clipFunc = useCallback(
    (ctx) => {
      if (isCircle) ctx.arc(0, 0, half, 0, Math.PI * 2, false);
      else roundRectPath(ctx, -half, -half, size, size, radius);
    },
    [isCircle, half, size, radius]
  );

  const indicatorStroke = Math.max(a.connectorWidth * 0.75, 0.5);
  return (
    <Group {...rootProps(a, interactive)}>
      {g.connector && (
        <Line
          points={g.connector}
          stroke={a.connectorColor}
          strokeWidth={a.connectorWidth}
          dash={dashArray(a.connectorStyle, a.connectorWidth)}
          lineCap="round"
          hitStrokeWidth={hitWidth}
          shadowColor="#000"
          shadowOpacity={a.shadow ? 0.35 : 0}
          shadowBlur={a.shadow ? a.connectorWidth * 2 : 0}
          shadowForStrokeEnabled={a.shadow}
        />
      )}
      {a.showSourceIndicator &&
        (isCircle ? (
          <Circle
            x={g.src.x}
            y={g.src.y}
            radius={g.indicatorHalf}
            stroke={a.connectorColor}
            strokeWidth={indicatorStroke}
            hitStrokeWidth={hitWidth}
          />
        ) : (
          <Rect
            x={g.src.x - g.indicatorHalf}
            y={g.src.y - g.indicatorHalf}
            width={g.indicatorHalf * 2}
            height={g.indicatorHalf * 2}
            cornerRadius={Math.min(radius / g.mag, g.indicatorHalf)}
            stroke={a.connectorColor}
            strokeWidth={indicatorStroke}
            hitStrokeWidth={hitWidth}
          />
        ))}
      <Group
        x={g.dst.x}
        y={g.dst.y}
        name="magnifier-lens"
        annId={a.id}
        draggable={live && a.mode === 'movable'}
        onDragStart={onLensDragStart}
        onDragMove={onLensDragMove}
        onDragEnd={onLensDragEnd}
      >
        {a.shadow &&
          (isCircle ? (
            <Circle radius={half} fill={a.outsideColor} shadowColor="#000" shadowBlur={size * 0.08} shadowOpacity={0.35} shadowOffsetY={size * 0.02} listening={false} />
          ) : (
            <Rect
              x={-half}
              y={-half}
              width={size}
              height={size}
              cornerRadius={radius}
              fill={a.outsideColor}
              shadowColor="#000"
              shadowBlur={size * 0.08}
              shadowOpacity={0.35}
              shadowOffsetY={size * 0.02}
              listening={false}
            />
          ))}
        <Group clipFunc={clipFunc}>
          <Rect x={-half} y={-half} width={size} height={size} fill={hasColor(a.outsideColor) ? a.outsideColor : '#e4e4e7'} />
          {image && g.crop && (
            <KImage
              image={image}
              crop={g.crop}
              x={g.draw.x - g.dst.x}
              y={g.draw.y - g.dst.y}
              width={g.draw.width}
              height={g.draw.height}
              listening={false}
            />
          )}
        </Group>
        {a.borderWidth > 0 && hasColor(a.borderColor) &&
          (isCircle ? (
            <Circle radius={half} stroke={a.borderColor} strokeWidth={a.borderWidth} listening={false} />
          ) : (
            <Rect
              x={-half}
              y={-half}
              width={size}
              height={size}
              cornerRadius={radius}
              stroke={a.borderColor}
              strokeWidth={a.borderWidth}
              listening={false}
            />
          ))}
      </Group>
    </Group>
  );
}

export default memo(MagnifierNode);
