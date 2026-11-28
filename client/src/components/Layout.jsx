import { NavLink, Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext.jsx';

export function Loading({ label = 'Loading…' }) {
  return (
    <div className="center-state">
      <span className="spinner lg" />
      <p>{label}</p>
    </div>
  );
}

function NavBar() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();

  const signOut = () => {
    logout();
    navigate('/login', { replace: true });
  };

  return (
    <header className="navbar no-print">
      <div className="container">
        <Link to="/" className="brand">
          <span className="dot">🎙️</span>
          IntervuAI
        </Link>

        {user ? (
          <nav className="row" style={{ gap: '0.75rem' }}>
            <div className="nav-links">
              <NavLink to="/" end>Dashboard</NavLink>
              <NavLink to="/new">New interview</NavLink>
              <NavLink to="/history">History</NavLink>
            </div>
            <span className="avatar" title={user.email}>
              {user.name.slice(0, 2).toUpperCase()}
            </span>
            <button type="button" className="btn btn-ghost" onClick={signOut}>
              Sign out
            </button>
          </nav>
        ) : (
          <div className="nav-links">
            <NavLink to="/login">Sign in</NavLink>
            <Link to="/register" className="btn btn-primary">Get started</Link>
          </div>
        )}
      </div>
    </header>
  );
}

export function Layout({ children }) {
  return (
    <div className="app-shell">
      <NavBar />
      <main className="page">
        <div className="container">{children}</div>
      </main>
    </div>
  );
}
