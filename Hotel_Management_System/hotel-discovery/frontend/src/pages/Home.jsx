import { useState, useEffect, useCallback } from 'react';
import { Link } from 'react-router-dom';
import { api, FALLBACK_IMG, assetUrl } from '../api.js';
import Loading from '../components/Loading.jsx';

const ROOM_TYPES = ['General', '1 AC', '2 AC', '3 AC'];

export default function Home() {
  const [filters, setFilters] = useState({
    city: '', room_type: '', max_price: '', guests: '2', sort: 'auto',
  });
  const [coords, setCoords] = useState(null);
  const [geoStatus, setGeoStatus] = useState('idle'); // idle | loading | ok | denied
  const [hotels, setHotels] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const fetchHotels = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const qs = new URLSearchParams();
      if (coords) { qs.set('lat', coords.lat); qs.set('lng', coords.lng); }
      if (filters.city) qs.set('city', filters.city);
      if (filters.room_type) qs.set('room_type', filters.room_type);
      if (filters.max_price) qs.set('max_price', filters.max_price);
      if (filters.guests) qs.set('guests', filters.guests);
      if (coords && filters.sort === 'relevance') qs.set('sort', 'relevance');
      let path = coords ? '/hotels/nearby' : '/hotels';
      if (coords) {
        // nearby endpoint supports lat/lng + filters
        const qs2 = new URLSearchParams();
        qs2.set('lat', coords.lat); qs2.set('lng', coords.lng);
        if (filters.room_type) qs2.set('room_type', filters.room_type);
        if (filters.max_price) qs2.set('max_price', filters.max_price);
        if (filters.guests) qs2.set('guests', filters.guests);
        path = '/hotels/nearby?' + qs2.toString();
      } else {
        path = '/hotels?' + qs.toString();
      }
      const d = await api.get(path);
      setHotels(d.hotels);
    } catch (e) {
      setError(e.message);
    } finally {
      setLoading(false);
    }
  }, [filters, coords]);

  useEffect(() => { fetchHotels(); }, [fetchHotels]);

  const locateMe = () => {
    if (!navigator.geolocation) { setGeoStatus('denied'); return; }
    setGeoStatus('loading');
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setCoords({ lat: pos.coords.latitude, lng: pos.coords.longitude });
        setGeoStatus('ok');
      },
      () => setGeoStatus('denied'),
      { enableHighAccuracy: false, timeout: 8000 }
    );
  };

  const set = (k, v) => setFilters((f) => ({ ...f, [k]: v }));
  const minPrice = hotels.length ? Math.min(...hotels.map((h) => Math.min(...(h.rooms.length ? h.rooms.map((r) => Number(r.price)) : [Infinity])))) : null;

  return (
    <div className="page">
      <section className="hero">
        <h1>Find rooms nearby, <em>book direct</em> 🚀</h1>
        <p>No agents, no middlemen — real photos, real prices, instant inquiry.</p>
      </section>

      <section className="search-card" aria-label="Search filters">
        <div className="search-grid">
          <label className="field">
            <span>📍 Location / City</span>
            <input
              type="text" placeholder="e.g. Faridabad, Delhi…" value={filters.city}
              onChange={(e) => set('city', e.target.value)}
            />
          </label>
          <label className="field">
            <span>🛏️ Room type</span>
            <select value={filters.room_type} onChange={(e) => set('room_type', e.target.value)}>
              <option value="">Any type</option>
              {ROOM_TYPES.map((t) => <option key={t} value={t}>{t}</option>)}
            </select>
          </label>
          <label className="field">
            <span>💰 Max budget / night (₹)</span>
            <input
              type="number" min="0" placeholder="Kitna ka hona chahiye?" value={filters.max_price}
              onChange={(e) => set('max_price', e.target.value)}
            />
          </label>
          <label className="field">
            <span>👥 Kitne log hain?</span>
            <input
              type="number" min="1" placeholder="Guests" value={filters.guests}
              onChange={(e) => set('guests', e.target.value)}
            />
          </label>
        </div>
        <div className="search-actions">
          <button className="btn btn-primary" onClick={fetchHotels}>Search</button>
          <button className={`btn ${coords ? 'btn-ok' : 'btn-outline'}`} onClick={locateMe} disabled={geoStatus === 'loading'}>
            {geoStatus === 'loading' ? 'Locating…' : coords ? `✔ Near Me (${coords.lat.toFixed(2)}, ${coords.lng.toFixed(2)})` : '🛰️ Near Me'}
          </button>
          {coords && (
            <button className="btn btn-ghost" onClick={() => { setCoords(null); setGeoStatus('idle'); }}>Clear location</button>
          )}
          {coords && (
            <label className="field field-inline">
              <span>Sort</span>
              <select value={filters.sort} onChange={(e) => set('sort', e.target.value)}>
                <option value="auto">Distance</option>
                <option value="relevance">Relevance</option>
              </select>
            </label>
          )}
        </div>
        {geoStatus === 'denied' && <p className="hint">⚠️ Location access denied — showing all hotels instead.</p>}
      </section>

      <section>
        <div className="section-head">
          <h2>{coords ? 'Nearby hotels' : 'Hotels'}</h2>
          {!loading && !error && (
            <span className="muted">{hotels.length} result{hotels.length !== 1 ? 's' : ''}{minPrice != null && minPrice !== Infinity && ` · from ₹${minPrice}`}</span>
          )}
        </div>

        {loading && <Loading text="Searching hotels…" />}
        {error && <div className="alert alert-error">❌ {error}</div>}
        {!loading && !error && hotels.length === 0 && (
          <div className="empty">
            <p>🔍 No hotels match your filters.</p>
            <p className="muted">Try a different city or increase the budget.</p>
          </div>
        )}

        <div className="hotel-grid">
          {hotels.map((h) => (
            <HotelCard key={h.id} hotel={h} />
          ))}
        </div>
      </section>
    </div>
  );
}

function HotelCard({ hotel: h }) {
  const photo = assetUrl(h.photos?.[0]?.photo_url) || FALLBACK_IMG;
  const prices = h.rooms?.map((r) => Number(r.price)) || [];
  const minPrice = prices.length ? Math.min(...prices) : null;
  const types = [...new Set((h.rooms || []).map((r) => r.room_type))];
  const mapsQ = h.latitude && h.longitude
    ? `https://www.google.com/maps/search/?api=1&query=${h.latitude},${h.longitude}`
    : `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(h.hotel_name + ', ' + h.address + ', ' + h.city)}`;

  return (
    <article className="hotel-card">
      <div className="hotel-photo">
        <img
          src={photo}
          alt={h.hotel_name}
          loading="lazy"
          onError={(e) => { e.currentTarget.src = FALLBACK_IMG; }}
        />
        {h.distance_km != null && (
          <span className="badge distance">📍 {Number(h.distance_km).toFixed(1)} km</span>
        )}
      </div>
      <div className="hotel-body">
        <div className="hotel-top">
          <h3>{h.hotel_name}</h3>
          {minPrice != null && <span className="price">₹{minPrice}<small>/night</small></span>}
        </div>
        <p className="muted addr">📍 {h.address}, {h.city}</p>
        <div className="chips">
          {types.map((t) => <span key={t} className="chip">{t}</span>)}
        </div>
        <div className="hotel-meta">
          <span>👥 max {(h.rooms || []).reduce((m, r) => Math.max(m, r.max_guests), 0)} guests</span>
          <a className="link" href={mapsQ} target="_blank" rel="noreferrer">🗺️ Map / Directions</a>
        </div>
        <Link className="btn btn-primary btn-block" to={`/hotels/${h.id}`}>
          View rooms & Book →
        </Link>
      </div>
    </article>
  );
}
