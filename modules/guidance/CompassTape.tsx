const CARDINALS_16 = [
  'N', 'NNE', 'NE', 'ENE', 'E', 'ESE', 'SE', 'SSE',
  'S', 'SSW', 'SW', 'WSW', 'W', 'WNW', 'NW', 'NNW',
] as const;

const CARDINALS_8 = ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'] as const;

export function CompassTape({
  bearing,
  compact = false,
  className = '',
}: {
  bearing: number;
  compact?: boolean;
  className?: string;
}) {
  const safeBearing = Number.isFinite(bearing) ? bearing : 0;
  const heading = ((Math.round(safeBearing) % 360) + 360) % 360;
  const deg = ((safeBearing % 360) + 360) % 360;
  const cardinal = CARDINALS_16[Math.round(heading / 22.5) % 16];
  const degreeText = `${String(heading).padStart(3, '0')}°`;
  const label = `${degreeText} ${cardinal}`;
  const pxPerDeg = compact ? 1.55 : 1.85;

  const ticks: { angle: number; delta: number }[] = [];
  for (let angle = 0; angle < 360; angle += 5) {
    const delta = ((angle - deg + 540) % 360) - 180;
    if (delta >= -85 && delta <= 85) {
      ticks.push({ angle, delta });
    }
  }
  ticks.sort((a, b) => a.delta - b.delta);

  const northDelta = Math.abs(((0 - deg + 540) % 360) - 180);
  const centerReadoutText = northDelta < 15 ? `${degreeText} N` : degreeText;

  return (
    <div
      className={className ? `guidance-compass-tape ${className}` : 'guidance-compass-tape'}
      data-compact={compact ? 'true' : 'false'}
      aria-label={`当前朝向 ${label}`}
    >
      <span className="guidance-compass-notch" aria-hidden="true">▾</span>
      <div className="guidance-compass-viewport" aria-hidden="true">
        <div className="guidance-compass-ticks">
          {ticks.map(({ angle, delta }) => {
            const isCardinal = angle % 45 === 0;
            const isMedium = !isCardinal && angle % 15 === 0;
            const tickKind = isCardinal ? 'cardinal' : isMedium ? 'medium' : 'short';
            const cardinalLabel = isCardinal && Math.abs(delta) >= 15
              ? CARDINALS_8[(angle / 45) % 8]
              : null;
            return (
              <div
                key={angle}
                className="guidance-compass-tick"
                data-tick={tickKind}
                data-north={angle === 0 ? 'true' : undefined}
                style={{ left: `calc(50% + ${delta * pxPerDeg}px)` }}
              >
                <span className="guidance-compass-tick-mark" />
                {cardinalLabel && <span className="guidance-compass-tick-label">{cardinalLabel}</span>}
              </div>
            );
          })}
        </div>
        <div className="guidance-compass-readout" aria-hidden="true">{centerReadoutText}</div>
      </div>
    </div>
  );
}
