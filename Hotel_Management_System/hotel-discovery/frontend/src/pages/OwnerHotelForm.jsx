import { useState, useEffect } from 'react';
import { useParams, useNavigate, Link } from 'react-router-dom';
import { api } from '../api.js';

const blank = {
  hotel_name: '', address: '', city: '', latitude: '', longitude: '',
  contact_phone: '', description: '',
};

export default function OwnerHotelForm() {
  const { id } = useParams(); // present when editing
  const nav = useNavigate();
  const [form, setForm] = useState(blank);
  const [err, setErr] = useState(null);
  const [saving, setSaving] = useState(false);
  const [locating, setLocating] = useState(false);

  useEffect(() => {
    if (id) {
      api.get(`/hotels/${id}`).then((d) => {
        const h = d.hotel;
        setForm({
          hotel_name: h.hotel_name || '', address: h.address || '', city: h.city || '',
          latitude: h.latitude ?? '', longitude: h.longitude ?? '',
          contact_phone: h.contact_phone || '', description: h.description || '',
        });
      }).catch((e) => setErr(e.message));
    }
  }, [id]);

  const set = (k) => (e) => setForm({ ...form, [k]: e.target.value });

  const useMyLocation = () => {
    if (!navigator.geolocation) { setErr('Geolocation not supported by this browser'); return; }
    setLocating(true);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setForm((f) => ({
          ...f,
          latitude: pos.coords.latitude.toFixed(6),
          longitude: pos.coords.longitude.toFixed(6),
        }));
        setLocating(false);
      },
      () => { setErr('Could not get your location — enter lat/lng manually'); setLocating(false); },
      { timeout: 8000 }
    );
  };

  const geocode = async () => {
    // simple helper: use Nominatim to fill lat/lng from address+city
    if (!form.address || !form.city) { setErr('Fill address and city first'); return; }
    setLocating(true); setErr(null);
    try {
      const q = encodeURIComponent(`${form.address}, ${form.city}`);
      const r = await fetch(`https://nominatim.openstreetmap.org/search?format=json&limit=1&q=${q}`);
      const arr = await r.json();
      if (arr.length) {
        setForm((f) => ({ ...f, latitude: arr[0].lat, longitude: arr[0].lon }));
      } else setErr('Location not found — enter lat/lng manually');
    } catch { setErr('Geocoding failed — enter lat/lng manually'); }
    finally { setLocating(false); }
  };

  const submit = async (e) => {
    e.preventDefault();
    setErr(null); setSaving(true);
    try {
      const payload = { ...form };
      if (id) await api.put(`/hotels/${id}`, payload);
      else await api.post('/hotels', payload);
      nav('/owner');
    } catch (e2) { setErr(e2.message); }
    finally { setSaving(false); }
  };

  return (
    <div className="page narrow">
      <Link to="/owner" className="btn btn-ghost btn-sm">← Back</Link>
      <div className="auth-card">
        <h1>{id ? 'Edit Hotel' : 'Register your Hotel 🏨'}</h1>
        <p className="muted">Direct bookings from travelers — zero commission agents.</p>
        {err && <div className="alert alert-error">❌ {err}</div>}
        <form onSubmit={submit} className="form">
          <label className="field"><span>Hotel name *</span>
            <input required value={form.hotel_name} onChange={set('hotel_name')} placeholder="e.g. Royal Stay Inn" /></label>
          <label className="field"><span>Address / Area *</span>
            <input required value={form.address} onChange={set('address')} placeholder="Sector, street, landmark" /></label>
          <label className="field"><span>City *</span>
            <input required value={form.city} onChange={set('city')} placeholder="e.g. Faridabad" /></label>
          <div className="form-row">
            <label className="field"><span>Latitude</span>
              <input value={form.latitude} onChange={set('latitude')} placeholder="28.4089" inputMode="decimal" /></label>
            <label className="field"><span>Longitude</span>
              <input value={form.longitude} onChange={set('longitude')} placeholder="77.3178" inputMode="decimal" /></label>
          </div>
          <div className="btn-row">
            <button type="button" className="btn btn-outline btn-sm" onClick={useMyLocation} disabled={locating}>
              {locating ? '…' : '🛰️ Use my location'}
            </button>
            <button type="button" className="btn btn-outline btn-sm" onClick={geocode} disabled={locating}>
              {locating ? '…' : '🔎 Find on map'}
            </button>
          </div>
          <label className="field"><span>Contact phone *</span>
            <input required value={form.contact_phone} onChange={set('contact_phone')} placeholder="Mobile number travelers can call" /></label>
          <label className="field"><span>Description</span>
            <textarea rows={3} value={form.description} onChange={set('description')}
              placeholder="What makes your hotel special?" /></label>
          <button className="btn btn-primary btn-block" disabled={saving}>
            {saving ? 'Saving…' : id ? 'Save changes' : 'Register hotel →'}
          </button>
        </form>
      </div>
    </div>
  );
}
