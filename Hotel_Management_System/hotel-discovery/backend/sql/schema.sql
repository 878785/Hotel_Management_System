-- ============================================================
-- Hotel Discovery & Direct Booking - PostgreSQL Schema
-- Idempotent: safe to run multiple times (CREATE TABLE IF NOT EXISTS)
-- Local dev fresh reset:  npm run db:setup   (drops + recreates + seeds)
-- Production migrate:     npm run db:migrate (creates if missing, seeds if empty)
-- Also runs automatically on server boot.
-- ============================================================

-- 1. Users (customers & hotel owners)
CREATE TABLE IF NOT EXISTS users (
    id            SERIAL PRIMARY KEY,
    name          VARCHAR(100) NOT NULL,
    phone         VARCHAR(20)  NOT NULL UNIQUE,
    email         VARCHAR(150) UNIQUE,
    password_hash VARCHAR(255) NOT NULL,
    role          VARCHAR(10)  NOT NULL DEFAULT 'customer'
                  CHECK (role IN ('customer', 'owner')),
    created_at    TIMESTAMP    NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- 2. Hotels (registered by owners)
CREATE TABLE IF NOT EXISTS hotels (
    id            SERIAL PRIMARY KEY,
    owner_id      INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    hotel_name    VARCHAR(150) NOT NULL,
    address       TEXT NOT NULL,
    city          VARCHAR(100) NOT NULL,
    latitude      DOUBLE PRECISION,
    longitude     DOUBLE PRECISION,
    contact_phone VARCHAR(20) NOT NULL,
    description   TEXT,
    created_at    TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_hotels_city ON hotels(city);
CREATE INDEX IF NOT EXISTS idx_hotels_coords ON hotels(latitude, longitude);

-- 3. Rooms (categories within a hotel)
CREATE TABLE IF NOT EXISTS rooms (
    id              SERIAL PRIMARY KEY,
    hotel_id        INTEGER NOT NULL REFERENCES hotels(id) ON DELETE CASCADE,
    room_type       VARCHAR(20) NOT NULL
                    CHECK (room_type IN ('General', '1 AC', '2 AC', '3 AC')),
    price           NUMERIC(10,2) NOT NULL CHECK (price >= 0),
    max_guests      INTEGER NOT NULL DEFAULT 2 CHECK (max_guests > 0),
    total_rooms     INTEGER NOT NULL DEFAULT 1 CHECK (total_rooms >= 0),
    available_rooms INTEGER NOT NULL DEFAULT 1 CHECK (available_rooms >= 0),
    created_at      TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_rooms_hotel ON rooms(hotel_id);
CREATE INDEX IF NOT EXISTS idx_rooms_type ON rooms(room_type);

-- 4. Room Photos
CREATE TABLE IF NOT EXISTS room_photos (
    id          SERIAL PRIMARY KEY,
    room_id     INTEGER NOT NULL REFERENCES rooms(id) ON DELETE CASCADE,
    hotel_id    INTEGER NOT NULL REFERENCES hotels(id) ON DELETE CASCADE,
    photo_url   VARCHAR(500) NOT NULL,
    caption     VARCHAR(255),
    uploaded_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_photos_room ON room_photos(room_id);
CREATE INDEX IF NOT EXISTS idx_photos_hotel ON room_photos(hotel_id);

-- 5. Bookings
CREATE TABLE IF NOT EXISTS bookings (
    id             SERIAL PRIMARY KEY,
    customer_id    INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    hotel_id       INTEGER NOT NULL REFERENCES hotels(id) ON DELETE CASCADE,
    room_id        INTEGER NOT NULL REFERENCES rooms(id) ON DELETE CASCADE,
    customer_name  VARCHAR(100) NOT NULL,
    customer_phone VARCHAR(20)  NOT NULL,
    guest_count    INTEGER NOT NULL CHECK (guest_count > 0),
    room_type      VARCHAR(20) NOT NULL,
    check_in_date  DATE NOT NULL,
    check_out_date DATE NOT NULL,
    total_amount   NUMERIC(10,2) NOT NULL CHECK (total_amount >= 0),
    status         VARCHAR(12) NOT NULL DEFAULT 'Pending'
                   CHECK (status IN ('Pending', 'Confirmed', 'Cancelled')),
    created_at     TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT chk_dates CHECK (check_out_date > check_in_date)
);

CREATE INDEX IF NOT EXISTS idx_bookings_customer ON bookings(customer_id);
CREATE INDEX IF NOT EXISTS idx_bookings_hotel ON bookings(hotel_id);
CREATE INDEX IF NOT EXISTS idx_bookings_status ON bookings(status);
