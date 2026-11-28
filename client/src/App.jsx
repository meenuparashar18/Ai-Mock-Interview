import { Navigate, Route, Routes } from 'react-router-dom';
import { Layout } from './components/Layout.jsx';
import { ProtectedRoute } from './components/ProtectedRoute.jsx';
import Dashboard from './pages/Dashboard.jsx';
import History from './pages/History.jsx';
import Interview from './pages/Interview.jsx';
import Login from './pages/Login.jsx';
import NewInterview from './pages/NewInterview.jsx';
import Register from './pages/Register.jsx';
import Report from './pages/Report.jsx';

const protectedPage = (element) => (
  <ProtectedRoute>
    <Layout>{element}</Layout>
  </ProtectedRoute>
);

export default function App() {
  return (
    <Routes>
      <Route path="/login" element={<Login />} />
      <Route path="/register" element={<Register />} />

      <Route path="/" element={protectedPage(<Dashboard />)} />
      <Route path="/new" element={protectedPage(<NewInterview />)} />
      <Route path="/interview/:id" element={protectedPage(<Interview />)} />
      <Route path="/report/:id" element={protectedPage(<Report />)} />
      <Route path="/history" element={protectedPage(<History />)} />

      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}
