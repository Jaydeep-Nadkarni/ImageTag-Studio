import { memo, useMemo } from 'react';
import { Group, Rect, Text } from 'react-konva';
import { rootProps, onTextDblClick } from '@/features/annotations/canvasInteractions.js';
import { measureTextHeight } from '@/features/annotations/labelLayout.js';
import { normXToImage, normYToImage } from '@/utils/coordinates.js';
import { fontStack, konvaFontStyle, hasColor } from '@/utils/style.js';

export function textBoxLayout(a, imageSize) {
  const fontFamily = fontStack(a.fontFamily);
  const fontStyle = konvaFontStyle(a.bold, a.italic);
  const innerW = Math.max(1, a.width - a.padding * 2);
  const textH = measureTextHeight({
    text: a.text || ' ',
    fontSize: a.fontSize,
    fontFamily,
    fontStyle,
    width: innerW,
    lineHeight: a.lineHeight,
  });
  return {
    x: normXToImage(a.x, imageSize),
    y: normYToImage(a.y, imageSize),
    width: a.width,
    height: Math.max(textH, a.fontSize * a.lineHeight) + a.padding * 2,
    fontFamily,
    fontStyle,
  };
}

function TextNode({ a, imageSize, interactive, isEditing }) {
  const L = useMemo(() => textBoxLayout(a, imageSize), [a, imageSize]);
  return (
    <Group {...rootProps(a, interactive)} onDblClick={onTextDblClick} onDblTap={onTextDblClick}>
      <Group id={`${a.id}__tf`} name="tf-target" annId={a.id} x={L.x} y={L.y} rotation={a.rotation}>
        <Rect
          width={L.width}
          height={L.height}
          fill={hasColor(a.bgColor) ? a.bgColor : 'rgba(0,0,0,0.001)'}
          stroke={hasColor(a.borderColor) && a.borderWidth > 0 ? a.borderColor : undefined}
          strokeWidth={a.borderWidth}
          cornerRadius={a.cornerRadius}
        />
        <Text
          width={L.width}
          padding={a.padding}
          text={a.text}
          fontSize={a.fontSize}
          fontFamily={L.fontFamily}
          fontStyle={L.fontStyle}
          textDecoration={a.underline ? 'underline' : ''}
          align={a.align}
          lineHeight={a.lineHeight}
          wrap="word"
          fill={a.color}
          visible={!isEditing}
          listening={false}
        />
      </Group>
    </Group>
  );
}

export default memo(TextNode);
