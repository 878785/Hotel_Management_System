// Auth routes: register, login, me
const express = require('express');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const { query, getOne } = require('../db');
const { requireAuth } = require('../middleware/auth');

const router = express.Router();

function signToken(user) {
  return jwt.sign(
    { sub: user.id, role: user.role, name: user.name },
    process.env.JWT_SECRET,
    { expiresIn: process.env.JWT_EXPIRES_IN || '7d' }
  );
}

function publicUser(u) {
  return { id: u.id, name: u.name, phone: u.phone, email: u.email, role: u.role };
}

function validPhone(p) {
  return /^[6-9]\d{9}$/.test(String(p || '').replace(/\D/g, '').slice(-10)) ||
         /^\+?\d{10,15}$/.test(String(p || ''));
}

// POST /api/auth/register
router.post('/register', async (req, res, next) => {
  try {
    const { name, phone, email, password, role } = req.body || {};
    if (!name || String(name).trim().length < 2) {
      return res.status(400).json({ error: 'Name is required (min 2 chars)' });
    }
    if (!phone || !validPhone(phone)) {
      return res.status(400).json({ error: 'Valid phone number is required' });
    }
    if (!password || String(password).length < 6) {
      return res.status(400).json({ error: 'Password must be at least 6 characters' });
    }
    const cleanRole = role === 'owner' ? 'owner' : 'customer';
    const cleanEmail = email && String(email).trim() ? String(email).trim().toLowerCase() : null;
    if (cleanEmail && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      return res.status(400).json({ error: 'Invalid email address' });
    }

    const existing = await getOne(
      'SELECT id FROM users WHERE phone = $1 OR (email IS NOT NULL AND email = $2)',
      [String(phone).trim(), cleanEmail]
    );
    if (existing) return res.status(409).json({ error: 'Phone or email already registered' });

    const hash = await bcrypt.hash(String(password), 10);
    const user = await getOne(
      `INSERT INTO users (name, phone, email, password_hash, role)
       VALUES ($1,$2,$3,$4,$5) RETURNING id, name, phone, email, role`,
      [String(name).trim(), String(phone).trim(), cleanEmail, hash, cleanRole]
    );
    res.status(201).json({ token: signToken(user), user: publicUser(user) });
  } catch (e) { next(e); }
});

// POST /api/auth/login  — accepts email OR phone
router.post('/login', async (req, res, next) => {
  try {
    const { identifier, password } = req.body || {};
    if (!identifier || !password) {
      return res.status(400).json({ error: 'Email/phone and password are required' });
    }
    const id = String(identifier).trim().toLowerCase();
    const user = await getOne(
      `SELECT * FROM users WHERE lower(email) = $1 OR phone = $2`,
      [id, String(identifier).trim()]
    );
    if (!user) return res.status(401).json({ error: 'Invalid credentials' });
    const ok = await bcrypt.compare(String(password), user.password_hash);
    if (!ok) return res.status(401).json({ error: 'Invalid credentials' });
    res.json({ token: signToken(user), user: publicUser(user) });
  } catch (e) { next(e); }
});

// GET /api/auth/me
router.get('/me', requireAuth, async (req, res, next) => {
  try {
    const user = await getOne(
      'SELECT id, name, phone, email, role FROM users WHERE id = $1',
      [req.user.id]
    );
    if (!user) return res.status(404).json({ error: 'User not found' });
    res.json({ user });
  } catch (e) { next(e); }
});

// PUT /api/auth/profile — update name/phone
router.put('/profile', requireAuth, async (req, res, next) => {
  try {
    const { name, phone } = req.body || {};
    if (!name || String(name).trim().length < 2) {
      return res.status(400).json({ error: 'Name is required (min 2 chars)' });
    }
    if (!phone || !validPhone(phone)) {
      return res.status(400).json({ error: 'Valid phone number is required' });
    }
    const user = await getOne(
      `UPDATE users SET name = $1, phone = $2 WHERE id = $3
       RETURNING id, name, phone, email, role`,
      [String(name).trim(), String(phone).trim(), req.user.id]
    );
    res.json({ user });
  } catch (e) { next(e); }
});

module.exports = router;
