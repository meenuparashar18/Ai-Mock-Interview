import { gradeFor, scoreTone } from '../lib/scoring.js';

const TONE_COLOR = {
  good: 'var(--good)',
  warn: 'var(--warning)',
  bad: 'var(--critical)',
};

/**
 * The headline number. A single value doesn't need a chart — it needs to be big,
 * so this is a hero figure with a progress ring, not a gauge chart.
 */
export function HeroScore({ value = 0, grade, size = 148, label = 'Overall score' }) {
  const score = Math.max(0, Math.min(100, Math.round(value)));
  const tone = scoreTone(score);
  const color = TONE_COLOR[tone];

  const stroke = 11;
  const radius = (size - stroke) / 2;
  const circumference = 2 * Math.PI * radius;
  const dash = (score / 100) * circumference;

  return (
    <div className="row" style={{ gap: '1.25rem', alignItems: 'center' }}>
      <div style={{ position: 'relative', width: size, height: size, flex: 'none' }}>
        <svg width={size} height={size} role="img" aria-label={`${label}: ${score} out of 100`}>
          <circle
            cx={size / 2}
            cy={size / 2}
            r={radius}
            fill="none"
            stroke="var(--surface-3)"
            strokeWidth={stroke}
          />
          <circle
            cx={size / 2}
            cy={size / 2}
            r={radius}
            fill="none"
            stroke={color}
            strokeWidth={stroke}
            strokeLinecap="round"
            strokeDasharray={`${dash} ${circumference - dash}`}
            transform={`rotate(-90 ${size / 2} ${size / 2})`}
            style={{ transition: 'stroke-dasharray 0.8s cubic-bezier(0.4, 0, 0.2, 1)' }}
          />
        </svg>

        <div
          style={{
            position: 'absolute',
            inset: 0,
            display: 'grid',
            placeContent: 'center',
            textAlign: 'center',
          }}
        >
          <div style={{ fontSize: size * 0.28, fontWeight: 700, letterSpacing: '-0.04em', lineHeight: 1 }}>
            {score}
          </div>
          <div className="hint" style={{ marginTop: 2 }}>out of 100</div>
        </div>
      </div>

      <div className="stack" style={{ gap: '0.4rem' }}>
        <span className="card-title" style={{ margin: 0 }}>{label}</span>
        <div className="row" style={{ gap: '0.5rem' }}>
          <span
            className="badge"
            style={{ borderColor: color, color, background: 'transparent', fontSize: '1rem', padding: '0.3rem 0.8rem' }}
          >
            Grade {grade || gradeFor(score)}
          </span>
          <span className="badge">
            {tone === 'good' ? 'Interview ready' : tone === 'warn' ? 'Getting there' : 'Needs work'}
          </span>
        </div>
      </div>
    </div>
  );
}
