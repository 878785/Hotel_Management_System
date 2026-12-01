import { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../api.js';
import Loading from '../components/Loading.jsx';

const STATUS_CLS = { Pending: 'st-pending', Confirmed: 'st-confirmed', Cancelled: 'st-cancelled' };

export default function MyBookings() {
  const [bookings, setBookings] = useState(null);
  const [error, setError] = useState(null);

  useEffect(() => {
    api.get('/bookings/my')
      .then((d) => setBookings(d.bookings))
      .catch((e) => { setError(e.message); setBookings([]); });
  }, []);

  if (bookings === null) return <div className="page"><Loading text="Loading bookings…" /></div>;

  return (
    <div className="page">
      <h1>My Bookings 🧾</h1>
      {error && <div className="alert alert-error">❌ {error}</div>}
      {bookings.length === 0 && (
        <div className="empty">
          <p>No bookings yet.</p>
          <Link to="/" className="btn btn-primary">Find a room →</Link>
        </div>
      )}
      <div className="booking-list">
        {bookings.map((b) => {
          const mapsQ = b.latitude && b.longitude
            ? `https://www.google.com/maps/search/?api=1&query=${b.latitude},${b.longitude}`
            : `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(b.hotel_name + ', ' + b.city)}`;
          return (
            <article key={b.id} className="booking-card">
              <div className="booking-top">
                <div>
                  <h3>{b.hotel_name}</h3>
                  <p className="muted">📍 {b.address}, {b.city}</p>
                </div>
                <span className={`status ${STATUS_CLS[b.status]}`}>{b.status}</span>
              </div>
              <div className="booking-facts">
                <span>🛏️ {b.room_type}</span>
                <span>👥 {b.guest_count} guest{b.guest_count > 1 ? 's' : ''}</span>
                <span>📅 {fmt(b.check_in_date)} → {fmt(b.check_out_date)}</span>
                <span className="price">₹{Number(b.total_amount)}</span>
              </div>
              <div className="booking-foot">
                <span className="muted">Booking #{b.id} · {new Date(b.created_at).toLocaleString()}</span>
                <a className="link" href={mapsQ} target="_blank" rel="noreferrer">🗺️ Map</a>
              </div>
            </article>
          );
        })}
      </div>
    </div>
  );
}

function fmt(d) {
  if (!d) return '';
  return new Date(d).toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' });
}
