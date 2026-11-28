import { useEffect, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { Loading } from '../components/Layout.jsx';
import { api } from '../lib/api.js';

export default function NewInterview() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();

  const [catalogue, setCatalogue] = useState(null);
  const [roleSlug, setRoleSlug] = useState(searchParams.get('role') || '');
  const [difficulty, setDifficulty] = useState('mid');
  const [questionCount, setQuestionCount] = useState(6);
  const [focusAreas, setFocusAreas] = useState([]);
  const [error, setError] = useState('');
  const [starting, setStarting] = useState(false);

  useEffect(() => {
    api
      .roles()
      .then((data) => {
        setCatalogue(data);
        setRoleSlug((current) => current || data.roles[0].slug);
      })
      .catch((err) => setError(err.message));
  }, []);

  if (error && !catalogue) return <div className="alert alert-error">{error}</div>;
  if (!catalogue) return <Loading label="Loading roles…" />;

  const role = catalogue.roles.find((item) => item.slug === roleSlug);

  const toggleFocus = (area) =>
    setFocusAreas((current) =>
      current.includes(area)
        ? current.filter((item) => item !== area)
        : current.length >= 3
          ? current
          : [...current, area]
    );

  const start = async () => {
    setStarting(true);
    setError('');
    try {
      const data = await api.createSession({ roleSlug, difficulty, questionCount, focusAreas });
      navigate(`/interview/${data.session.id}`, { replace: true });
    } catch (err) {
      setError(err.message);
      setStarting(false);
    }
  };

  if (starting) {
    return (
      <div className="center-state">
        <span className="spinner lg" />
        <h2 style={{ fontSize: '1.2rem' }}>Aria is preparing your interview…</h2>
        <p className="hint">
          Writing {questionCount} {role.label} questions calibrated to the {difficulty} level.
        </p>
      </div>
    );
  }

  return (
    <>
      <div className="page-head">
        <div>
          <h1>Start a mock interview</h1>
          <p className="sub">Pick the role you're targeting. Aria writes the questions, then grades every answer.</p>
        </div>
        {catalogue.ai.configured ? (
          <span className="badge badge-ai">✨ Gemini · {catalogue.ai.model}</span>
        ) : (
          <span className="badge badge-warn">Offline scoring mode</span>
        )}
      </div>

      {error ? <div className="alert alert-error" style={{ marginBottom: '1rem' }}>{error}</div> : null}

      {!catalogue.ai.configured ? (
        <div className="alert alert-warn" style={{ marginBottom: '1.25rem' }}>
          No <code>GEMINI_API_KEY</code> on the server, so questions and scores come from the built-in offline
          engine. Add a key in <code>server/.env</code> and restart to get real AI evaluation.
        </div>
      ) : null}

      <section className="stack" style={{ gap: '1.5rem' }}>
        <div>
          <div className="card-title">1 · Choose a role</div>
          <div className="grid grid-3">
            {catalogue.roles.map((item) => (
              <button
                key={item.slug}
                type="button"
                className={`role-card${item.slug === roleSlug ? ' selected' : ''}`}
                onClick={() => {
                  setRoleSlug(item.slug);
                  setFocusAreas([]);
                }}
                aria-pressed={item.slug === roleSlug}
              >
                <span className="icon">{item.icon}</span>
                <span className="name">{item.label}</span>
                <span className="blurb">{item.blurb}</span>
              </button>
            ))}
          </div>
        </div>

        <div>
          <div className="card-title">2 · Experience level</div>
          <div className="option-row">
            {catalogue.difficulties.map((item) => (
              <button
                key={item.slug}
                type="button"
                className={`option${item.slug === difficulty ? ' selected' : ''}`}
                onClick={() => setDifficulty(item.slug)}
                aria-pressed={item.slug === difficulty}
              >
                <div className="opt-name">{item.label}</div>
                <div className="opt-hint">{item.hint}</div>
              </button>
            ))}
          </div>
        </div>

        <div>
          <div className="card-title">3 · Length</div>
          <div className="option-row">
            {[4, 6, 8, 10].map((count) => (
              <button
                key={count}
                type="button"
                className={`option${count === questionCount ? ' selected' : ''}`}
                style={{ flex: '1 1 110px' }}
                onClick={() => setQuestionCount(count)}
                aria-pressed={count === questionCount}
              >
                <div className="opt-name">{count} questions</div>
                <div className="opt-hint">≈ {Math.round(count * 2.5)} min</div>
              </button>
            ))}
          </div>
        </div>

        <div>
          <div className="card-title">4 · Focus areas <span className="text-muted">(optional, up to 3)</span></div>
          <div className="row" style={{ gap: '0.45rem' }}>
            {role.focusAreas.map((area) => (
              <button
                key={area}
                type="button"
                className="chip"
                onClick={() => toggleFocus(area)}
                style={
                  focusAreas.includes(area)
                    ? { borderColor: 'var(--series-1)', color: '#fff', background: 'rgba(57,135,229,0.16)' }
                    : undefined
                }
                aria-pressed={focusAreas.includes(area)}
              >
                {focusAreas.includes(area) ? '✓ ' : ''}
                {area}
              </button>
            ))}
          </div>
        </div>

        <div className="spread card">
          <div>
            <strong>
              {role.icon} {role.label} · {catalogue.difficulties.find((d) => d.slug === difficulty).label}
            </strong>
            <p className="hint">
              {questionCount} questions · answer by typing or by voice · graded the moment you submit.
            </p>
          </div>
          <button type="button" className="btn btn-primary btn-lg" onClick={start}>
            Start interview →
          </button>
        </div>
      </section>
    </>
  );
}
