import { memo, useMemo } from 'react';
import { Group, Line, Circle, Rect, Text } from 'react-konva';
import { layoutLabel } from '@/features/annotations/labelLayout.js';
import {
  rootProps,
  onLabelBoxDragStart,
  onLabelBoxDragMove,
  onLabelBoxDragEnd,
  onLabelDblClick,
} from '@/features/annotations/canvasInteractions.js';
import { dashArray, hasColor } from '@/utils/style.js';

function AnchorDot({ a, x, y, hitWidth }) {
  if (a.dotShape === 'none') {
    return <Circle x={x} y={y} radius={Math.max(a.dotRadius, hitWidth / 2)} fill="transparent" />;
  }
  if (a.dotShape === 'ring') {
    return (
      <>
        <Circle x={x} y={y} radius={a.dotRadius} stroke={a.dotStrokeColor} strokeWidth={a.dotStrokeWidth + a.dotRadius * 0.6} />
        <Circle x={x} y={y} radius={a.dotRadius} stroke={a.dotColor} strokeWidth={a.dotRadius * 0.6} hitStrokeWidth={hitWidth} />
      </>
    );
  }
  return (
    <Circle
      x={x}
      y={y}
      radius={a.dotRadius}
      fill={a.dotColor}
      stroke={hasColor(a.dotStrokeColor) && a.dotStrokeWidth > 0 ? a.dotStrokeColor : undefined}
      strokeWidth={a.dotStrokeWidth}
      hitStrokeWidth={hitWidth}
    />
  );
}

function LabelNode({ a, imageSize, interactive, hitWidth }) {
  const L = useMemo(() => layoutLabel(a, imageSize), [a, imageSize]);
  const live = interactive && !a.locked;
  return (
    <Group {...rootProps(a, interactive)} onDblClick={onLabelDblClick}>
      {L.connector && (
        <Line
          points={L.connector}
          stroke={a.connectorColor}
          strokeWidth={a.connectorWidth}
          dash={dashArray(a.connectorStyle, a.connectorWidth)}
          lineCap="round"
          lineJoin="round"
          hitStrokeWidth={hitWidth}
        />
      )}
      <AnchorDot a={a} x={L.anchor.x} y={L.anchor.y} hitWidth={hitWidth} />
      <Group
        x={L.box.x}
        y={L.box.y}
        name="label-box"
        annId={a.id}
        draggable={live}
        onDragStart={onLabelBoxDragStart}
        onDragMove={onLabelBoxDragMove}
        onDragEnd={onLabelBoxDragEnd}
      >
        <Rect
          width={L.box.width}
          height={L.box.height}
          fill={hasColor(a.bgColor) ? a.bgColor : 'rgba(0,0,0,0.001)'}
          stroke={hasColor(a.borderColor) && a.borderWidth > 0 ? a.borderColor : undefined}
          strokeWidth={a.borderWidth}
          cornerRadius={a.cornerRadius}
        />
        {L.badge && (
          <>
            <Circle x={L.badge.cx} y={L.badge.cy} radius={L.badge.r} fill={a.dotColor} />
            <Text
              x={L.badge.cx - L.badge.r}
              y={L.badge.cy - L.badge.r}
              width={L.badge.r * 2}
              height={L.badge.r * 2}
              text={L.badge.text}
              align="center"
              verticalAlign="middle"
              fontSize={a.fontSize * 0.8}
              fontStyle="bold"
              fontFamily={L.fontFamily}
              fill="#ffffff"
              listening={false}
            />
          </>
        )}
        <Text
          x={L.title.x}
          y={L.title.y}
          width={L.title.width}
          text={L.title.text}
          fontSize={L.title.fontSize}
          fontFamily={L.fontFamily}
          fontStyle="bold"
          lineHeight={1.2}
          wrap="word"
          fill={a.textColor}
          listening={false}
        />
        {L.desc && (
          <Text
            x={L.desc.x}
            y={L.desc.y}
            width={L.desc.width}
            text={L.desc.text}
            fontSize={L.desc.fontSize}
            fontFamily={L.fontFamily}
            lineHeight={1.3}
            wrap="word"
            fill={a.textColor}
            opacity={0.78}
            listening={false}
          />
        )}
      </Group>
    </Group>
  );
}

export default memo(LabelNode);
