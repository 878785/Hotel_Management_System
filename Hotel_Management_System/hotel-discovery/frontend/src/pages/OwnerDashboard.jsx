import { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { api, FALLBACK_IMG, assetUrl } from '../api.js';
import Loading from '../components/Loading.jsx';

export default function OwnerDashboard() {
  const [hotels, setHotels] = useState(null);
  const [error, setError] = useState(null);

  const load = () => {
    api.get('/hotels/mine')
      .then((d) => setHotels(d.hotels))
      .catch((e) => { setError(e.message); setHotels([]); });
  };
  useEffect(load, []);

  const remove = async (h) => {
    if (!confirm(`Delete "${h.hotel_name}" and all its rooms/photos/bookings?`)) return;
    try {
      await api.del(`/hotels/${h.id}`);
      load();
    } catch (e) { alert(e.message); }
  };

  if (hotels === null) return <div className="page"><Loading text="Loading your hotels…" /></div>;

  return (
    <div className="page">
      <div className="section-head">
        <h1>My Hotels 🏨</h1>
        <Link to="/owner/hotel/new" className="btn btn-primary">+ Register Hotel</Link>
      </div>
      {error && <div className="alert alert-error">❌ {error}</div>}
      {hotels.length === 0 && (
        <div className="empty">
          <p>You haven't listed any hotel yet.</p>
          <Link to="/owner/hotel/new" className="btn btn-primary">Register your first hotel →</Link>
        </div>
      )}
      <div className="hotel-grid">
        {hotels.map((h) => (
          <article key={h.id} className="hotel-card">
            <div className="hotel-photo">
              <img src={assetUrl(h.photos?.[0]?.photo_url) || FALLBACK_IMG} alt={h.hotel_name}
                onError={(e) => { e.currentTarget.src = FALLBACK_IMG; }} />
            </div>
            <div className="hotel-body">
              <div className="hotel-top">
                <h3>{h.hotel_name}</h3>
                <span className="chip">{(h.rooms || []).length} room types</span>
              </div>
              <p className="muted addr">📍 {h.address}, {h.city}</p>
              <p className="muted">📞 {h.contact_phone}</p>
              <div className="card-actions">
                <Link className="btn btn-outline btn-sm" to={`/owner/hotel/${h.id}/rooms`}>🛏️ Rooms & Photos</Link>
                <Link className="btn btn-outline btn-sm" to={`/owner/hotel/${h.id}/edit`}>✏️ Edit</Link>
                <button className="btn btn-danger btn-sm" onClick={() => remove(h)}>🗑️</button>
              </div>
            </div>
          </article>
        ))}
      </div>
    </div>
  );
}
