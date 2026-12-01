// Rooms & Photos: /api/hotels/:hotelId/rooms, /api/rooms/:roomId/photos
const express = require('express');
const path = require('path');
const fs = require('fs');
const multer = require('multer');
const { query, getOne } = require('../db');
const { requireAuth, requireRole } = require('../middleware/auth');

const router = express.Router();
const ROOM_TYPES = ['General', '1 AC', '2 AC', '3 AC'];

async function assertOwnerHotel(hotelId, userId) {
  const hotel = await getOne('SELECT * FROM hotels WHERE id = $1', [hotelId]);
  if (!hotel) return { error: 'Hotel not found', status: 404 };
  if (hotel.owner_id !== userId) return { error: 'Not your hotel', status: 403 };
  return { hotel };
}

async function assertOwnerRoom(roomId, userId) {
  const room = await getOne(
    `SELECT r.*, h.owner_id FROM rooms r JOIN hotels h ON h.id = r.hotel_id WHERE r.id = $1`,
    [roomId]
  );
  if (!room) return { error: 'Room not found', status: 404 };
  if (room.owner_id !== userId) return { error: 'Not your room', status: 403 };
  return { room };
}

// ---- Multer storage for room photos ----
const UPLOAD_DIR = path.join(__dirname, '..', '..', 'uploads', 'rooms');
fs.mkdirSync(UPLOAD_DIR, { recursive: true });

const storage = multer.diskStorage({
  destination: (req, file, cb) => cb(null, UPLOAD_DIR),
  filename: (req, file, cb) => {
    const ext = (path.extname(file.originalname) || '.jpg').toLowerCase();
    const safe = `room_${Date.now()}_${Math.random().toString(36).slice(2, 8)}${ext}`;
    cb(null, safe);
  },
});
const ALLOWED = ['image/jpeg', 'image/png', 'image/webp', 'image/gif'];
const upload = multer({
  storage,
  limits: { fileSize: 5 * 1024 * 1024 },
  fileFilter: (req, file, cb) => {
    if (ALLOWED.includes(file.mimetype)) cb(null, true);
    else cb(new Error('Only JPEG, PNG, WEBP or GIF images are allowed'));
  },
});

// GET /api/hotels/:hotelId/rooms
router.get('/hotels/:hotelId/rooms', async (req, res, next) => {
  try {
    const hotelId = parseInt(req.params.hotelId, 10);
    if (isNaN(hotelId)) return res.status(400).json({ error: 'Invalid hotel id' });
    const { rows } = await query(
      `SELECT r.*,
        COALESCE((SELECT json_agg(json_build_object('id', p.id, 'photo_url', p.photo_url, 'caption', p.caption))
                  FROM room_photos p WHERE p.room_id = r.id), '[]') AS photos
       FROM rooms r WHERE r.hotel_id = $1 ORDER BY r.price ASC`,
      [hotelId]
    );
    res.json({ rooms: rows });
  } catch (e) { next(e); }
});

// POST /api/hotels/:hotelId/rooms — owner adds room category
router.post('/hotels/:hotelId/rooms', requireAuth, requireRole('owner'), async (req, res, next) => {
  try {
    const hotelId = parseInt(req.params.hotelId, 10);
    const chk = await assertOwnerHotel(hotelId, req.user.id);
    if (chk.error) return res.status(chk.status).json({ error: chk.error });

    const { room_type, price, max_guests, total_rooms, available_rooms } = req.body || {};
    if (!ROOM_TYPES.includes(room_type)) {
      return res.status(400).json({ error: `room_type must be one of: ${ROOM_TYPES.join(', ')}` });
    }
    const p = parseFloat(price);
    if (isNaN(p) || p < 0) return res.status(400).json({ error: 'Valid price is required' });
    const mg = parseInt(max_guests, 10);
    if (isNaN(mg) || mg < 1) return res.status(400).json({ error: 'max_guests must be >= 1' });
    const tr = parseInt(total_rooms, 10);
    if (isNaN(tr) || tr < 1) return res.status(400).json({ error: 'total_rooms must be >= 1' });
    const av = available_rooms !== undefined ? parseInt(available_rooms, 10) : tr;
    if (isNaN(av) || av < 0 || av > tr) return res.status(400).json({ error: 'available_rooms must be between 0 and total_rooms' });

    const room = await getOne(
      `INSERT INTO rooms (hotel_id, room_type, price, max_guests, total_rooms, available_rooms)
       VALUES ($1,$2,$3,$4,$5,$6) RETURNING *`,
      [hotelId, room_type, p, mg, tr, av]
    );
    res.status(201).json({ room });
  } catch (e) { next(e); }
});

// PUT /api/rooms/:roomId — owner edits room
router.put('/rooms/:roomId', requireAuth, requireRole('owner'), async (req, res, next) => {
  try {
    const roomId = parseInt(req.params.roomId, 10);
    const chk = await assertOwnerRoom(roomId, req.user.id);
    if (chk.error) return res.status(chk.status).json({ error: chk.error });
    const r = chk.room;
    const b = req.body || {};

    const room_type = b.room_type ?? r.room_type;
    if (!ROOM_TYPES.includes(room_type)) return res.status(400).json({ error: 'Invalid room_type' });
    const price = b.price !== undefined ? parseFloat(b.price) : Number(r.price);
    if (isNaN(price) || price < 0) return res.status(400).json({ error: 'Invalid price' });
    const max_guests = b.max_guests !== undefined ? parseInt(b.max_guests, 10) : r.max_guests;
    if (isNaN(max_guests) || max_guests < 1) return res.status(400).json({ error: 'Invalid max_guests' });
    const total_rooms = b.total_rooms !== undefined ? parseInt(b.total_rooms, 10) : r.total_rooms;
    if (isNaN(total_rooms) || total_rooms < 0) return res.status(400).json({ error: 'Invalid total_rooms' });
    let available_rooms = b.available_rooms !== undefined ? parseInt(b.available_rooms, 10) : r.available_rooms;
    if (isNaN(available_rooms) || available_rooms < 0 || available_rooms > total_rooms) {
      return res.status(400).json({ error: 'available_rooms must be between 0 and total_rooms' });
    }

    const room = await getOne(
      `UPDATE rooms SET room_type=$1, price=$2, max_guests=$3, total_rooms=$4, available_rooms=$5
       WHERE id=$6 RETURNING *`,
      [room_type, price, max_guests, total_rooms, available_rooms, roomId]
    );
    res.json({ room });
  } catch (e) { next(e); }
});

// DELETE /api/rooms/:roomId
router.delete('/rooms/:roomId', requireAuth, requireRole('owner'), async (req, res, next) => {
  try {
    const roomId = parseInt(req.params.roomId, 10);
    const chk = await assertOwnerRoom(roomId, req.user.id);
    if (chk.error) return res.status(chk.status).json({ error: chk.error });
    await query('DELETE FROM rooms WHERE id = $1', [roomId]);
    res.json({ success: true });
  } catch (e) { next(e); }
});

// GET /api/rooms/:roomId/photos
router.get('/rooms/:roomId/photos', async (req, res, next) => {
  try {
    const roomId = parseInt(req.params.roomId, 10);
    const { rows } = await query('SELECT * FROM room_photos WHERE room_id = $1 ORDER BY uploaded_at DESC', [roomId]);
    res.json({ photos: rows });
  } catch (e) { next(e); }
});

// POST /api/rooms/:roomId/photos — multipart/form-data, field "photo" (+ optional caption)
router.post('/rooms/:roomId/photos', requireAuth, requireRole('owner'), upload.single('photo'), async (req, res, next) => {
  try {
    const roomId = parseInt(req.params.roomId, 10);
    const chk = await assertOwnerRoom(roomId, req.user.id);
    if (chk.error) {
      if (req.file) fs.unlink(req.file.path, () => {});
      return res.status(chk.status).json({ error: chk.error });
    }
    if (!req.file) return res.status(400).json({ error: 'Photo file is required (field name: photo)' });
    const photoUrl = `/uploads/rooms/${req.file.filename}`;
    const caption = req.body.caption ? String(req.body.caption).slice(0, 255) : null;
    const photo = await getOne(
      `INSERT INTO room_photos (room_id, hotel_id, photo_url, caption)
       VALUES ($1,$2,$3,$4) RETURNING *`,
      [roomId, chk.room.hotel_id, photoUrl, caption]
    );
    res.status(201).json({ photo });
  } catch (e) { next(e); }
});

// POST /api/rooms/:roomId/photos/url — add photo by URL (no file)
router.post('/rooms/:roomId/photos/url', requireAuth, requireRole('owner'), async (req, res, next) => {
  try {
    const roomId = parseInt(req.params.roomId, 10);
    const chk = await assertOwnerRoom(roomId, req.user.id);
    if (chk.error) return res.status(chk.status).json({ error: chk.error });
    const { photo_url, caption } = req.body || {};
    if (!photo_url || !/^https?:\/\/.+/.test(photo_url) && !String(photo_url).startsWith('/uploads/')) {
      return res.status(400).json({ error: 'A valid photo_url is required' });
    }
    const photo = await getOne(
      `INSERT INTO room_photos (room_id, hotel_id, photo_url, caption)
       VALUES ($1,$2,$3,$4) RETURNING *`,
      [roomId, chk.room.hotel_id, String(photo_url).slice(0, 500), caption ? String(caption).slice(0, 255) : null]
    );
    res.status(201).json({ photo });
  } catch (e) { next(e); }
});

// DELETE /api/rooms/:roomId/photos/:photoId
router.delete('/rooms/:roomId/photos/:photoId', requireAuth, requireRole('owner'), async (req, res, next) => {
  try {
    const roomId = parseInt(req.params.roomId, 10);
    const photoId = parseInt(req.params.photoId, 10);
    const chk = await assertOwnerRoom(roomId, req.user.id);
    if (chk.error) return res.status(chk.status).json({ error: chk.error });
    const photo = await getOne('SELECT * FROM room_photos WHERE id = $1 AND room_id = $2', [photoId, roomId]);
    if (!photo) return res.status(404).json({ error: 'Photo not found' });
    await query('DELETE FROM room_photos WHERE id = $1', [photoId]);
    // remove file from disk if it's a local upload
    if (photo.photo_url.startsWith('/uploads/')) {
      const fp = path.join(__dirname, '..', '..', photo.photo_url);
      fs.unlink(fp, () => {});
    }
    res.json({ success: true });
  } catch (e) { next(e); }
});

module.exports = router;
