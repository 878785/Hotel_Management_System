// Bookings: create, my, owner list, status update
const express = require('express');
const { query, getOne } = require('../db');
const { requireAuth, requireRole } = require('../middleware/auth');

const router = express.Router();

// POST /api/bookings — customer creates a booking (auth required)
router.post('/', requireAuth, async (req, res, next) => {
  try {
    const { room_id, guest_count, check_in_date, check_out_date } = req.body || {};
    const roomId = parseInt(room_id, 10);
    if (isNaN(roomId)) return res.status(400).json({ error: 'room_id is required' });

    const guests = parseInt(guest_count, 10);
    if (isNaN(guests) || guests < 1) return res.status(400).json({ error: 'guest_count must be >= 1' });

    if (!check_in_date || !check_out_date) {
      return res.status(400).json({ error: 'check_in_date and check_out_date are required (YYYY-MM-DD)' });
    }
    const ci = new Date(check_in_date);
    const co = new Date(check_out_date);
    const today = new Date(); today.setHours(0, 0, 0, 0);
    if (isNaN(ci) || isNaN(co)) return res.status(400).json({ error: 'Invalid dates' });
    if (ci < today) return res.status(400).json({ error: 'Check-in cannot be in the past' });
    if (co <= ci) return res.status(400).json({ error: 'Check-out must be after check-in' });

    const room = await getOne(
      `SELECT r.*, h.owner_id, h.hotel_name FROM rooms r JOIN hotels h ON h.id = r.hotel_id WHERE r.id = $1`,
      [roomId]
    );
    if (!room) return res.status(404).json({ error: 'Room not found' });
    if (room.available_rooms < 1) return res.status(409).json({ error: 'No rooms available for this type' });
    if (guests > room.max_guests) {
      return res.status(400).json({ error: `This room allows max ${room.max_guests} guests` });
    }

    const nights = Math.max(1, Math.round((co - ci) / 86400000));
    const total = nights * Number(room.price);

    // transaction: insert booking + decrement availability
    const client = await require('../db').pool.connect();
    try {
      await client.query('BEGIN');
      const user = await client.query('SELECT name, phone FROM users WHERE id = $1', [req.user.id]);
      const u = user.rows[0];
      const ins = await client.query(
        `INSERT INTO bookings (customer_id, hotel_id, room_id, customer_name, customer_phone,
                               guest_count, room_type, check_in_date, check_out_date, total_amount, status)
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,'Pending') RETURNING *`,
        [req.user.id, room.hotel_id, roomId, u.name, u.phone, guests,
         room.room_type, check_in_date, check_out_date, total]
      );
      await client.query(
        `UPDATE rooms SET available_rooms = available_rooms - 1 WHERE id = $1 AND available_rooms > 0`,
        [roomId]
      );
      await client.query('COMMIT');
      res.status(201).json({ booking: ins.rows[0], nights });
    } catch (e) {
      await client.query('ROLLBACK');
      throw e;
    } finally {
      client.release();
    }
  } catch (e) { next(e); }
});

// GET /api/bookings/my — customer's booking history
router.get('/my', requireAuth, async (req, res, next) => {
  try {
    const { rows } = await query(
      `SELECT b.*, h.hotel_name, h.address, h.city, h.latitude, h.longitude
       FROM bookings b JOIN hotels h ON h.id = b.hotel_id
       WHERE b.customer_id = $1 ORDER BY b.created_at DESC`,
      [req.user.id]
    );
    res.json({ bookings: rows });
  } catch (e) { next(e); }
});

// GET /api/bookings/owner — all bookings for owner's hotels
router.get('/owner', requireAuth, requireRole('owner'), async (req, res, next) => {
  try {
    const { rows } = await query(
      `SELECT b.*, h.hotel_name, h.address, h.city
       FROM bookings b JOIN hotels h ON h.id = b.hotel_id
       WHERE h.owner_id = $1 ORDER BY b.created_at DESC`,
      [req.user.id]
    );
    res.json({ bookings: rows });
  } catch (e) { next(e); }
});

// PATCH /api/bookings/:id/status — owner updates status
router.patch('/:id/status', requireAuth, requireRole('owner'), async (req, res, next) => {
  try {
    const id = parseInt(req.params.id, 10);
    const { status } = req.body || {};
    if (!['Pending', 'Confirmed', 'Cancelled'].includes(status)) {
      return res.status(400).json({ error: 'status must be Pending, Confirmed or Cancelled' });
    }
    const booking = await getOne(
      `SELECT b.*, h.owner_id FROM bookings b JOIN hotels h ON h.id = b.hotel_id WHERE b.id = $1`,
      [id]
    );
    if (!booking) return res.status(404).json({ error: 'Booking not found' });
    if (booking.owner_id !== req.user.id) return res.status(403).json({ error: 'Not your booking' });

    // If cancelling a previously active booking, release room availability
    if (status === 'Cancelled' && booking.status !== 'Cancelled') {
      await query(
        `UPDATE rooms SET available_rooms = LEAST(total_rooms, available_rooms + 1) WHERE id = $1`,
        [booking.room_id]
      );
    }
    // If re-opening a cancelled booking, re-check availability
    if (booking.status === 'Cancelled' && status !== 'Cancelled') {
      const room = await getOne('SELECT available_rooms FROM rooms WHERE id = $1', [booking.room_id]);
      if (!room || room.available_rooms < 1) {
        return res.status(409).json({ error: 'No availability to re-activate this booking' });
      }
      await query(`UPDATE rooms SET available_rooms = available_rooms - 1 WHERE id = $1`, [booking.room_id]);
    }
    const updated = await getOne('UPDATE bookings SET status = $1 WHERE id = $2 RETURNING *', [status, id]);
    res.json({ booking: updated });
  } catch (e) { next(e); }
});

module.exports = router;
