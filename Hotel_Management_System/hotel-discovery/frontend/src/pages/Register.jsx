import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext.jsx';

export default function Register() {
  const { register, loading } = useAuth();
  const nav = useNavigate();
  const [form, setForm] = useState({
    name: '', phone: '', email: '', password: '', role: 'customer',
  });
  const [err, setErr] = useState(null);

  const submit = async (e) => {
    e.preventDefault();
    setErr(null);
    try {
      await register(form);
      nav(form.role === 'owner' ? '/owner' : '/');
    } catch (e2) { setErr(e2.message); }
  };

  const set = (k) => (e) => setForm({ ...form, [k]: e.target.value });

  return (
    <div className="page narrow">
      <div className="auth-card">
        <h1>Create account ✨</h1>
        <p className="muted">Traveler looking for rooms, or owner listing a hotel?</p>
        {err && <div className="alert alert-error">❌ {err}</div>}
        <div className="role-toggle" role="tablist">
          <button type="button"
            className={`role-btn ${form.role === 'customer' ? 'active' : ''}`}
            onClick={() => setForm({ ...form, role: 'customer' })}>
            🧳 I need a room
          </button>
          <button type="button"
            className={`role-btn ${form.role === 'owner' ? 'active' : ''}`}
            onClick={() => setForm({ ...form, role: 'owner' })}>
            🏨 I own a hotel
          </button>
        </div>
        <form onSubmit={submit} className="form">
          <label className="field"><span>Full name</span>
            <input required value={form.name} onChange={set('name')} placeholder="Your name" /></label>
          <label className="field"><span>Phone number</span>
            <input required value={form.phone} onChange={set('phone')} placeholder="10-digit mobile"
              inputMode="tel" /></label>
          <label className="field"><span>Email (optional)</span>
            <input type="email" value={form.email} onChange={set('email')} placeholder="you@example.com" /></label>
          <label className="field"><span>Password (min 6 chars)</span>
            <input required type="password" minLength={6} value={form.password} onChange={set('password')}
              placeholder="••••••••" autoComplete="new-password" /></label>
          <button className="btn btn-primary btn-block" disabled={loading}>
            {loading ? 'Creating…' : form.role === 'owner' ? 'Register as Owner →' : 'Sign Up →'}
          </button>
        </form>
        <p className="center muted">Already registered? <Link to="/login">Login</Link></p>
      </div>
    </div>
  );
}
