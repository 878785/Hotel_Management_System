// Hotel Discovery & Direct Booking — Express server
require('dotenv').config();
const express = require('express');
const cors = require('cors');
const path = require('path');
const { migrate } = require('./db/migrate');
const { query } = require('./db');

const app = express();

app.use(cors({ origin: process.env.CLIENT_ORIGIN ? process.env.CLIENT_ORIGIN.split(',') : true }));
app.use(express.json({ limit: '1mb' }));

// serve uploaded room photos
app.use('/uploads', express.static(path.join(__dirname, '..', 'uploads')));

// routes
app.use('/api/auth', require('./routes/auth'));
app.use('/api/hotels', require('./routes/hotels'));
app.use('/api', require('./routes/rooms')); // /api/hotels/:hotelId/rooms, /api/rooms/:roomId/photos
app.use('/api/bookings', require('./routes/bookings'));

app.get('/api/health', (req, res) => res.json({ ok: true, ts: Date.now() }));

// DB connectivity check (useful on Render to debug DATABASE_URL)
app.get('/api/health/db', async (req, res) => {
  try {
    const r = await query('SELECT COUNT(*)::int AS hotels FROM hotels');
    res.json({ ok: true, hotels: r.rows[0].hotels });
  } catch (e) {
    res.status(500).json({ ok: false, error: e.message });
  }
});

// 404
app.use((req, res) => res.status(404).json({ error: 'Not found' }));

// error handler
app.use((err, req, res, next) => {
  console.error(err);
  if (err.name === 'MulterError') {
    return res.status(400).json({ error: `Upload error: ${err.message}` });
  }
  res.status(500).json({ error: err.message || 'Internal server error' });
});

const PORT = process.env.PORT || 5000;

// Auto-migrate on boot: create tables if missing, seed demo data if empty.
// Idempotent — safe on every deploy/restart (Render free tier restarts often).
migrate()
  .then(({ seeded }) => console.log(seeded ? '✔ DB migrated + seeded' : '✔ DB migrated (data present)'))
  .catch((e) => console.error('⚠ DB migrate failed (server still starts):', e.message))
  .finally(() => {
    app.listen(PORT, '0.0.0.0', () => {
      console.log(`✔ API server running on http://0.0.0.0:${PORT}`);
    });
  });
