import { memo, useMemo } from 'react';
import { Group, Line, Arrow, Rect, Text } from 'react-konva';
import { rootProps } from '@/features/annotations/canvasInteractions.js';
import { measureGeometry, formatLength, readableAngle } from '@/features/measurements/measure.js';
import { measureTextWidth } from '@/features/annotations/labelLayout.js';
import { fontStack, hasColor } from '@/utils/style.js';

function MeasureNode({ a, imageSize, calibration, interactive, hitWidth }) {
  const g = useMemo(() => measureGeometry(a, imageSize), [a, imageSize]);
  const label = useMemo(() => {
    const t = formatLength(g.lengthPx, calibration, a.precision);
    return a.labelPrefix ? `${a.labelPrefix} ${t}` : t;
  }, [g.lengthPx, calibration, a.precision, a.labelPrefix]);
  const family = fontStack('sans');
  const textW = useMemo(
    () => measureTextWidth({ text: label, fontSize: a.fontSize, fontFamily: family, fontStyle: 'bold' }),
    [label, a.fontSize, family]
  );

  const { p1, p2 } = g;
  const points = [p1.x, p1.y, p2.x, p2.y];
  const angle = readableAngle(p1, p2);
  const mid = { x: (p1.x + p2.x) / 2, y: (p1.y + p2.y) / 2 };
  const len = Math.max(1e-6, g.lengthPx);
  const nx = -(p2.y - p1.y) / len;
  const ny = (p2.x - p1.x) / len;
  const tick = a.capSize * 0.6;
  const padX = a.fontSize * 0.45;
  const padY = a.fontSize * 0.25;
  const lw = textW + padX * 2;
  const lh = a.fontSize + padY * 2;

  return (
    <Group {...rootProps(a, interactive)}>
      {g.extension && (
        <Line
          points={g.extension}
          stroke={a.color}
          strokeWidth={Math.max(a.strokeWidth * 0.6, 0.5)}
          dash={[a.strokeWidth * 3, a.strokeWidth * 2]}
          hitStrokeWidth={hitWidth}
        />
      )}
      {a.endCap === 'arrow' ? (
        <Arrow
          points={points}
          stroke={a.color}
          fill={a.color}
          strokeWidth={a.strokeWidth}
          pointerLength={a.capSize}
          pointerWidth={a.capSize * 0.75}
          pointerAtBeginning
          pointerAtEnding
          hitStrokeWidth={hitWidth}
        />
      ) : (
        <Line points={points} stroke={a.color} strokeWidth={a.strokeWidth} lineCap="round" hitStrokeWidth={hitWidth} />
      )}
      {a.endCap === 'tick' &&
        [p1, p2].map((p, i) => (
          <Line
            key={i}
            points={[p.x - nx * tick, p.y - ny * tick, p.x + nx * tick, p.y + ny * tick]}
            stroke={a.color}
            strokeWidth={a.strokeWidth}
            lineCap="round"
          />
        ))}
      {a.showLabel && (
        <Group x={mid.x} y={mid.y} rotation={angle}>
          <Rect
            x={-lw / 2}
            y={-lh / 2}
            width={lw}
            height={lh}
            fill={hasColor(a.labelBg) ? a.labelBg : 'rgba(0,0,0,0.001)'}
            cornerRadius={lh * 0.25}
            stroke={a.color}
            strokeWidth={Math.max(a.strokeWidth * 0.5, 0.5)}
          />
          <Text
            x={-lw / 2}
            y={-lh / 2}
            width={lw}
            height={lh}
            text={label}
            align="center"
            verticalAlign="middle"
            fontSize={a.fontSize}
            fontFamily={family}
            fontStyle="bold"
            fill={a.labelColor}
            listening={false}
          />
        </Group>
      )}
    </Group>
  );
}

export default memo(MeasureNode);
