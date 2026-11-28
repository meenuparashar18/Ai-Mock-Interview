import { useRef, useState } from 'react';
import { formatDate } from '../lib/scoring.js';

const W = 720;
const H = 210;
const PAD = { top: 16, right: 20, bottom: 26, left: 34 };

/**
 * Change over time → a line. One series only, so there is no legend: the card
 * title names it, the last point is direct-labelled, and hovering reads out any
 * point. A table view sits under the chart for screen readers and print.
 */
export function TrendChart({ points = [] }) {
  const svgRef = useRef(null);
  const [hover, setHover] = useState(null);

  if (points.length < 2) {
    return (
      <p className="hint">
        Finish at least two interviews and your score trend will appear here.
      </p>
    );
  }

  const plotW = W - PAD.left - PAD.right;
  const plotH = H - PAD.top - PAD.bottom;

  const x = (index) => PAD.left + (index / (points.length - 1)) * plotW;
  const y = (value) => PAD.top + plotH - (Math.max(0, Math.min(100, value)) / 100) * plotH;

  const path = points.map((point, index) => `${index ? 'L' : 'M'}${x(index)} ${y(point.overall)}`).join(' ');
  const area = `${path} L${x(points.length - 1)} ${PAD.top + plotH} L${x(0)} ${PAD.top + plotH} Z`;
  const last = points[points.length - 1];

  const handleMove = (event) => {
    const rect = svgRef.current.getBoundingClientRect();
    const relX = ((event.clientX - rect.left) / rect.width) * W;
    const index = Math.round(((relX - PAD.left) / plotW) * (points.length - 1));
    setHover(Math.max(0, Math.min(points.length - 1, index)));
  };

  return (
    <div style={{ position: 'relative' }}>
      <svg
        ref={svgRef}
        viewBox={`0 0 ${W} ${H}`}
        width="100%"
        role="img"
        aria-label="Overall interview score across your recent sessions"
        onMouseMove={handleMove}
        onMouseLeave={() => setHover(null)}
        style={{ display: 'block', overflow: 'visible' }}
      >
        <defs>
          <linearGradient id="trend-fill" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="var(--series-1)" stopOpacity="0.26" />
            <stop offset="100%" stopColor="var(--series-1)" stopOpacity="0" />
          </linearGradient>
        </defs>

        {[0, 50, 100].map((tick) => (
          <g key={tick}>
            <line
              x1={PAD.left}
              x2={W - PAD.right}
              y1={y(tick)}
              y2={y(tick)}
              stroke={tick === 0 ? 'var(--axis)' : 'var(--grid)'}
              strokeWidth="1"
              vectorEffect="non-scaling-stroke"
            />
            <text x={PAD.left - 9} y={y(tick) + 4} textAnchor="end" fill="var(--text-muted)" fontSize="11">
              {tick}
            </text>
          </g>
        ))}

        <path d={area} fill="url(#trend-fill)" />
        <path
          d={path}
          fill="none"
          stroke="var(--series-1)"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
          vectorEffect="non-scaling-stroke"
        />

        {hover !== null ? (
          <line
            x1={x(hover)}
            x2={x(hover)}
            y1={PAD.top}
            y2={PAD.top + plotH}
            stroke="var(--border-strong)"
            strokeWidth="1"
            strokeDasharray="3 3"
            vectorEffect="non-scaling-stroke"
          />
        ) : null}

        {points.map((point, index) => (
          <circle
            key={`${point.date}-${index}`}
            cx={x(index)}
            cy={y(point.overall)}
            r={hover === index ? 5.5 : 3.5}
            fill="var(--series-1)"
            stroke="var(--surface-1)"
            strokeWidth="2"
          />
        ))}

        {/* Only the latest point carries a permanent label — never a number on every point. */}
        <text
          x={x(points.length - 1)}
          y={y(last.overall) - 12}
          textAnchor="end"
          fill="var(--text-primary)"
          fontSize="13"
          fontWeight="700"
        >
          {last.overall}
        </text>

        <text x={PAD.left} y={H - 6} fill="var(--text-muted)" fontSize="11">
          {formatDate(points[0].date)}
        </text>
        <text x={W - PAD.right} y={H - 6} textAnchor="end" fill="var(--text-muted)" fontSize="11">
          {formatDate(last.date)}
        </text>
      </svg>

      {hover !== null ? (
        <div
          style={{
            position: 'absolute',
            left: `${(x(hover) / W) * 100}%`,
            top: 0,
            transform: 'translate(-50%, -104%)',
            background: 'var(--surface-3)',
            border: '1px solid var(--border-strong)',
            borderRadius: 10,
            padding: '0.5rem 0.7rem',
            fontSize: '0.8rem',
            pointerEvents: 'none',
            whiteSpace: 'nowrap',
            boxShadow: 'var(--shadow)',
            zIndex: 2,
          }}
        >
          <strong>{points[hover].overall}</strong> · {points[hover].role}
          <div className="hint">{formatDate(points[hover].date)}</div>
        </div>
      ) : null}

      <details className="small" style={{ marginTop: '0.75rem', color: 'var(--text-muted)' }}>
        <summary style={{ cursor: 'pointer' }}>View as table</summary>
        <table className="table" style={{ marginTop: '0.5rem' }}>
          <thead>
            <tr>
              <th>Date</th>
              <th>Role</th>
              <th>Overall</th>
            </tr>
          </thead>
          <tbody>
            {points.map((point, index) => (
              <tr key={`${point.date}-row-${index}`}>
                <td>{formatDate(point.date)}</td>
                <td>{point.role}</td>
                <td className="tabular">{point.overall}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </details>
    </div>
  );
}
