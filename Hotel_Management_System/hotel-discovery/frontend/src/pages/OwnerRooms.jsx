import { useState, useEffect, useCallback } from 'react';
import { useParams, Link } from 'react-router-dom';
import { api, getToken, FALLBACK_IMG, assetUrl, API } from '../api.js';
import Loading from '../components/Loading.jsx';

const ROOM_TYPES = ['General', '1 AC', '2 AC', '3 AC'];
const blankRoom = { room_type: 'General', price: '', max_guests: 2, total_rooms: 1, available_rooms: 1 };

export default function OwnerRooms() {
  const { id: hotelId } = useParams();
  const [hotel, setHotel] = useState(null);
  const [rooms, setRooms] = useState(null);
  const [error, setError] = useState(null);
  const [form, setForm] = useState(blankRoom);
  const [editingId, setEditingId] = useState(null);
  const [saving, setSaving] = useState(false);
  const [uploadRoomId, setUploadRoomId] = useState(null);
  const [photoUrl, setPhotoUrl] = useState({});

  const load = useCallback(() => {
    Promise.all([api.get(`/hotels/${hotelId}`), api.get(`/hotels/${hotelId}/rooms`)])
      .then(([h, r]) => { setHotel(h.hotel); setRooms(r.rooms); })
      .catch((e) => { setError(e.message); setRooms([]); });
  }, [hotelId]);

  useEffect(load, [load]);

  if (rooms === null) return <div className="page"><Loading text="Loading rooms…" /></div>;

  const submitRoom = async (e) => {
    e.preventDefault();
    setSaving(true); setError(null);
    try {
      const payload = {
        ...form,
        price: parseFloat(form.price),
        max_guests: parseInt(form.max_guests, 10),
        total_rooms: parseInt(form.total_rooms, 10),
        available_rooms: parseInt(form.available_rooms, 10),
      };
      if (editingId) await api.put(`/rooms/${editingId}`, payload);
      else await api.post(`/hotels/${hotelId}/rooms`, payload);
      setForm(blankRoom); setEditingId(null);
      load();
    } catch (e2) { setError(e2.message); }
    finally { setSaving(false); }
  };

  const editRoom = (r) => {
    setEditingId(r.id);
    setForm({
      room_type: r.room_type, price: String(r.price), max_guests: r.max_guests,
      total_rooms: r.total_rooms, available_rooms: r.available_rooms,
    });
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const removeRoom = async (r) => {
    if (!confirm(`Delete ${r.room_type} room type? Photos & related bookings will be removed.`)) return;
    try { await api.del(`/rooms/${r.id}`); load(); }
    catch (e) { setError(e.message); }
  };

  const uploadPhoto = async (roomId, file) => {
    if (!file) return;
    const fd = new FormData();
    fd.append('photo', file);
    fd.append('caption', `${file.name}`);
    try {
      // manual fetch with auth header (no JSON content-type for multipart)
      const res = await fetch(`${API}/rooms/${roomId}/photos`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${getToken()}` },
        body: fd,
      });
      const d = await res.json();
      if (!res.ok) throw new Error(d.error || 'Upload failed');
      load();
    } catch (e) { setError(e.message); }
  };

  const addUrlPhoto = async (roomId) => {
    const url = (photoUrl[roomId] || '').trim();
    if (!url) return;
    try {
      await api.post(`/rooms/${roomId}/photos/url`, { photo_url: url });
      setPhotoUrl({ ...photoUrl, [roomId]: '' });
      load();
    } catch (e) { setError(e.message); }
  };

  const removePhoto = async (roomId, photoId) => {
    try { await api.del(`/rooms/${roomId}/photos/${photoId}`); load(); }
    catch (e) { setError(e.message); }
  };

  const set = (k) => (e) => setForm({ ...form, [k]: e.target.value });

  return (
    <div className="page">
      <Link to="/owner" className="btn btn-ghost btn-sm">← My Hotels</Link>
      <h1>{hotel?.hotel_name} — Rooms & Photos 🛏️</h1>
      {error && <div className="alert alert-error">❌ {error}</div>}

      <section className="panel">
        <h2>{editingId ? '✏️ Edit room type' : '+ Add room type'}</h2>
        <form onSubmit={submitRoom} className="form">
          <div className="form-grid">
            <label className="field"><span>Room type</span>
              <select value={form.room_type} onChange={set('room_type')}>
                {ROOM_TYPES.map((t) => <option key={t}>{t}</option>)}
              </select></label>
            <label className="field"><span>Price / night ₹</span>
              <input type="number" min="0" step="1" required value={form.price} onChange={set('price')} placeholder="999" /></label>
            <label className="field"><span>Max guests</span>
              <input type="number" min="1" required value={form.max_guests} onChange={set('max_guests')} /></label>
            <label className="field"><span>Total rooms</span>
              <input type="number" min="1" required value={form.total_rooms} onChange={set('total_rooms')} /></label>
            <label className="field"><span>Available now</span>
              <input type="number" min="0" max={form.total_rooms} required value={form.available_rooms} onChange={set('available_rooms')} /></label>
          </div>
          <div className="btn-row">
            <button className="btn btn-primary" disabled={saving}>{saving ? 'Saving…' : editingId ? 'Update room' : 'Add room'}</button>
            {editingId && (
              <button type="button" className="btn btn-ghost"
                onClick={() => { setEditingId(null); setForm(blankRoom); }}>Cancel edit</button>
            )}
          </div>
        </form>
      </section>

      <section className="room-manage-list">
        {rooms.map((r) => (
          <article key={r.id} className="panel room-manage">
            <div className="room-manage-head">
              <div>
                <h3>{r.room_type} · <span className="price">₹{Number(r.price)}<small>/night</small></span></h3>
                <p className="muted">👥 max {r.max_guests} · 🛏️ {r.available_rooms}/{r.total_rooms} available</p>
              </div>
              <div className="btn-row">
                <button className="btn btn-outline btn-sm" onClick={() => editRoom(r)}>✏️ Edit</button>
                <button className="btn btn-danger btn-sm" onClick={() => removeRoom(r)}>🗑️</button>
              </div>
            </div>

            <div className="photo-manage-grid">
              {(r.photos || []).map((p) => (
                <div key={p.id} className="photo-manage-item">
                  <img src={assetUrl(p.photo_url)} alt="" loading="lazy"
                    onError={(e) => { e.currentTarget.src = FALLBACK_IMG; }} />
                  <button className="photo-del" title="Delete photo"
                    onClick={() => removePhoto(r.id, p.id)}>✕</button>
                </div>
              ))}
            </div>

            <div className="photo-add-row">
              <label className="btn btn-outline btn-sm file-btn">
                📷 Upload photo
                <input type="file" accept="image/*" hidden
                  onChange={(e) => { uploadPhoto(r.id, e.target.files?.[0]); e.target.value = ''; }} />
              </label>
              <input type="url" className="photo-url-input" placeholder="…or paste image URL"
                value={photoUrl[r.id] || ''} onChange={(e) => setPhotoUrl({ ...photoUrl, [r.id]: e.target.value })} />
              <button className="btn btn-outline btn-sm" onClick={() => addUrlPhoto(r.id)}>+ Add URL</button>
            </div>
          </article>
        ))}
        {rooms.length === 0 && <p className="muted">No rooms yet — add your first room type above.</p>}
      </section>
    </div>
  );
}
