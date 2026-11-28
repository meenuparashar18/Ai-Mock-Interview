import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { EvaluationCard } from '../components/EvaluationCard.jsx';
import { HeroScore } from '../components/HeroScore.jsx';
import { Loading } from '../components/Layout.jsx';
import { ScoreBreakdown } from '../components/Meters.jsx';
import { api } from '../lib/api.js';
import { formatDateTime, formatDuration, toneClass } from '../lib/scoring.js';

function QuestionAccordion({ question }) {
  const [open, setOpen] = useState(false);
  const score = question.evaluation?.overall ?? 0;

  return (
    <div className="qa-item">
      <button type="button" className="qa-head" onClick={() => setOpen((value) => !value)} aria-expanded={open}>
        <span className="q-no">{question.order}</span>
        <span style={{ flex: 1, minWidth: 0 }}>
          <span style={{ display: 'block', fontWeight: 600 }}>{question.text}</span>
          <span className="hint">
            {question.category}
            {question.answer?.wordCount ? ` · ${question.answer.wordCount} words` : ''}
            {question.answer?.inputMode === 'spoken' ? ' · spoken' : ''}
          </span>
        </span>
        <span className={toneClass(score)}>{score}</span>
        <span className="text-muted" aria-hidden="true">{open ? '▲' : '▼'}</span>
      </button>

      {open ? (
        <div className="qa-body">
          <div>
            <div className="card-title">Your answer</div>
            <p className="answer-quote">{question.answer?.text?.trim() || '(skipped)'}</p>
          </div>
          <EvaluationCard evaluation={question.evaluation} title="How it was graded" />
        </div>
      ) : null}
    </div>
  );
}

export default function Report() {
  const { id } = useParams();
  const navigate = useNavigate();

  const [session, setSession] = useState(null);
  const [error, setError] = useState('');
  const [practising, setPractising] = useState(false);

  useEffect(() => {
    api
      .getSession(id)
      .then((data) => {
        if (data.session.status === 'in_progress') {
          navigate(`/interview/${id}`, { replace: true });
          return;
        }
        setSession(data.session);
      })
      .catch((err) => setError(err.message));
  }, [id, navigate]);

  const practiceAgain = async () => {
    setPractising(true);
    setError('');
    try {
      const data = await api.practiceAgain(id);
      navigate(`/interview/${data.session.id}`, { replace: true });
    } catch (err) {
      setError(err.message);
      setPractising(false);
    }
  };

  if (error && !session) return <div className="alert alert-error">{error}</div>;
  if (!session) return <Loading label="Loading your report…" />;

  if (practising) {
    return (
      <div className="center-state">
        <span className="spinner lg" />
        <h2 style={{ fontSize: '1.2rem' }}>Building your practice round…</h2>
        <p className="hint">Fresh questions, weighted towards the areas you lost points on.</p>
      </div>
    );
  }

  const report = session.report;
  const answered = session.questions.filter((question) => question.answer?.submittedAt);

  return (
    <>
      <div className="page-head">
        <div>
          <h1>
            {session.role.icon} {session.role.label} · report
          </h1>
          <p className="sub">
            {formatDateTime(session.completedAt || session.createdAt)} · {session.difficulty} level ·{' '}
            {answered.length} answers · {formatDuration(session.durationSec)}
            {session.origin === 'practice-again' ? ' · practice round' : ''}
          </p>
        </div>
        <div className="row no-print">
          <button type="button" className="btn" onClick={() => window.print()}>
            Save as PDF
          </button>
          <button type="button" className="btn btn-primary" onClick={practiceAgain}>
            🔁 Practice again
          </button>
        </div>
      </div>

      {error ? <div className="alert alert-error" style={{ marginBottom: '1rem' }}>{error}</div> : null}

      {!report ? (
        <div className="empty">This session was abandoned before any answer was graded.</div>
      ) : (
        <div className="stack" style={{ gap: '1.25rem' }}>
          <div className="grid grid-2">
            <section className="card pad-lg">
              <HeroScore value={report.overall} grade={report.grade} />
              {report.readiness ? (
                <p className="small text-secondary" style={{ marginTop: '1rem' }}>{report.readiness}</p>
              ) : null}
            </section>

            <section className="card pad-lg">
              <div className="card-title">Score breakdown</div>
              <ScoreBreakdown scores={report.scores} showHelp />
              {!report.aiPowered ? (
                <p className="hint" style={{ marginTop: '0.9rem' }}>
                  Scored by the offline engine — add a Gemini key for full AI evaluation.
                </p>
              ) : null}
            </section>
          </div>

          {report.summary ? (
            <section className="card pad-lg">
              <div className="card-title">How you came across</div>
              <p className="text-secondary">{report.summary}</p>
            </section>
          ) : null}

          <div className="grid grid-2">
            <section className="card">
              <div className="card-title">Strengths</div>
              {report.strengths?.length ? (
                <ul className="feedback-list">
                  {report.strengths.map((item, index) => (
                    <li key={`str-${index}`}>{item}</li>
                  ))}
                </ul>
              ) : (
                <p className="hint">Nothing stood out yet — depth and structure are the fastest wins.</p>
              )}
            </section>

            <section className="card">
              <div className="card-title">Weak areas</div>
              <div className="row" style={{ gap: '0.4rem' }}>
                {report.weakAreas?.length ? (
                  report.weakAreas.map((area, index) => (
                    <span key={`weak-${index}`} className="kw kw-miss">{area}</span>
                  ))
                ) : (
                  <span className="hint">No recurring weak spots detected.</span>
                )}
              </div>
              {report.nextFocus?.length ? (
                <>
                  <hr className="hairline" />
                  <div className="card-title">Study before your next round</div>
                  <div className="row" style={{ gap: '0.4rem' }}>
                    {report.nextFocus.map((item, index) => (
                      <span key={`focus-${index}`} className="chip">{item}</span>
                    ))}
                  </div>
                </>
              ) : null}
            </section>
          </div>

          {report.tips?.length ? (
            <section className="stack">
              <div className="card-title">Your personalised improvement plan</div>
              <div className="grid grid-2">
                {report.tips.map((tip, index) => (
                  <article key={`tip-${index}`} className="card">
                    <span className="badge badge-ai">{tip.area}</span>
                    <p style={{ marginTop: '0.6rem', fontWeight: 550 }}>{tip.tip}</p>
                    {tip.action ? (
                      <p className="small text-muted" style={{ marginTop: '0.4rem' }}>
                        <strong style={{ color: 'var(--series-3)' }}>Do this: </strong>
                        {tip.action}
                      </p>
                    ) : null}
                  </article>
                ))}
              </div>
            </section>
          ) : null}

          <section className="stack">
            <div className="card-title">Answer-by-answer breakdown</div>
            {answered.map((question) => (
              <QuestionAccordion key={question.order} question={question} />
            ))}
          </section>

          <section className="card spread no-print">
            <div>
              <strong>Ready for another round?</strong>
              <p className="hint">
                Practice mode reuses this role and level, but generates new questions aimed at your weak areas.
              </p>
            </div>
            <div className="row">
              <Link to="/history" className="btn btn-ghost">All sessions</Link>
              <button type="button" className="btn btn-primary btn-lg" onClick={practiceAgain}>
                🔁 Practice again
              </button>
            </div>
          </section>
        </div>
      )}
    </>
  );
}
