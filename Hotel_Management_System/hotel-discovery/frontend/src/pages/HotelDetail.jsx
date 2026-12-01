import { useState, useEffect } from 'react';
import { useParams, useNavigate, Link } from 'react-router-dom';
import { api, getToken, FALLBACK_IMG, assetUrl } from '../api.js';
import { useAuth } from '../context/AuthContext.jsx';
import Loading from '../components/Loading.jsx';

export default function HotelDetail() {
  const { id } = useParams();
  const { user } = useAuth();
  const nav = useNavigate();
  const [hotel, setHotel] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [gallery, setGallery] = useState(null); // photo or null
  const [bookingRoom, setBookingRoom] = useState(null);
  const [msg, setMsg] = useState(null);

  useEffect(() => {
    setLoading(true);
    api.get(`/hotels/${id}`)
      .then((d) => setHotel(d.hotel))
      .catch((e) => setError(e.message))
      .finally(() => setLoading(false));
  }, [id]);

  if (loading) return <div className="page"><Loading text="Loading hotel…" /></div>;
  if (error) return <div className="page"><div className="alert alert-error">❌ {error}</div><Link to="/" className="btn btn-outline">← Back to search</Link></div>;
  if (!hotel) return null;

  const mapsQ = hotel.latitude && hotel.longitude
    ? `https://www.google.com/maps/search/?api=1&query=${hotel.latitude},${hotel.longitude}`
    : `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(hotel.hotel_name + ', ' + hotel.address + ', ' + hotel.city)}`;
  const directions = hotel.latitude && hotel.longitude
    ? `https://www.google.com/maps/dir/?api=1&destination=${hotel.latitude},${hotel.longitude}`
    : mapsQ;

  return (
    <div className="page">
      <Link to="/" className="btn btn-ghost btn-sm">← Back</Link>
      <div className="detail-head">
        <div>
          <h1>{hotel.hotel_name}</h1>
          <p className="muted">📍 {hotel.address}, {hotel.city}</p>
          {hotel.distance_km != null && <p className="muted">🚶 {Number(hotel.distance_km).toFixed(2)} km from you</p>}
        </div>
        <div className="detail-actions">
          <a className="btn btn-outline" href={mapsQ} target="_blank" rel="noreferrer">🗺️ Map</a>
          <a className="btn btn-outline" href={directions} target="_blank" rel="noreferrer">🧭 Directions</a>
          <a className="btn btn-outline" href={`tel:${hotel.contact_phone}`}>📞 {hotel.contact_phone}</a>
        </div>
      </div>
      {hotel.description && <p className="desc">{hotel.description}</p>}

      {hotel.photos?.length > 0 && (
        <div className="photo-strip">
          {hotel.photos.slice(0, 8).map((p) => (
            <button key={p.id} className="photo-thumb" onClick={() => setGallery(p)} title={p.caption || ''}>
              <img src={assetUrl(p.photo_url)} alt={p.caption || 'Room'} loading="lazy"
                onError={(e) => { e.currentTarget.src = FALLBACK_IMG; }} />
            </button>
          ))}
        </div>
      )}

      <h2 className="section-title">Rooms available</h2>
      <div className="room-list">
        {(hotel.rooms || []).map((r) => {
          const photos = hotel.photos?.filter((p) => p.room_id === r.id) || [];
          return (
            <article key={r.id} className="room-card">
              <div className="room-photos">
                {photos.length > 0 ? (
                  <img src={assetUrl(photos[0].photo_url)} alt={`${r.room_type} room`} loading="lazy"
                    onError={(e) => { e.currentTarget.src = FALLBACK_IMG; }} />
                ) : (
                  <img src={FALLBACK_IMG} alt="No photo" />
                )}
                <div className="room-thumbs">
                  {photos.slice(1, 4).map((p) => (
                    <img key={p.id} src={assetUrl(p.photo_url)} alt="" loading="lazy"
                      onError={(e) => { e.currentTarget.src = FALLBACK_IMG; }} onClick={() => setGallery(p)} />
                  ))}
                </div>
              </div>
              <div className="room-info">
                <div className="room-top">
                  <h3>{r.room_type}</h3>
                  <span className="price">₹{Number(r.price)}<small>/night</small></span>
                </div>
                <ul className="room-facts">
                  <li>👥 Max {r.max_guests} guests</li>
                  <li>🛏️ {r.available_rooms} / {r.total_rooms} available</li>
                </ul>
                <button
                  className={`btn btn-primary btn-block ${r.available_rooms < 1 ? 'disabled' : ''}`}
                  disabled={r.available_rooms < 1}
                  onClick={() => {
                    if (!user) { nav('/login?next=/hotels/' + id); return; }
                    setBookingRoom(r);
                  }}
                >
                  {r.available_rooms < 1 ? 'Unavailable' : 'Book this room →'}
                </button>
              </div>
            </article>
          );
        })}
        {(!hotel.rooms || hotel.rooms.length === 0) && <p className="muted">No rooms listed yet.</p>}
      </div>

      {gallery && (
        <div className="modal-backdrop" onClick={() => setGallery(null)}>
          <div className="modal" onClick={(e) => e.stopPropagation()}>
            <img src={assetUrl(gallery.photo_url)} alt={gallery.caption || 'Room photo'}
              onError={(e) => { e.currentTarget.src = FALLBACK_IMG; }} />
            {gallery.caption && <p className="muted center">{gallery.caption}</p>}
            <button className="btn btn-ghost" onClick={() => setGallery(null)}>✕ Close</button>
          </div>
        </div>
      )}

      {bookingRoom && (
        <BookingModal
          hotel={hotel}
          room={bookingRoom}
          onClose={() => setBookingRoom(null)}
          onDone={(b) => {
            setBookingRoom(null);
            setMsg(`✅ Booking #${b.id} placed! Status: ${b.status}. See "My Bookings".`);
            // refresh availability
            api.get(`/hotels/${id}`).then((d) => setHotel(d.hotel)).catch(() => {});
          }}
        />
      )}

      {msg && <div className="alert alert-ok" onClick={() => setMsg(null)}>{msg}</div>}
    </div>
  );
}

function BookingModal({ hotel, room, onClose, onDone }) {
  const { user } = useAuth();
  const today = new Date().toISOString().slice(0, 10);
  const tomorrow = new Date(Date.now() + 86400000).toISOString().slice(0, 10);
  const [form, setForm] = useState({
    customer_name: user?.name || '',
    customer_phone: user?.phone || '',
    guest_count: 1,
    check_in_date: today,
    check_out_date: tomorrow,
  });
  const [submitting, setSubmitting] = useState(false);
  const [err, setErr] = useState(null);

  const nights = Math.max(0, Math.round(
    (new Date(form.check_out_date) - new Date(form.check_in_date)) / 86400000
  ));
  const total = nights * Number(room.price);

  const submit = async (e) => {
    e.preventDefault();
    setErr(null);
    setSubmitting(true);
    try {
      const d = await api.post('/bookings', {
        room_id: room.id,
        guest_count: parseInt(form.guest_count, 10),
        check_in_date: form.check_in_date,
        check_out_date: form.check_out_date,
      });
      onDone(d.booking);
    } catch (e2) {
      setErr(e2.message);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal booking-modal" onClick={(e) => e.stopPropagation()}>
        <h3>Book · {room.room_type} @ {hotel.hotel_name}</h3>
        {err && <div className="alert alert-error">❌ {err}</div>}
        <form onSubmit={submit} className="form">
          <label className="field"><span>Your name</span>
            <input required value={form.customer_name} onChange={(e) => setForm({ ...form, customer_name: e.target.value })} />
          </label>
          <label className="field"><span>Phone number</span>
            <input required value={form.customer_phone} onChange={(e) => setForm({ ...form, customer_phone: e.target.value })} />
          </label>
          <div className="form-row">
            <label className="field"><span>Guests (max {room.max_guests})</span>
              <input type="number" min="1" max={room.max_guests} required
                value={form.guest_count}
                onChange={(e) => setForm({ ...form, guest_count: e.target.value })} />
            </label>
            <label className="field"><span>Check-in</span>
              <input type="date" min={today} required value={form.check_in_date}
                onChange={(e) => setForm({ ...form, check_in_date: e.target.value })} />
            </label>
            <label className="field"><span>Check-out</span>
              <input type="date" min={form.check_in_date} required value={form.check_out_date}
                onChange={(e) => setForm({ ...form, check_out_date: e.target.value })} />
            </label>
          </div>
          <div className="total-row">
            <span>{nights} night{nights !== 1 ? 's' : ''} × ₹{Number(room.price)}</span>
            <strong>₹{total}</strong>
          </div>
          <div className="modal-actions">
            <button type="button" className="btn btn-ghost" onClick={onClose}>Cancel</button>
            <button type="submit" className="btn btn-primary" disabled={submitting || nights < 1}>
              {submitting ? 'Booking…' : `Confirm booking · ₹${total}`}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
