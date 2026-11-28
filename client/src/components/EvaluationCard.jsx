import { ScoreBreakdown } from './Meters.jsx';
import { toneClass } from '../lib/scoring.js';

export function EvaluationCard({ evaluation, title = 'Aria’s evaluation' }) {
  if (!evaluation) return null;

  const { scores, overall, verdict, feedback, strengths, improvements, keywordsHit, keywordsMissed, modelAnswer } =
    evaluation;

  return (
    <section className="eval-card stack">
      <div className="spread">
        <div>
          <div className="card-title" style={{ marginBottom: '0.25rem' }}>{title}</div>
          <strong style={{ fontSize: '1.05rem' }}>{verdict || 'Answer graded'}</strong>
        </div>
        <div className="row">
          {!evaluation.aiPowered ? <span className="badge badge-warn">Offline scoring</span> : null}
          <span className={toneClass(overall)} style={{ fontSize: '0.95rem', padding: '0.3rem 0.75rem' }}>
            {overall}/100
          </span>
        </div>
      </div>

      <ScoreBreakdown scores={scores} height={7} />

      {feedback ? <p className="small text-secondary">{feedback}</p> : null}

      {strengths?.length ? (
        <div>
          <div className="card-title">What worked</div>
          <ul className="feedback-list">
            {strengths.map((item, index) => (
              <li key={`s-${index}`}>{item}</li>
            ))}
          </ul>
        </div>
      ) : null}

      {improvements?.length ? (
        <div>
          <div className="card-title">Fix next time</div>
          <ul className="feedback-list">
            {improvements.map((item, index) => (
              <li key={`i-${index}`}>{item}</li>
            ))}
          </ul>
        </div>
      ) : null}

      {keywordsHit?.length || keywordsMissed?.length ? (
        <div className="row" style={{ gap: '0.4rem' }}>
          {keywordsHit?.map((item, index) => (
            <span key={`hit-${index}`} className="kw kw-hit">✓ {item}</span>
          ))}
          {keywordsMissed?.map((item, index) => (
            <span key={`miss-${index}`} className="kw kw-miss">✕ {item}</span>
          ))}
        </div>
      ) : null}

      {modelAnswer ? (
        <details>
          <summary className="small" style={{ cursor: 'pointer', color: 'var(--text-muted)' }}>
            Show a model answer
          </summary>
          <p className="model-answer" style={{ marginTop: '0.6rem' }}>{modelAnswer}</p>
        </details>
      ) : null}
    </section>
  );
}
