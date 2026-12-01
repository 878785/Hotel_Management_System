import { useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { useAuth } from '../context/AuthContext.jsx';

export default function Login() {
  const { login, loading } = useAuth();
  const nav = useNavigate();
  const [params] = useSearchParams();
  const [form, setForm] = useState({ identifier: '', password: '' });
  const [err, setErr] = useState(null);

  const submit = async (e) => {
    e.preventDefault();
    setErr(null);
    try {
      await login(form.identifier, form.password);
      nav(params.get('next') || '/');
    } catch (e2) { setErr(e2.message); }
  };

  return (
    <div className="page narrow">
      <div className="auth-card">
        <h1>Welcome back 👋</h1>
        <p className="muted">Log in with email or phone number</p>
        {err && <div className="alert alert-error">❌ {err}</div>}
        <form onSubmit={submit} className="form">
          <label className="field">
            <span>Email or Phone</span>
            <input required autoComplete="username" placeholder="you@example.com or 9876543210"
              value={form.identifier} onChange={(e) => setForm({ ...form, identifier: e.target.value })} />
          </label>
          <label className="field">
            <span>Password</span>
            <input required type="password" autoComplete="current-password" placeholder="••••••••"
              value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} />
          </label>
          <button className="btn btn-primary btn-block" disabled={loading}>
            {loading ? 'Logging in…' : 'Login'}
          </button>
        </form>
        <p className="center muted">New here? <Link to="/register">Create an account</Link></p>
        <div className="demo-box">
          <strong>Demo accounts</strong>
          <p>Customer: <code>9876543210</code> / <code>password123</code></p>
          <p>Owner: <code>9811122233</code> / <code>password123</code></p>
        </div>
      </div>
    </div>
  );
}
