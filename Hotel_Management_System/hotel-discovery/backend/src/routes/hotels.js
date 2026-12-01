// Hotels: CRUD + nearby search with Haversine distance
const express = require('express');
const { query, getOne } = require('../db');
const { requireAuth, requireRole } = require('../middleware/auth');

const router = express.Router();

const ROOM_TYPES = ['General', '1 AC', '2 AC', '3 AC'];

// Haversine distance (km) — used in SQL expression below as well
function haversineKm(lat1, lon1, lat2, lon2) {
  const R = 6371;
  const toRad = (d) => (d * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1);
  const dLon = toRad(lon2 - lon1);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLon / 2) ** 2;
  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

// SQL fragment: distance in km between params $1,$2 and h.lat/lon (table aliased as h)
const DIST_SQL = `
  CASE WHEN $1::float IS NOT NULL AND $2::float IS NOT NULL
       AND h.latitude IS NOT NULL AND h.longitude IS NOT NULL
  THEN (6371 * acos(LEAST(1.0, GREATEST(-1.0,
      cos(radians($1::float)) * cos(radians(h.latitude)) *
      cos(radians(h.longitude) - radians($2::float)) +
      sin(radians($1::float)) * sin(radians(h.latitude))
  ))))
  ELSE NULL END`;

// Build hotel row with aggregated rooms + photos
const HOTEL_SELECT = `
  SELECT h.*,
    ${DIST_SQL} AS distance_km,
    COALESCE(json_agg(json_build_object(
      'id', r.id, 'room_type', r.room_type, 'price', r.price,
      'max_guests', r.max_guests, 'total_rooms', r.total_rooms,
      'available_rooms', r.available_rooms
    ) ORDER BY r.price) FILTER (WHERE r.id IS NOT NULL), '[]') AS rooms,
    COALESCE((
      SELECT json_agg(json_build_object('id', p.id, 'photo_url', p.photo_url, 'caption', p.caption, 'room_id', p.room_id))
      FROM room_photos p WHERE p.hotel_id = h.id
    ), '[]') AS photos
  FROM hotels h
  LEFT JOIN rooms r ON r.hotel_id = h.id`;

// GET /api/hotels — list/search with filters: city, room_type, max_price, guests, lat, lng, sort
router.get('/', async (req, res, next) => {
  try {
    const { city, room_type, max_price, guests, lat, lng, q, sort } = req.query;
    const params = [];
    const where = [];

    if (lat !== undefined && lng !== undefined && lat !== '' && lng !== '') {
      params.push(parseFloat(lat), parseFloat(lng));
    } else {
      params.push(null, null);
    }

    if (city) { params.push(city); where.push(`h.city ILIKE '%' || $${params.length} || '%'`); }
    if (q) { params.push(q); where.push(`(h.hotel_name ILIKE '%' || $${params.length} || '%' OR h.address ILIKE '%' || $${params.length} || '%' OR h.city ILIKE '%' || $${params.length} || '%')`); }
    if (room_type && ROOM_TYPES.includes(room_type)) {
      params.push(room_type);
      where.push(`EXISTS (SELECT 1 FROM rooms r2 WHERE r2.hotel_id = h.id AND r2.room_type = $${params.length} AND r2.available_rooms > 0)`);
    }
    if (max_price && !isNaN(parseFloat(max_price))) {
      params.push(parseFloat(max_price));
      where.push(`EXISTS (SELECT 1 FROM rooms r3 WHERE r3.hotel_id = h.id AND r3.price <= $${params.length} AND r3.available_rooms > 0)`);
    }
    if (guests && !isNaN(parseInt(guests, 10))) {
      params.push(parseInt(guests, 10));
      where.push(`EXISTS (SELECT 1 FROM rooms r4 WHERE r4.hotel_id = h.id AND r4.max_guests >= $${params.length} AND r4.available_rooms > 0)`);
    }

    const whereSql = where.length ? `WHERE ${where.join(' AND ')}` : '';
    const hasCoords = params[1] !== null;
    const orderSql =
      hasCoords && sort !== 'relevance'
        ? 'ORDER BY distance_km ASC NULLS LAST, h.id ASC'
        : 'ORDER BY h.id ASC';

    const sql = `${HOTEL_SELECT} ${whereSql} GROUP BY h.id ${orderSql} LIMIT 100`;
    const { rows } = await query(sql, params);
    res.json({ hotels: rows });
  } catch (e) { next(e); }
});

// GET /api/hotels/nearby?lat=&lng=&room_type=&max_price=&guests=&radius=
router.get('/nearby', async (req, res, next) => {
  try {
    const { lat, lng, room_type, max_price, guests, radius } = req.query;
    const la = parseFloat(lat);
    const lo = parseFloat(lng);
    if (isNaN(la) || isNaN(lo)) {
      return res.status(400).json({ error: 'lat and lng query params are required' });
    }
    const params = [la, lo];
    const where = [];
    if (radius && !isNaN(parseFloat(radius))) {
      params.push(parseFloat(radius));
      where.push(`${DIST_SQL} <= $${params.length}`);
    }
    if (room_type && ROOM_TYPES.includes(room_type)) {
      params.push(room_type);
      where.push(`EXISTS (SELECT 1 FROM rooms r2 WHERE r2.hotel_id = h.id AND r2.room_type = $${params.length} AND r2.available_rooms > 0)`);
    }
    if (max_price && !isNaN(parseFloat(max_price))) {
      params.push(parseFloat(max_price));
      where.push(`EXISTS (SELECT 1 FROM rooms r3 WHERE r3.hotel_id = h.id AND r3.price <= $${params.length} AND r3.available_rooms > 0)`);
    }
    if (guests && !isNaN(parseInt(guests, 10))) {
      params.push(parseInt(guests, 10));
      where.push(`EXISTS (SELECT 1 FROM rooms r4 WHERE r4.hotel_id = h.id AND r4.max_guests >= $${params.length} AND r4.available_rooms > 0)`);
    }
    const whereSql = where.length ? `WHERE ${where.join(' AND ')}` : '';
    const sql = `${HOTEL_SELECT} ${whereSql} GROUP BY h.id ORDER BY distance_km ASC NULLS LAST LIMIT 50`;
    const { rows } = await query(sql, params);
    res.json({ hotels: rows });
  } catch (e) { next(e); }
});

// GET /api/hotels/mine — owner's hotels
router.get('/mine', requireAuth, requireRole('owner'), async (req, res, next) => {
  try {
    const { rows } = await query(
      `${HOTEL_SELECT} WHERE h.owner_id = $3 GROUP BY h.id ORDER BY h.id DESC`,
      [null, null, req.user.id]
    );
    res.json({ hotels: rows });
  } catch (e) { next(e); }
});

// GET /api/hotels/:id — detail with rooms + photos
router.get('/:id', async (req, res, next) => {
  try {
    const id = parseInt(req.params.id, 10);
    if (isNaN(id)) return res.status(400).json({ error: 'Invalid hotel id' });
    const { rows } = await query(`${HOTEL_SELECT} WHERE h.id = $3 GROUP BY h.id`, [null, null, id]);
    if (!rows[0]) return res.status(404).json({ error: 'Hotel not found' });
    res.json({ hotel: rows[0] });
  } catch (e) { next(e); }
});

// POST /api/hotels — owner registers a hotel
router.post('/', requireAuth, requireRole('owner'), async (req, res, next) => {
  try {
    const { hotel_name, address, city, latitude, longitude, contact_phone, description } = req.body || {};
    if (!hotel_name || !String(hotel_name).trim()) return res.status(400).json({ error: 'Hotel name is required' });
    if (!address || !String(address).trim()) return res.status(400).json({ error: 'Address is required' });
    if (!city || !String(city).trim()) return res.status(400).json({ error: 'City is required' });
    if (!contact_phone || !String(contact_phone).trim()) return res.status(400).json({ error: 'Contact phone is required' });

    const lat = latitude !== undefined && latitude !== null && latitude !== '' ? parseFloat(latitude) : null;
    const lng = longitude !== undefined && longitude !== null && longitude !== '' ? parseFloat(longitude) : null;
    if ((lat === null) !== (lng === null)) return res.status(400).json({ error: 'Both latitude and longitude are required together' });
    if (lat !== null && (isNaN(lat) || isNaN(lng) || Math.abs(lat) > 90 || Math.abs(lng) > 180)) {
      return res.status(400).json({ error: 'Invalid latitude/longitude' });
    }

    const hotel = await getOne(
      `INSERT INTO hotels (owner_id, hotel_name, address, city, latitude, longitude, contact_phone, description)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8) RETURNING *`,
      [req.user.id, String(hotel_name).trim(), String(address).trim(), String(city).trim(),
       lat, lng, String(contact_phone).trim(), description ? String(description).trim() : null]
    );
    res.status(201).json({ hotel });
  } catch (e) { next(e); }
});

// PUT /api/hotels/:id — owner updates own hotel
router.put('/:id', requireAuth, requireRole('owner'), async (req, res, next) => {
  try {
    const id = parseInt(req.params.id, 10);
    const existing = await getOne('SELECT * FROM hotels WHERE id = $1', [id]);
    if (!existing) return res.status(404).json({ error: 'Hotel not found' });
    if (existing.owner_id !== req.user.id) return res.status(403).json({ error: 'Not your hotel' });

    const b = req.body || {};
    const hotel_name = b.hotel_name ?? existing.hotel_name;
    const address = b.address ?? existing.address;
    const city = b.city ?? existing.city;
    const contact_phone = b.contact_phone ?? existing.contact_phone;
    const description = b.description ?? existing.description;
    let lat = existing.latitude, lng = existing.longitude;
    if (b.latitude !== undefined || b.longitude !== undefined) {
      lat = b.latitude !== null && b.latitude !== '' ? parseFloat(b.latitude) : null;
      lng = b.longitude !== null && b.longitude !== '' ? parseFloat(b.longitude) : null;
      if ((lat === null) !== (lng === null)) return res.status(400).json({ error: 'Both latitude and longitude are required together' });
      if (lat !== null && (isNaN(lat) || isNaN(lng))) return res.status(400).json({ error: 'Invalid latitude/longitude' });
    }
    const hotel = await getOne(
      `UPDATE hotels SET hotel_name=$1, address=$2, city=$3, latitude=$4, longitude=$5,
        contact_phone=$6, description=$7 WHERE id=$8 RETURNING *`,
      [hotel_name, address, city, lat, lng, contact_phone, description, id]
    );
    res.json({ hotel });
  } catch (e) { next(e); }
});

// DELETE /api/hotels/:id
router.delete('/:id', requireAuth, requireRole('owner'), async (req, res, next) => {
  try {
    const id = parseInt(req.params.id, 10);
    const existing = await getOne('SELECT owner_id FROM hotels WHERE id = $1', [id]);
    if (!existing) return res.status(404).json({ error: 'Hotel not found' });
    if (existing.owner_id !== req.user.id) return res.status(403).json({ error: 'Not your hotel' });
    await query('DELETE FROM hotels WHERE id = $1', [id]);
    res.json({ success: true });
  } catch (e) { next(e); }
});

module.exports = router;
