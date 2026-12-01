# 🏨 RoomNear — Hotel Discovery & Direct Booking

A full-stack web app that connects travelers with nearby hotels **directly** — no middlemen/agents. Travelers search rooms by location, type, budget and guests; hotel owners list properties, upload real room photos, and receive bookings instantly.

## Tech Stack

| Layer    | Tech                                              |
|----------|---------------------------------------------------|
| Frontend | React 18 + Vite + React Router (responsive, mobile-first) |
| Backend  | Node.js + Express (REST, JWT auth, validation, Multer uploads) |
| Database | PostgreSQL (real SQL, FKs, transactions, Haversine distance) |

## Folder Structure

```
hotel-discovery/
├── backend/
│   ├── .env.example            # env template (DB creds, JWT secret, port)
│   ├── .env                    # local env (used by running app)
│   ├── package.json
│   ├── sql/
│   │   └── schema.sql          # CREATE TABLE scripts (all 5 tables + indexes)
│   ├── uploads/rooms/          # multipart photo uploads (served statically)
│   └── src/
│       ├── server.js           # Express bootstrap, CORS, static /uploads
│       ├── db.js               # pg connection pool + query helpers
│       ├── db/setup.js         # npm run db:setup → schema + demo seed
│       ├── middleware/auth.js  # JWT requireAuth / requireRole
│       └── routes/
│           ├── auth.js         # /api/auth/register|login|me|profile
│           ├── hotels.js       # /api/hotels, /nearby, /:id, /mine (Haversine)
│           ├── rooms.js        # /api/hotels/:id/rooms, /api/rooms/:id/photos
│           └── bookings.js     # /api/bookings, /my, /owner, /:id/status
└── frontend/
    ├── package.json
    ├── vite.config.js          # dev proxy /api + /uploads → :5000
    ├── index.html
    └── src/
        ├── main.jsx / App.jsx  # router + protected routes
        ├── api.js              # fetch wrapper with JWT
        ├── styles.css          # mobile-first responsive CSS
        ├── context/AuthContext.jsx
        ├── components/         # Navbar, Loading
        └── pages/              # Home, HotelDetail, Login, Register,
                                # MyBookings, Profile, OwnerDashboard,
                                # OwnerHotelForm, OwnerRooms, OwnerBookings
```

## Database Schema (PostgreSQL)

Tables: `users` → `hotels` → `rooms` → `room_photos`, and `bookings`
(all foreign keys with `ON DELETE CASCADE`; see `backend/sql/schema.sql`).

- **users**: id, name, phone (unique), email (unique, nullable), password_hash, role (`customer` | `owner`), created_at
- **hotels**: id, owner_id → users.id, hotel_name, address, city, latitude, longitude, contact_phone, description, created_at
- **rooms**: id, hotel_id → hotels.id, room_type (`General` | `1 AC` | `2 AC` | `3 AC`), price, max_guests, total_rooms, available_rooms
- **room_photos**: id, room_id → rooms.id, hotel_id → hotels.id, photo_url, caption, uploaded_at
- **bookings**: id, customer_id, hotel_id, room_id, snapshot of name/phone/guests/type, check_in_date, check_out_date, total_amount, status (`Pending` | `Confirmed` | `Cancelled`)

**Distance** uses the SQL Haversine formula (`6371 * acos(...)` over radians of
lat/lng) computed per row and returned as `distance_km`; `/api/hotels/nearby`
and `/api/hotels?lat=&lng=` sort ascending by it.

## Step-by-Step Setup & Run

### 0. Prerequisites
- Node.js ≥ 18, npm
- PostgreSQL ≥ 13 running locally

### 1. Database
```bash
sudo -u postgres psql -c "CREATE USER hotelapp WITH PASSWORD 'hotelapp123' CREATEDB;"
sudo -u postgres psql -c "CREATE DATABASE hoteldiscovery OWNER hotelapp;"
```

### 2. Backend
```bash
cd backend
cp .env.example .env          # edit DB credentials / JWT_SECRET if needed
npm install
npm run db:setup              # creates all tables + demo data
npm start                     # API on http://localhost:5000
```

### 3. Frontend
```bash
cd ../frontend
npm install
npm run dev                   # app on http://localhost:5173 (proxies /api → :5000)
```

Open **http://localhost:5173** in your browser (mobile or desktop).

### Demo accounts (seeded by `npm run db:setup`)
| Role     | Phone/Email        | Password    |
|----------|--------------------|-------------|
| Customer | 9876543210         | password123 |
| Owner    | 9811122233         | password123 |

## API Reference

| Method | Route | Auth | Description |
|--------|-------|------|-------------|
| POST | `/api/auth/register` | – | Register (name, phone, email?, password, role) |
| POST | `/api/auth/login` | – | Login with email **or** phone + password |
| GET | `/api/auth/me` | ✔ | Current user |
| PUT | `/api/auth/profile` | ✔ | Update name/phone |
| GET | `/api/hotels` | – | List + filters `city,q,room_type,max_price,guests,lat,lng` |
| GET | `/api/hotels/nearby` | – | Haversine-sorted `lat,lng` (+ radius/filters) |
| GET | `/api/hotels/mine` | owner | Owner's hotels |
| GET | `/api/hotels/:id` | – | Detail (rooms + photos + distance) |
| POST/PUT/DELETE | `/api/hotels[/:id]` | owner | Manage own hotel |
| GET/POST | `/api/hotels/:hotelId/rooms` | – / owner | List / add room category |
| PUT/DELETE | `/api/rooms/:roomId` | owner | Edit / delete room |
| GET | `/api/rooms/:roomId/photos` | – | List photos |
| POST | `/api/rooms/:roomId/photos` | owner | **multipart/form-data** upload (`photo` file) |
| POST | `/api/rooms/:roomId/photos/url` | owner | Add photo by URL |
| DELETE | `/api/rooms/:roomId/photos/:photoId` | owner | Delete photo |
| POST | `/api/bookings` | user | Create booking (transaction: insert + decrement availability) |
| GET | `/api/bookings/my` | user | Booking history |
| GET | `/api/bookings/owner` | owner | Bookings on owner's hotels |
| PATCH | `/api/bookings/:id/status` | owner | `Pending` / `Confirmed` / `Cancelled` |

## Key Behaviors
- **Near Me**: browser geolocation → nearest hotels first (Haversine in SQL).
- **Map links**: Google Maps search/directions built from lat/lng (or address fallback).
- **Availability**: booking decrements `available_rooms` inside a transaction; cancelling a booking restores it; status validation prevents double-release.
- **Uploads**: images ≤ 5 MB (JPEG/PNG/WEBP/GIF) stored in `backend/uploads/rooms/`, URL saved in `room_photos`.
- **Security**: bcrypt password hashes, JWT bearer auth, role guards, parameterized SQL, input validation.
