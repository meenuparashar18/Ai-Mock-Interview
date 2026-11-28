import { useCallback, useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Loading } from '../components/Layout.jsx';
import { api } from '../lib/api.js';
import { formatDateTime, formatDuration, toneClass } from '../lib/scoring.js';

const STATUS_FILTERS = [
  { value: 'all', label: 'All' },
  { value: 'completed', label: 'Completed' },
  { value: 'in_progress', label: 'Unfinished' },
];

export default function History() {
  const navigate = useNavigate();

  const [data, setData] = useState(null);
  const [status, setStatus] = useState('all');
  const [page, setPage] = useState(1);
  const [error, setError] = useState('');
  const [busyId, setBusyId] = useState(null);

  const load = useCallback(() => {
    api
      .listSessions({ status, page, limit: 10 })
      .then(setData)
      .catch((err) => setError(err.message));
  }, [status, page]);

  useEffect(() => {
    load();
  }, [load]);

  const remove = async (id) => {
    if (!window.confirm('Delete this session and its report? This cannot be undone.')) return;
    setBusyId(id);
    try {
      await api.deleteSession(id);
      load();
    } catch (err) {
      setError(err.message);
    } finally {
      setBusyId(null);
    }
  };

  const practiceAgain = async (id) => {
    setBusyId(id);
    setError('');
    try {
      const result = await api.practiceAgain(id);
      navigate(`/interview/${result.session.id}`);
    } catch (err) {
      setError(err.message);
      setBusyId(null);
    }
  };

  if (error && !data) return <div className="alert alert-error">{error}</div>;
  if (!data) return <Loading label="Loading your sessions…" />;

  return (
    <>
      <div className="page-head">
        <div>
          <h1>Session history</h1>
          <p className="sub">Every mock interview you've taken, with the score you walked away with.</p>
        </div>
        <div className="option-row" style={{ flex: '0 0 auto' }}>
          {STATUS_FILTERS.map((filter) => (
            <button
              key={filter.value}
              type="button"
              className={`btn${status === filter.value ? ' btn-primary' : ' btn-ghost'}`}
              onClick={() => {
                setStatus(filter.value);
                setPage(1);
              }}
            >
              {filter.label}
            </button>
          ))}
        </div>
      </div>

      {error ? <div className="alert alert-error" style={{ marginBottom: '1rem' }}>{error}</div> : null}

      {data.sessions.length === 0 ? (
        <div className="empty">
          <p>No sessions here yet.</p>
          <Link to="/new" className="btn btn-primary" style={{ marginTop: '1rem' }}>
            Start your first interview
          </Link>
        </div>
      ) : (
        <div className="stack">
          {data.sessions.map((session) => (
            <article key={session.id} className="session-row">
              <span className="role-icon">{session.role.icon}</span>

              <div className="meta">
                <div className="title">
                  {session.role.label}
                  {session.origin === 'practice-again' ? <span className="badge" style={{ marginLeft: '0.5rem' }}>🔁 practice</span> : null}
                </div>
                <div className="sub">
                  {formatDateTime(session.createdAt)} · {session.difficulty} · {session.answeredCount}/
                  {session.totalQuestions} answered · {formatDuration(session.durationSec)}
                </div>
              </div>

              {session.status === 'completed' ? (
                <>
                  <span className={toneClass(session.overall)} title="Overall score">
                    {session.overall}/100 · {session.grade}
                  </span>
                  <div className="row">
                    <Link to={`/report/${session.id}`} className="btn btn-ghost">Report</Link>
                    <button
                      type="button"
                      className="btn"
                      onClick={() => practiceAgain(session.id)}
                      disabled={busyId === session.id}
                    >
                      {busyId === session.id ? <span className="spinner" /> : '🔁'} Practice again
                    </button>
                  </div>
                </>
              ) : (
                <>
                  <span className="badge badge-warn">Unfinished</span>
                  <Link to={`/interview/${session.id}`} className="btn btn-primary">Resume</Link>
                </>
              )}

              <button
                type="button"
                className="btn btn-ghost btn-danger"
                onClick={() => remove(session.id)}
                disabled={busyId === session.id}
                aria-label="Delete session"
                title="Delete session"
              >
                ✕
              </button>
            </article>
          ))}

          {data.pagination.pages > 1 ? (
            <div className="row" style={{ justifyContent: 'center', marginTop: '0.5rem' }}>
              <button
                type="button"
                className="btn btn-ghost"
                onClick={() => setPage((value) => Math.max(1, value - 1))}
                disabled={page === 1}
              >
                ← Previous
              </button>
              <span className="small text-muted">
                Page {data.pagination.page} of {data.pagination.pages}
              </span>
              <button
                type="button"
                className="btn btn-ghost"
                onClick={() => setPage((value) => Math.min(data.pagination.pages, value + 1))}
                disabled={page >= data.pagination.pages}
              >
                Next →
              </button>
            </div>
          ) : null}
        </div>
      )}
    </>
  );
}
