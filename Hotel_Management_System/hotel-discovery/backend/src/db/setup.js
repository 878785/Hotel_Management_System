// Creates schema + demo seed data. Run: npm run db:setup
require('dotenv').config();
const fs = require('fs');
const path = require('path');
const bcrypt = require('bcryptjs');
const { pool, query } = async_placeholder();

async function main() {
  const schemaPath = path.join(__dirname, '..', '..', 'sql', 'schema.sql');
  const schema = fs.readFileSync(schemaPath, 'utf8');
  await query(schema);
  console.log('✔ Schema created');

  // Seed users
  const pwd = await bcrypt.hash('password123', 10);
  const users = [
    ['Rahul Sharma', '9876543210', 'rahul@example.com', 'customer'],
    ['Priya Verma', '9876501234', 'priya@example.com', 'customer'],
    ['Amit Patel (Owner)', '9811122233', 'amit@royalstay.com', 'owner'],
    ['Sunita Rao (Owner)', '9822233344', 'sunita@greentree.com', 'owner'],
  ];
  const userIds = {};
  for (const [name, phone, email, role] of users) {
    const r = await query(
      `INSERT INTO users (name, phone, email, password_hash, role)
       VALUES ($1,$2,$3,$4,$5) RETURNING id`,
      [name, phone, email, pwd, role]
    );
    userIds[role + phone] = r.rows[0].id;
  }
  console.log('✔ Users seeded (password: password123)');

  // Seed hotels (Faridabad / Delhi NCR coordinates)
  const hotelsData = [
    {
      ownerKey: 'owner9811122233',
      hotel_name: 'Royal Stay Inn',
      address: 'Sector 15, Near Neelam Bata Road',
      city: 'Faridabad',
      latitude: 28.4089, longitude: 77.3178,
      contact_phone: '9811122233',
      description: 'Budget-friendly rooms with AC and free Wi-Fi, 5 min from Faridabad metro.',
    },
    {
      ownerKey: 'owner9811122233',
      hotel_name: 'Royal Stay Express',
      address: 'Old Faridabad, Near Railway Station',
      city: 'Faridabad',
      latitude: 28.4106, longitude: 77.3250,
      contact_phone: '9811122234',
      description: 'Clean, compact rooms ideal for solo travellers and couples.',
    },
    {
      ownerKey: 'owner9822233344',
      hotel_name: 'Green Tree Residency',
      address: 'Sector 21C, Mathura Road',
      city: 'Faridabad',
      latitude: 28.4420, longitude: 77.3100,
      contact_phone: '9822233344',
      description: 'Family-friendly hotel with spacious 2/3 AC rooms and parking.',
    },
    {
      ownerKey: 'owner9822233344',
      hotel_name: 'Sarovar Portico Lite',
      address: 'Sector 12, Agra Canal Road',
      city: 'Faridabad',
      latitude: 28.4290, longitude: 77.3020,
      contact_phone: '9822233345',
      description: 'Modern rooms, 24x7 front desk, near shopping districts.',
    },
    {
      ownerKey: 'owner9811122233',
      hotel_name: 'Delhi Gateway Hotel',
      address: 'Lajpat Nagar, South Delhi',
      city: 'New Delhi',
      latitude: 28.5677, longitude: 77.2433,
      contact_phone: '9811122235',
      description: 'Comfortable stay in the heart of South Delhi markets.',
    },
  ];
  const roomTemplate = [
    { room_type: 'General', price: 799, max_guests: 2, total: 6, avail: 5 },
    { room_type: '1 AC', price: 1199, max_guests: 2, total: 4, avail: 3 },
    { room_type: '2 AC', price: 1699, max_guests: 4, total: 3, avail: 2 },
    { room_type: '3 AC', price: 2299, max_guests: 6, total: 2, avail: 2 },
  ];
  // placeholder photos (stable public image URLs; owners can replace with uploads)
  const photoPool = [
    'https://images.unsplash.com/photo-1566073771259-6a8506099945?w=800',
    'https://images.unsplash.com/photo-1631049307264-da0ec9d70304?w=800',
    'https://images.unsplash.com/photo-1611892440504-42a792e24d32?w=800',
    'https://images.unsplash.com/photo-1590490360182-c33d57733427?w=800',
    'https://images.unsplash.com/photo-1582719478250-c89cae4dc85b?w=800',
    'https://images.unsplash.com/photo-1595576508898-0df5d8a4e08f?w=800',
    'https://images.unsplash.com/photo-1578683010236-d716f9a3f461?w=800',
    'https://images.unsplash.com/photo-1596394516093-501ba68a0ba6?w=800',
  ];

  let photoIdx = 0;
  for (const h of hotelsData) {
    const ownerRes = await query(
      `SELECT id FROM users WHERE role='owner' AND phone = $1`,
      [h.ownerKey.replace('owner', '')]
    );
    const ownerId = ownerRes.rows[0].id;
    const hRes = await query(
      `INSERT INTO hotels (owner_id, hotel_name, address, city, latitude, longitude, contact_phone, description)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8) RETURNING id`,
      [ownerId, h.hotel_name, h.address, h.city, h.latitude, h.longitude, h.contact_phone, h.description]
    );
    const hotelId = hRes.rows[0].id;
    for (const rt of roomTemplate) {
      // vary price a bit per hotel
      const priceJitter = (hotelId % 3) * 50;
      const rRes = await query(
        `INSERT INTO rooms (hotel_id, room_type, price, max_guests, total_rooms, available_rooms)
         VALUES ($1,$2,$3,$4,$5,$6) RETURNING id`,
        [hotelId, rt.room_type, rt.price + priceJitter, rt.max_guests, rt.total, rt.avail]
      );
      const roomId = rRes.rows[0].id;
      // 2 photos per room
      for (let i = 0; i < 2; i++) {
        const url = photoPool[photoIdx % photoPool.length];
        photoIdx++;
        await query(
          `INSERT INTO room_photos (room_id, hotel_id, photo_url, caption)
           VALUES ($1,$2,$3,$4)`,
          [roomId, hotelId, url, `${rt.room_type} room photo ${i + 1}`]
        );
      }
    }
  }
  console.log('✔ Hotels, rooms & photos seeded');
  console.log('✔ Demo accounts — customer: 9876543210 / password123 | owner: 9811122233 / password123');
  await pool.end();
}

function async_placeholder() {
  // require here to avoid circular confusion
  return require('../db.js');
}

main().catch((e) => {
  console.error('DB setup failed:', e);
  process.exit(1);
});
