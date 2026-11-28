import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { EvaluationCard } from '../components/EvaluationCard.jsx';
import { Loading } from '../components/Layout.jsx';
import { ScoreBreakdown } from '../components/Meters.jsx';
import { useSpeechRecognition, useSpeechSynthesis } from '../hooks/useSpeech.js';
import { api } from '../lib/api.js';
import { formatClock } from '../lib/scoring.js';

export default function Interview() {
  const { id } = useParams();
  const navigate = useNavigate();

  const [session, setSession] = useState(null);
  const [index, setIndex] = useState(0);
  const [answer, setAnswer] = useState('');
  const [evaluation, setEvaluation] = useState(null);
  const [progress, setProgress] = useState(null);
  const [seconds, setSeconds] = useState(0);
  const [submitting, setSubmitting] = useState(false);
  const [finishing, setFinishing] = useState(false);
  const [error, setError] = useState('');
  const [readAloud, setReadAloud] = useState(false);
  const [dictated, setDictated] = useState(false);

  const textareaRef = useRef(null);

  const speech = useSpeechRecognition();
  const voice = useSpeechSynthesis();

  /* ---------------------------- load session ---------------------------- */

  useEffect(() => {
    let cancelled = false;

    api
      .getSession(id)
      .then((data) => {
        if (cancelled) return;
        if (data.session.status === 'completed') {
          navigate(`/report/${id}`, { replace: true });
          return;
        }
        const firstUnanswered = data.session.questions.findIndex((question) => !question.answer?.submittedAt);
        setSession(data.session);
        setIndex(firstUnanswered === -1 ? data.session.questions.length - 1 : firstUnanswered);
        setProgress({
          answered: data.session.answeredCount,
          total: data.session.totalQuestions,
          runningAverages: null,
        });
      })
      .catch((err) => setError(err.message));

    return () => {
      cancelled = true;
    };
  }, [id, navigate]);

  /* ------------------------------- timer -------------------------------- */

  useEffect(() => {
    if (!session || evaluation || submitting) return undefined;
    const timer = setInterval(() => setSeconds((value) => value + 1), 1000);
    return () => clearInterval(timer);
  }, [session, evaluation, submitting, index]);

  /* ------------------------- dictation → textarea ------------------------ */

  const { setOnFinal } = speech;
  useEffect(() => {
    setOnFinal((chunk) => {
      setDictated(true);
      setAnswer((current) => (current ? `${current.trimEnd()} ${chunk}` : chunk));
    });
  }, [setOnFinal]);

  const question = session?.questions[index];

  /* --------------------------- read the question ------------------------- */

  useEffect(() => {
    if (readAloud && question && !evaluation) voice.speak(question.text);
    // Speaking is a side effect of arriving at a question — not of `voice` changing.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [question?.order, readAloud]);

  /* ------------------------------ warn on exit --------------------------- */

  useEffect(() => {
    const handler = (event) => {
      if (!session || session.status !== 'in_progress') return;
      event.preventDefault();
      event.returnValue = '';
    };
    window.addEventListener('beforeunload', handler);
    return () => window.removeEventListener('beforeunload', handler);
  }, [session]);

  const wordCount = useMemo(() => answer.trim().split(/\s+/).filter(Boolean).length, [answer]);

  const submit = useCallback(
    async ({ skipped = false } = {}) => {
      if (!question || submitting) return;

      speech.stop();
      voice.cancel();
      setSubmitting(true);
      setError('');

      try {
        const data = await api.submitAnswer(id, {
          order: question.order,
          text: skipped ? '' : answer,
          inputMode: dictated && !skipped ? 'spoken' : 'typed',
          timeTakenSec: seconds,
          skipped,
        });
        setEvaluation(data.evaluation);
        setProgress(data.progress);
      } catch (err) {
        setError(err.message);
      } finally {
        setSubmitting(false);
      }
    },
    [answer, dictated, id, question, seconds, speech, submitting, voice]
  );

  const goNext = () => {
    setEvaluation(null);
    setAnswer('');
    setSeconds(0);
    setDictated(false);
    setIndex((current) => Math.min(current + 1, session.questions.length - 1));
    requestAnimationFrame(() => {
      window.scrollTo({ top: 0, behavior: 'smooth' });
      textareaRef.current?.focus();
    });
  };

  const finish = async () => {
    setFinishing(true);
    setError('');
    try {
      await api.finishSession(id);
      navigate(`/report/${id}`, { replace: true });
    } catch (err) {
      setError(err.message);
      setFinishing(false);
    }
  };

  if (error && !session) return <div className="alert alert-error">{error}</div>;
  if (!session) return <Loading label="Opening the interview room…" />;

  if (finishing) {
    return (
      <div className="center-state">
        <span className="spinner lg" />
        <h2 style={{ fontSize: '1.2rem' }}>Building your performance report…</h2>
        <p className="hint">Aria is reviewing every answer and writing your improvement plan.</p>
      </div>
    );
  }

  const answered = progress?.answered ?? 0;
  const total = session.questions.length;
  const isLast = index === total - 1;
  const canSubmit = wordCount > 0 && !submitting;

  return (
    <>
      <div className="page-head">
        <div>
          <h1>
            {session.role.icon} {session.role.label}
          </h1>
          <p className="sub">
            {session.difficulty} level · question {index + 1} of {total}
            {session.origin === 'practice-again' ? ' · practice round' : ''}
          </p>
        </div>
        <div className="row">
          <span className={`timer${seconds > 180 ? ' over' : ''}`}>⏱ {formatClock(seconds)}</span>
          <button type="button" className="btn btn-ghost" onClick={finish} disabled={answered === 0}>
            Finish early
          </button>
        </div>
      </div>

      <div className="progress-track" style={{ marginBottom: '1.25rem' }}>
        <div className="progress-fill" style={{ width: `${(answered / total) * 100}%` }} />
      </div>

      {error ? <div className="alert alert-error" style={{ marginBottom: '1rem' }}>{error}</div> : null}

      <div className="interview-grid">
        <div className="stack" style={{ gap: '1.25rem' }}>
          <section className="question-card">
            <div className="question-meta">
              <span className="badge">Q{question.order}</span>
              <span className="badge badge-ai">{question.category}</span>
              <button
                type="button"
                className="btn btn-ghost small"
                onClick={() => (voice.speaking ? voice.cancel() : voice.speak(question.text))}
                disabled={!voice.supported}
                title={voice.supported ? 'Hear the question' : 'Your browser has no speech synthesis'}
              >
                {voice.speaking ? '⏹ Stop' : '🔊 Hear it'}
              </button>
              <label className="row small text-muted" style={{ gap: '0.35rem', marginLeft: 'auto' }}>
                <input
                  type="checkbox"
                  checked={readAloud}
                  onChange={(event) => setReadAloud(event.target.checked)}
                  style={{ width: 'auto' }}
                />
                Auto-read
              </label>
            </div>
            <p className="question-text">{question.text}</p>
          </section>

          {evaluation ? (
            <>
              <EvaluationCard evaluation={evaluation} />
              <div className="spread">
                <p className="hint">
                  {isLast ? 'That was the last question.' : `${total - answered} question${total - answered === 1 ? '' : 's'} left.`}
                </p>
                {isLast ? (
                  <button type="button" className="btn btn-primary btn-lg" onClick={finish}>
                    See my report →
                  </button>
                ) : (
                  <button type="button" className="btn btn-primary btn-lg" onClick={goNext}>
                    Next question →
                  </button>
                )}
              </div>
            </>
          ) : (
            <section className="stack">
              <div className="spread">
                <label htmlFor="answer">Your answer</label>
                <span className="hint tabular">
                  {wordCount} words {wordCount > 0 && wordCount < 40 ? '· aim for 60–150' : ''}
                </span>
              </div>

              <textarea
                id="answer"
                ref={textareaRef}
                value={answer}
                onChange={(event) => setAnswer(event.target.value)}
                placeholder="Type your answer, or hit the mic and just talk — like you would on a real call."
                disabled={submitting}
              />

              {speech.listening ? (
                <div className="transcript-live">
                  <span className="text-muted small">Listening… </span>
                  {speech.interim || 'speak now'}
                </div>
              ) : null}

              {speech.error ? <div className="alert alert-warn small">{speech.error}</div> : null}

              <div className="spread">
                <div className="row">
                  {speech.supported ? (
                    <button
                      type="button"
                      className={`btn btn-rec${speech.listening ? ' recording' : ''}`}
                      onClick={speech.toggle}
                      disabled={submitting}
                    >
                      {speech.listening ? '⏹ Stop recording' : '🎤 Answer by voice'}
                    </button>
                  ) : (
                    <span className="hint">Voice input needs Chrome or Edge.</span>
                  )}
                  <button
                    type="button"
                    className="btn btn-ghost"
                    onClick={() => setAnswer('')}
                    disabled={!answer || submitting}
                  >
                    Clear
                  </button>
                </div>

                <div className="row">
                  <button
                    type="button"
                    className="btn btn-ghost text-muted"
                    onClick={() => submit({ skipped: true })}
                    disabled={submitting}
                  >
                    Skip
                  </button>
                  <button type="button" className="btn btn-primary btn-lg" onClick={() => submit()} disabled={!canSubmit}>
                    {submitting ? <span className="spinner" /> : null}
                    {submitting ? 'Aria is evaluating…' : 'Submit answer'}
                  </button>
                </div>
              </div>
            </section>
          )}
        </div>

        <aside className="interview-side stack">
          <div className="card">
            <div className="card-title">Live scorecard</div>
            {progress?.runningAverages ? (
              <>
                <ScoreBreakdown scores={progress.runningAverages} height={7} />
                <hr className="hairline" />
                <div className="spread">
                  <span className="small text-muted">Running average</span>
                  <strong className="tabular">{progress.runningAverages.overall}/100</strong>
                </div>
              </>
            ) : (
              <p className="hint">Your scores appear here the moment you submit your first answer.</p>
            )}
          </div>

          <div className="card">
            <div className="card-title">Questions</div>
            <ol className="stack" style={{ gap: '0.45rem', margin: 0, paddingLeft: '1.1rem' }}>
              {session.questions.map((item, itemIndex) => {
                const done = itemIndex < answered;
                const current = itemIndex === index;
                return (
                  <li
                    key={item.order}
                    className="small"
                    style={{
                      color: current ? 'var(--text-primary)' : done ? 'var(--text-secondary)' : 'var(--text-muted)',
                      fontWeight: current ? 650 : 400,
                    }}
                  >
                    {done ? '✓ ' : ''}
                    {item.category}
                  </li>
                );
              })}
            </ol>
          </div>

          <div className="card">
            <div className="card-title">Tips</div>
            <ul className="feedback-list">
              <li>Lead with your conclusion, then justify it.</li>
              <li>Use one real example with a measurable result.</li>
              <li>Name the trade-off you rejected and why.</li>
              <li>Drop "I think" and "maybe" — commit.</li>
            </ul>
          </div>
        </aside>
      </div>
    </>
  );
}
