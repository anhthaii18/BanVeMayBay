// database/init.js - Khởi tạo cơ sở dữ liệu SQLite
const Database = require('better-sqlite3');
const path = require('path');

const DB_PATH = path.join(__dirname, '..', 'banvemaybay.db');

let db;

/**
 * Lấy instance database (singleton pattern)
 */
function getDatabase() {
  if (!db) {
    db = new Database(DB_PATH);
    // Bật WAL mode để tăng hiệu suất
    db.pragma('journal_mode = WAL');
    // Bật foreign keys
    db.pragma('foreign_keys = ON');
  }
  return db;
}

/**
 * Khởi tạo tất cả các bảng trong cơ sở dữ liệu
 */
function initializeDatabase() {
  const db = getDatabase();

  // Bảng người dùng
  db.exec(`
    CREATE TABLE IF NOT EXISTS users (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      username TEXT UNIQUE NOT NULL,
      password_hash TEXT NOT NULL,
      full_name TEXT NOT NULL,
      email TEXT,
      phone TEXT,
      role TEXT NOT NULL DEFAULT 'customer' CHECK(role IN ('admin', 'customer')),
      status TEXT NOT NULL DEFAULT 'active' CHECK(status IN ('active', 'inactive')),
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP
    )
  `);

  // Bảng sân bay
  db.exec(`
    CREATE TABLE IF NOT EXISTS airports (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      code TEXT UNIQUE NOT NULL,
      name TEXT NOT NULL,
      city TEXT NOT NULL,
      country TEXT NOT NULL DEFAULT 'Việt Nam'
    )
  `);

  // Bảng hãng hàng không
  db.exec(`
    CREATE TABLE IF NOT EXISTS airlines (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      code TEXT UNIQUE NOT NULL,
      name TEXT NOT NULL,
      logo_url TEXT
    )
  `);

  // Bảng chuyến bay
  db.exec(`
    CREATE TABLE IF NOT EXISTS flights (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      flight_number TEXT NOT NULL,
      airline_id INTEGER NOT NULL,
      departure_airport_id INTEGER NOT NULL,
      arrival_airport_id INTEGER NOT NULL,
      departure_time DATETIME NOT NULL,
      arrival_time DATETIME NOT NULL,
      total_seats INTEGER NOT NULL,
      available_seats INTEGER NOT NULL,
      price INTEGER NOT NULL,
      seat_class_business_price INTEGER,
      seat_class_first_price INTEGER,
      status TEXT NOT NULL DEFAULT 'scheduled' CHECK(status IN ('scheduled', 'delayed', 'cancelled', 'completed')),
      FOREIGN KEY (airline_id) REFERENCES airlines(id),
      FOREIGN KEY (departure_airport_id) REFERENCES airports(id),
      FOREIGN KEY (arrival_airport_id) REFERENCES airports(id)
    )
  `);

  // Bảng đặt vé
  db.exec(`
    CREATE TABLE IF NOT EXISTS bookings (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      booking_code TEXT UNIQUE NOT NULL,
      user_id INTEGER NOT NULL,
      flight_id INTEGER NOT NULL,
      passenger_name TEXT NOT NULL,
      passenger_email TEXT,
      passenger_phone TEXT,
      passenger_id_number TEXT,
      seat_class TEXT NOT NULL DEFAULT 'economy' CHECK(seat_class IN ('economy', 'business', 'first')),
      total_price INTEGER NOT NULL,
      status TEXT NOT NULL DEFAULT 'pending' CHECK(status IN ('pending', 'confirmed', 'cancelled')),
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (user_id) REFERENCES users(id),
      FOREIGN KEY (flight_id) REFERENCES flights(id)
    )
  `);

  // Bảng thanh toán
  db.exec(`
    CREATE TABLE IF NOT EXISTS payments (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      booking_id INTEGER NOT NULL,
      amount INTEGER NOT NULL,
      method TEXT NOT NULL CHECK(method IN ('credit_card', 'bank_transfer', 'e_wallet')),
      status TEXT NOT NULL DEFAULT 'pending' CHECK(status IN ('pending', 'completed', 'failed')),
      transaction_id TEXT,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (booking_id) REFERENCES bookings(id)
    )
  `);

  console.log('✅ Đã khởi tạo cơ sở dữ liệu thành công!');
  return db;
}

module.exports = { getDatabase, initializeDatabase };
