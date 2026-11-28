import { DIMENSIONS } from '../lib/scoring.js';

/**
 * Magnitude on a fixed 0-100 scale → a thin bar anchored at the baseline.
 * Every bar is directly labelled (name + value), so identity is never colour-alone.
 */
export function ScoreMeter({ label, value = 0, color = 'var(--series-1)', help, height = 8 }) {
  const pct = Math.max(0, Math.min(100, Math.round(value)));

  return (
    <div className="meter">
      <div className="meter-head">
        <span className="meter-name">
          <span className="meter-swatch" style={{ background: color }} aria-hidden="true" />
          {label}
        </span>
        <span className="meter-value">{pct}</span>
      </div>

      <div
        role="meter"
        aria-label={label}
        aria-valuenow={pct}
        aria-valuemin={0}
        aria-valuemax={100}
        style={{
          height,
          borderRadius: 999,
          background: 'var(--surface-3)',
          overflow: 'hidden',
        }}
      >
        <div
          style={{
            width: `${pct}%`,
            height: '100%',
            background: color,
            borderRadius: '0 4px 4px 0',
            transition: 'width 0.5s cubic-bezier(0.4, 0, 0.2, 1)',
          }}
        />
      </div>

      {help ? <span className="hint">{help}</span> : null}
    </div>
  );
}

/** The three-dimension block used on the report, history rows and live sidebar. */
export function ScoreBreakdown({ scores, showHelp = false, height = 8 }) {
  if (!scores) return null;

  return (
    <div className="stack" style={{ gap: '0.85rem' }}>
      {DIMENSIONS.map((dimension) => (
        <ScoreMeter
          key={dimension.key}
          label={dimension.label}
          value={scores[dimension.key] || 0}
          color={dimension.color}
          help={showHelp ? dimension.help : undefined}
          height={height}
        />
      ))}
    </div>
  );
}
