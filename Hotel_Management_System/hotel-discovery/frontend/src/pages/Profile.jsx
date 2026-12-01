import { useState } from 'react';
import { useAuth } from '../context/AuthContext.jsx';
import { api } from '../api.js';

export default function Profile() {
  const { user, updateUser, logout } = useAuth();
  const [form, setForm] = useState({ name: user?.name || '', phone: user?.phone || '' });
  const [msg, setMsg] = useState(null);
  const [err, setErr] = useState(null);
  const [saving, setSaving] = useState(false);

  const submit = async (e) => {
    e.preventDefault();
    setErr(null); setMsg(null); setSaving(true);
    try {
      const d = await api.put('/auth/profile', form);
      updateUser(d.user);
      setMsg('✔ Profile updated');
    } catch (e2) { setErr(e2.message); }
    finally { setSaving(false); }
  };

  return (
    <div className="page narrow">
      <div className="auth-card">
        <h1>My Profile 👤</h1>
        {msg && <div className="alert alert-ok">{msg}</div>}
        {err && <div className="alert alert-error">❌ {err}</div>}
        <form onSubmit={submit} className="form">
          <label className="field"><span>Name</span>
            <input required value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} /></label>
          <label className="field"><span>Phone number</span>
            <input required value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} /></label>
          <label className="field"><span>Email</span>
            <input value={user?.email || '—'} disabled /></label>
          <label className="field"><span>Role</span>
            <input value={user?.role === 'owner' ? 'Hotel Owner' : 'Customer'} disabled /></label>
          <button className="btn btn-primary btn-block" disabled={saving}>
            {saving ? 'Saving…' : 'Save changes'}
          </button>
          <button type="button" className="btn btn-ghost btn-block" onClick={logout}>Logout</button>
        </form>
      </div>
    </div>
  );
}
