import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Loading } from '../components/Layout.jsx';
import { ScoreBreakdown } from '../components/Meters.jsx';
import { StatTile } from '../components/StatTile.jsx';
import { TrendChart } from '../components/TrendChart.jsx';
import { useAuth } from '../context/AuthContext.jsx';
import { api } from '../lib/api.js';
import { formatDateTime, toneClass } from '../lib/scoring.js';

function FirstRun({ name }) {
  return (
    <section className="card pad-lg stack" style={{ gap: '1.25rem' }}>
      <div>
        <h2 style={{ fontSize: '1.4rem' }}>Welcome, {name.split(' ')[0]} 👋</h2>
        <p className="text-secondary" style={{ marginTop: '0.5rem', maxWidth: '60ch' }}>
          Pick a role and IntervuAI runs a real interview: questions written for that job, answers you can type or
          speak, and a grade on every single answer — communication, technical depth and confidence — plus a
          personalised plan for what to fix before the real thing.
        </p>
      </div>

      <div className="grid grid-3">
        {[
          { icon: '🎯', title: 'Role-specific questions', body: 'Generated for the job and level you pick, never a generic list.' },
          { icon: '⚡', title: 'Graded as you go', body: 'Submit an answer and see your score and feedback within seconds.' },
          { icon: '📈', title: 'Track the curve', body: 'Every session is saved so you can see the improvement, round after round.' },
        ].map((item) => (
          <div key={item.title} className="stack" style={{ gap: '0.3rem' }}>
            <span style={{ fontSize: '1.4rem' }}>{item.icon}</span>
            <strong>{item.title}</strong>
            <span className="hint">{item.body}</span>
          </div>
        ))}
      </div>

      <Link to="/new" className="btn btn-primary btn-lg" style={{ justifySelf: 'start' }}>
        Start your first interview →
      </Link>
    </section>
  );
}

export default function Dashboard() {
  const { user } = useAuth();
  const [stats, setStats] = useState(null);
  const [recent, setRecent] = useState([]);
  const [error, setError] = useState('');

  useEffect(() => {
    Promise.all([api.stats(), api.listSessions({ limit: 5 })])
      .then(([statsData, listData]) => {
        setStats(statsData);
        setRecent(listData.sessions);
      })
      .catch((err) => setError(err.message));
  }, []);

  if (error && !stats) return <div className="alert alert-error">{error}</div>;
  if (!stats) return <Loading label="Loading your progress…" />;

  const unfinished = recent.find((session) => session.status === 'in_progress');

  return (
    <>
      <div className="page-head">
        <div>
          <h1>Your progress</h1>
          <p className="sub">
            {stats.totalSessions
              ? `${stats.totalSessions} completed interview${stats.totalSessions === 1 ? '' : 's'} · ${stats.practiceMinutes} min of practice`
              : 'No completed interviews yet.'}
          </p>
        </div>
        <Link to="/new" className="btn btn-primary btn-lg">New interview</Link>
      </div>

      {unfinished ? (
        <div className="alert alert-info spread" style={{ marginBottom: '1.25rem' }}>
          <span>
            You have an unfinished {unfinished.role.label} interview from {formatDateTime(unfinished.createdAt)}.
          </span>
          <Link to={`/interview/${unfinished.id}`} className="btn btn-primary">Resume it</Link>
        </div>
      ) : null}

      {stats.totalSessions === 0 ? (
        <FirstRun name={user.name} />
      ) : (
        <div className="stack" style={{ gap: '1.25rem' }}>
          <div className="grid grid-4">
            <StatTile label="Best score" value={stats.bestScore} unit="/100" foot="Your personal best" />
            <StatTile
              label="Average"
              value={Math.round(
                (stats.averages.communication + stats.averages.technicalDepth + stats.averages.confidence) / 3
              )}
              unit="/100"
              foot="Across all dimensions"
            />
            <StatTile label="Interviews" value={stats.totalSessions} foot="Completed sessions" />
            <StatTile label="Practice time" value={stats.practiceMinutes} unit="min" foot="Time spent answering" />
          </div>

          <div className="grid grid-split">
            <section className="card">
              <div className="card-title">Overall score by session</div>
              <TrendChart points={stats.trend} />
            </section>

            <section className="card">
              <div className="card-title">Average by dimension</div>
              <ScoreBreakdown scores={stats.averages} showHelp />
            </section>
          </div>

          <div className="grid grid-2">
            <section className="card">
              <div className="card-title">Roles you've practised</div>
              <table className="table">
                <thead>
                  <tr>
                    <th>Role</th>
                    <th>Attempts</th>
                    <th>Average</th>
                    <th>Best</th>
                  </tr>
                </thead>
                <tbody>
                  {stats.byRole.map((row) => (
                    <tr key={row.role.slug}>
                      <td>{row.role.icon} {row.role.label}</td>
                      <td className="tabular">{row.attempts}</td>
                      <td className="tabular">{row.average}</td>
                      <td className="tabular">{row.best}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </section>

            <section className="card">
              <div className="card-title">What keeps costing you marks</div>
              {stats.recurringWeakAreas.length ? (
                <div className="stack" style={{ gap: '0.5rem' }}>
                  {stats.recurringWeakAreas.map((item) => (
                    <div key={item.area} className="spread">
                      <span className="kw kw-miss">{item.area}</span>
                      <span className="small text-muted">
                        {item.count} session{item.count === 1 ? '' : 's'}
                      </span>
                    </div>
                  ))}
                </div>
              ) : (
                <p className="hint">No repeated weak areas yet — finish a couple more rounds.</p>
              )}
            </section>
          </div>

          <section className="stack">
            <div className="spread">
              <div className="card-title" style={{ margin: 0 }}>Recent sessions</div>
              <Link to="/history" className="small">View all →</Link>
            </div>
            {recent.map((session) => (
              <article key={session.id} className="session-row">
                <span className="role-icon">{session.role.icon}</span>
                <div className="meta">
                  <div className="title">{session.role.label}</div>
                  <div className="sub">
                    {formatDateTime(session.createdAt)} · {session.answeredCount}/{session.totalQuestions} answered
                  </div>
                </div>
                {session.status === 'completed' ? (
                  <>
                    <span className={toneClass(session.overall)}>{session.overall}/100</span>
                    <Link to={`/report/${session.id}`} className="btn btn-ghost">Report</Link>
                  </>
                ) : (
                  <Link to={`/interview/${session.id}`} className="btn btn-primary">Resume</Link>
                )}
              </article>
            ))}
          </section>
        </div>
      )}
    </>
  );
}
