// PostgreSQL connection pool
require('dotenv').config();
const { Pool } = require('pg');

const pool = new Pool({
  host: process.env.DB_HOST || 'localhost',
  port: parseInt(process.env.DB_PORT || '5432', 10),
  database: process.env.DB_NAME || 'hoteldiscovery',
  user: process.env.DB_USER || 'hotelapp',
  password: process.env.DB_PASSWORD || 'hotelapp123',
  max: 10,
  idleTimeoutMillis: 30000,
});

pool.on('error', (err) => {
  console.error('Unexpected PG pool error:', err);
});

// query helper
async function query(text, params) {
  return pool.query(text, params);
}

// get a single row
async function getOne(text, params) {
  const res = await pool.query(text, params);
  return res.rows[0] || null;
}

module.exports = { pool, query, getOne };
