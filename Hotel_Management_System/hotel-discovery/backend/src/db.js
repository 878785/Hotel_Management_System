// PostgreSQL connection pool — supports DATABASE_URL (Render/Neon/Supabase) or individual DB_* vars
require('dotenv').config();
const { Pool } = require('pg');

function buildConfig() {
  if (process.env.DATABASE_URL) {
    // Managed Postgres (Render, Neon, Supabase…) — always use TLS.
    // Strip any sslmode=… from the URL: pg v9 treats sslmode=require as
    // verify-full which fails on Supabase's pooler certs; we control TLS
    // explicitly via the ssl object below (encrypt, don't verify hostname).
    const url = new URL(process.env.DATABASE_URL);
    url.searchParams.delete('sslmode');
    return {
      connectionString: url.toString(),
      ssl: process.env.DB_SSL === 'false'
        ? false
        : { rejectUnauthorized: process.env.DB_SSL_REJECT_UNAUTHORIZED === 'true' },
      max: 10,
      idleTimeoutMillis: 30000,
      connectionTimeoutMillis: 15000,
    };
  }
  return {
    host: process.env.DB_HOST || 'localhost',
    port: parseInt(process.env.DB_PORT || '5432', 10),
    database: process.env.DB_NAME || 'hoteldiscovery',
    user: process.env.DB_USER || 'hotelapp',
    password: process.env.DB_PASSWORD || 'hotelapp123',
    max: 10,
    idleTimeoutMillis: 30000,
  };
}

const pool = new Pool(buildConfig());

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
