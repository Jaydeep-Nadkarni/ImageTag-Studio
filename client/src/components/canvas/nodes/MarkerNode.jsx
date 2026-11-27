import { memo, useMemo } from 'react';
import { Group, Circle, Rect, Text } from 'react-konva';
import { rootProps, onMarkerDblClick } from '@/features/annotations/canvasInteractions.js';
import { measureTextWidth } from '@/features/annotations/labelLayout.js';
import { normToImage } from '@/utils/coordinates.js';
import { fontStack, hasColor } from '@/utils/style.js';

function MarkerNode({ a, imageSize, interactive }) {
  const p = useMemo(() => normToImage(a.pos, imageSize), [a.pos, imageSize]);
  const r = a.size / 2;
  const family = fontStack(a.fontFamily);
  const numSize = a.size * (String(a.number).length > 2 ? 0.38 : 0.5);
  const stroke = hasColor(a.borderColor) && a.borderWidth > 0 ? a.borderColor : undefined;

  const title = a.showTitle && a.title ? a.title : null;
  const titleFont = a.size * 0.5;
  const titlePad = titleFont * 0.45;
  const titleW = useMemo(
    () => (title ? measureTextWidth({ text: title, fontSize: titleFont, fontFamily: family, fontStyle: 'bold' }) : 0),
    [title, titleFont, family]
  );

  return (
    <Group {...rootProps(a, interactive)} onDblClick={onMarkerDblClick}>
      {title && (
        <Group x={p.x + r + titleFont * 0.4} y={p.y - (titleFont + titlePad * 2) / 2}>
          <Rect width={titleW + titlePad * 2} height={titleFont + titlePad * 2} fill={a.titleBg} cornerRadius={titlePad} />
          <Text
            x={titlePad}
            y={titlePad}
            text={title}
            fontSize={titleFont}
            fontFamily={family}
            fontStyle="bold"
            fill={a.titleColor}
            listening={false}
          />
        </Group>
      )}
      {a.shape === 'square' ? (
        <Rect x={p.x - r} y={p.y - r} width={a.size} height={a.size} cornerRadius={a.size * 0.18} fill={a.bgColor} stroke={stroke} strokeWidth={a.borderWidth} />
      ) : (
        <Circle x={p.x} y={p.y} radius={r} fill={a.bgColor} stroke={stroke} strokeWidth={a.borderWidth} />
      )}
      <Text
        x={p.x - r}
        y={p.y - r}
        width={a.size}
        height={a.size}
        text={String(a.number)}
        align="center"
        verticalAlign="middle"
        fontSize={numSize}
        fontFamily={family}
        fontStyle="bold"
        fill={a.textColor}
        listening={false}
      />
    </Group>
  );
}

export default memo(MarkerNode);
