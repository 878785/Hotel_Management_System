import { useState, useEffect, useCallback } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../api.js';
import Loading from '../components/Loading.jsx';

const STATUS_CLS = { Pending: 'st-pending', Confirmed: 'st-confirmed', Cancelled: 'st-cancelled' };
const STATUSES = ['Pending', 'Confirmed', 'Cancelled'];

export default function OwnerBookings() {
  const [bookings, setBookings] = useState(null);
  const [error, setError] = useState(null);
  const [filter, setFilter] = useState('All');

  const load = useCallback(() => {
    api.get('/bookings/owner')
      .then((d) => setBookings(d.bookings))
      .catch((e) => { setError(e.message); setBookings([]); });
  }, []);
  useEffect(load, [load]);

  const setStatus = async (b, status) => {
    try {
      await api.patch(`/bookings/${b.id}/status`, { status });
      load();
    } catch (e) { setError(e.message); }
  };

  if (bookings === null) return <div className="page"><Loading text="Loading booking requests…" /></div>;

  const shown = bookings.filter((b) => filter === 'All' || b.status === filter);
  const counts = STATUSES.reduce((m, s) => ({ ...m, [s]: bookings.filter((b) => b.status === s).length }), {});

  return (
    <div className="page">
      <div className="section-head">
        <h1>Booking Requests 📩</h1>
        <Link to="/owner" className="btn btn-outline">← My Hotels</Link>
      </div>
      {error && <div className="alert alert-error">❌ {error}</div>}

      <div className="filter-tabs">
        {['All', ...STATUSES].map((s) => (
          <button key={s} className={`tab ${filter === s ? 'active' : ''}`} onClick={() => setFilter(s)}>
            {s}{s !== 'All' ? ` (${counts[s]})` : ` (${bookings.length})`}
          </button>
        ))}
      </div>

      {shown.length === 0 && <div className="empty"><p>No {filter.toLowerCase()} bookings.</p></div>}

      <div className="booking-list">
        {shown.map((b) => (
          <article key={b.id} className="booking-card">
            <div className="booking-top">
              <div>
                <h3>{b.hotel_name}</h3>
                <p className="muted">#{b.id} · booked {new Date(b.created_at).toLocaleString()}</p>
              </div>
              <span className={`status ${STATUS_CLS[b.status]}`}>{b.status}</span>
            </div>
            <div className="booking-facts">
              <span>👤 {b.customer_name}</span>
              <span>📞 <a href={`tel:${b.customer_phone}`}>{b.customer_phone}</a></span>
              <span>🛏️ {b.room_type}</span>
              <span>👥 {b.guest_count} guest{b.guest_count > 1 ? 's' : ''}</span>
              <span>📅 {fmt(b.check_in_date)} → {fmt(b.check_out_date)}</span>
              <span className="price">₹{Number(b.total_amount)}</span>
            </div>
            <div className="status-actions">
              {STATUSES.map((s) => (
                <button key={s}
                  className={`btn btn-sm ${b.status === s ? 'btn-ghost' : 'btn-outline'} ${b.status === s ? 'active' : ''}`}
                  disabled={b.status === s}
                  onClick={() => setStatus(b, s)}>
                  {s === 'Pending' ? '⏳ Pending' : s === 'Confirmed' ? '✅ Confirm' : '❌ Cancel'}
                </button>
              ))}
            </div>
          </article>
        ))}
      </div>
    </div>
  );
}

function fmt(d) {
  if (!d) return '';
  return new Date(d).toLocaleDateString(undefined, { day: 'numeric', month: 'short' });
}
