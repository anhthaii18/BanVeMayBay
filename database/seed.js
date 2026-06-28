// database/seed.js - Tạo dữ liệu mẫu cho hệ thống
const { initializeDatabase, getDatabase } = require('./init');
const bcrypt = require('bcryptjs');

// Khởi tạo database trước
initializeDatabase();
const db = getDatabase();

console.log('🌱 Bắt đầu tạo dữ liệu mẫu...');

// Xóa dữ liệu cũ (theo thứ tự để tránh lỗi foreign key)
db.exec('DELETE FROM payments');
db.exec('DELETE FROM bookings');
db.exec('DELETE FROM flights');
db.exec('DELETE FROM airlines');
db.exec('DELETE FROM airports');
db.exec('DELETE FROM users');

// ========== TẠO NGƯỜI DÙNG ==========
const passwordHashAdmin = bcrypt.hashSync('admin123', 10);
const passwordHashUser = bcrypt.hashSync('user123', 10);

const insertUser = db.prepare(`
  INSERT INTO users (username, password_hash, full_name, email, phone, role, status)
  VALUES (?, ?, ?, ?, ?, ?, 'active')
`);

insertUser.run('admin', passwordHashAdmin, 'Quản Trị Viên', 'admin@banvemaybay.vn', '0901234567', 'admin');
insertUser.run('user1', passwordHashUser, 'Nguyễn Văn A', 'nguyenvana@gmail.com', '0912345678', 'customer');
insertUser.run('user2', passwordHashUser, 'Trần Thị B', 'tranthib@gmail.com', '0923456789', 'customer');

console.log('✅ Đã tạo 3 tài khoản người dùng');

// ========== TẠO SÂN BAY ==========
const insertAirport = db.prepare(`
  INSERT INTO airports (code, name, city, country) VALUES (?, ?, ?, 'Việt Nam')
`);

const airports = [
  ['SGN', 'Tân Sơn Nhất', 'TP. Hồ Chí Minh'],
  ['HAN', 'Nội Bài', 'Hà Nội'],
  ['DAD', 'Đà Nẵng', 'Đà Nẵng'],
  ['CXR', 'Cam Ranh', 'Nha Trang'],
  ['PQC', 'Phú Quốc', 'Phú Quốc'],
  ['VDO', 'Vân Đồn', 'Quảng Ninh'],
  ['HPH', 'Cát Bi', 'Hải Phòng'],
  ['HUI', 'Phú Bài', 'Huế'],
  ['VII', 'Vinh', 'Nghệ An'],
  ['BMV', 'Buôn Ma Thuột', 'Đắk Lắk'],
  ['DLI', 'Liên Khương', 'Đà Lạt'],
  ['UIH', 'Phù Cát', 'Quy Nhơn']
];

const insertManyAirports = db.transaction(() => {
  for (const ap of airports) {
    insertAirport.run(ap[0], ap[1], ap[2]);
  }
});
insertManyAirports();

console.log('✅ Đã tạo 12 sân bay Việt Nam');

// ========== TẠO HÃNG HÀNG KHÔNG ==========
const insertAirline = db.prepare(`
  INSERT INTO airlines (code, name, logo_url) VALUES (?, ?, ?)
`);

const airlines = [
  ['VN', 'Vietnam Airlines', '/images/airlines/vn.png'],
  ['VJ', 'VietJet Air', '/images/airlines/vj.png'],
  ['QH', 'Bamboo Airways', '/images/airlines/qh.png'],
  ['BL', 'Pacific Airlines', '/images/airlines/bl.png'],
  ['VU', 'Vietravel Airlines', '/images/airlines/vu.png']
];

const insertManyAirlines = db.transaction(() => {
  for (const al of airlines) {
    insertAirline.run(al[0], al[1], al[2]);
  }
});
insertManyAirlines();

console.log('✅ Đã tạo 5 hãng hàng không');

// ========== TẠO CHUYẾN BAY ==========
// Lấy ID sân bay và hãng hàng không
const airportMap = {};
db.prepare('SELECT id, code FROM airports').all().forEach(a => { airportMap[a.code] = a.id; });

const airlineMap = {};
db.prepare('SELECT id, code FROM airlines').all().forEach(a => { airlineMap[a.code] = a.id; });

const insertFlight = db.prepare(`
  INSERT INTO flights (flight_number, airline_id, departure_airport_id, arrival_airport_id,
    departure_time, arrival_time, total_seats, available_seats, price,
    seat_class_business_price, seat_class_first_price, status)
  VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'scheduled')
`);

// Danh sách chuyến bay mẫu - tháng 7/2026
const flights = [
  // Vietnam Airlines
  { num: 'VN100', airline: 'VN', from: 'SGN', to: 'HAN', dep: '2026-07-01 06:00', arr: '2026-07-01 08:10', seats: 180, price: 2500000 },
  { num: 'VN101', airline: 'VN', from: 'HAN', to: 'SGN', dep: '2026-07-01 09:30', arr: '2026-07-01 11:40', seats: 180, price: 2500000 },
  { num: 'VN200', airline: 'VN', from: 'SGN', to: 'DAD', dep: '2026-07-02 07:00', arr: '2026-07-02 08:20', seats: 160, price: 1800000 },
  { num: 'VN201', airline: 'VN', from: 'DAD', to: 'SGN', dep: '2026-07-02 14:00', arr: '2026-07-02 15:20', seats: 160, price: 1800000 },
  { num: 'VN300', airline: 'VN', from: 'HAN', to: 'DAD', dep: '2026-07-03 08:00', arr: '2026-07-03 09:15', seats: 150, price: 1500000 },
  { num: 'VN400', airline: 'VN', from: 'SGN', to: 'CXR', dep: '2026-07-05 10:00', arr: '2026-07-05 11:00', seats: 150, price: 1200000 },
  { num: 'VN500', airline: 'VN', from: 'SGN', to: 'PQC', dep: '2026-07-06 06:30', arr: '2026-07-06 07:30', seats: 140, price: 1000000 },

  // VietJet Air
  { num: 'VJ100', airline: 'VJ', from: 'SGN', to: 'HAN', dep: '2026-07-01 05:30', arr: '2026-07-01 07:40', seats: 200, price: 1500000 },
  { num: 'VJ101', airline: 'VJ', from: 'HAN', to: 'SGN', dep: '2026-07-01 12:00', arr: '2026-07-01 14:10', seats: 200, price: 1500000 },
  { num: 'VJ200', airline: 'VJ', from: 'SGN', to: 'DAD', dep: '2026-07-03 11:00', arr: '2026-07-03 12:20', seats: 180, price: 900000 },
  { num: 'VJ300', airline: 'VJ', from: 'HAN', to: 'CXR', dep: '2026-07-04 08:30', arr: '2026-07-04 10:15', seats: 180, price: 1800000 },
  { num: 'VJ400', airline: 'VJ', from: 'SGN', to: 'DLI', dep: '2026-07-07 07:00', arr: '2026-07-07 07:50', seats: 180, price: 800000 },
  { num: 'VJ500', airline: 'VJ', from: 'HAN', to: 'PQC', dep: '2026-07-08 09:00', arr: '2026-07-08 11:30', seats: 200, price: 2200000 },

  // Bamboo Airways
  { num: 'QH100', airline: 'QH', from: 'SGN', to: 'HAN', dep: '2026-07-02 08:00', arr: '2026-07-02 10:10', seats: 160, price: 2000000 },
  { num: 'QH200', airline: 'QH', from: 'HAN', to: 'DAD', dep: '2026-07-04 13:00', arr: '2026-07-04 14:15', seats: 160, price: 1300000 },
  { num: 'QH300', airline: 'QH', from: 'SGN', to: 'UIH', dep: '2026-07-05 15:00', arr: '2026-07-05 16:15', seats: 140, price: 1400000 },
  { num: 'QH400', airline: 'QH', from: 'HAN', to: 'BMV', dep: '2026-07-09 07:30', arr: '2026-07-09 09:30', seats: 140, price: 1900000 },

  // Pacific Airlines
  { num: 'BL100', airline: 'BL', from: 'SGN', to: 'HAN', dep: '2026-07-03 14:00', arr: '2026-07-03 16:10', seats: 180, price: 1200000 },
  { num: 'BL200', airline: 'BL', from: 'SGN', to: 'VII', dep: '2026-07-06 10:00', arr: '2026-07-06 11:40', seats: 160, price: 1600000 },
  { num: 'BL300', airline: 'BL', from: 'SGN', to: 'HPH', dep: '2026-07-10 08:00', arr: '2026-07-10 10:15', seats: 160, price: 2100000 },

  // Vietravel Airlines
  { num: 'VU100', airline: 'VU', from: 'SGN', to: 'HAN', dep: '2026-07-04 16:00', arr: '2026-07-04 18:10', seats: 160, price: 1800000 },
  { num: 'VU200', airline: 'VU', from: 'SGN', to: 'HUI', dep: '2026-07-07 09:00', arr: '2026-07-07 10:20', seats: 150, price: 1100000 },
  { num: 'VU300', airline: 'VU', from: 'HAN', to: 'DLI', dep: '2026-07-11 07:00', arr: '2026-07-11 09:00', seats: 150, price: 2300000 },
  { num: 'VU400', airline: 'VU', from: 'DAD', to: 'SGN', dep: '2026-07-12 18:00', arr: '2026-07-12 19:20', seats: 150, price: 1700000 },
];

const insertManyFlights = db.transaction(() => {
  for (const f of flights) {
    const businessPrice = Math.round(f.price * 2);
    const firstPrice = Math.round(f.price * 3.5);
    insertFlight.run(
      f.num,
      airlineMap[f.airline],
      airportMap[f.from],
      airportMap[f.to],
      f.dep,
      f.arr,
      f.seats,
      f.seats, // available_seats = total_seats khi mới tạo
      f.price,
      businessPrice,
      firstPrice
    );
  }
});
insertManyFlights();

console.log(`✅ Đã tạo ${flights.length} chuyến bay`);

// ========== TẠO ĐẶT VÉ MẪU ==========
const insertBooking = db.prepare(`
  INSERT INTO bookings (booking_code, user_id, flight_id, passenger_name, passenger_email,
    passenger_phone, passenger_id_number, seat_class, total_price, status, created_at)
  VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
`);

const updateSeats = db.prepare('UPDATE flights SET available_seats = available_seats - 1 WHERE id = ?');

const sampleBookings = [
  { code: 'BK-A1B2C3', userId: 2, flightId: 1, name: 'Nguyễn Văn A', email: 'nguyenvana@gmail.com', phone: '0912345678', idNum: '079123456789', seatClass: 'economy', price: 2500000, status: 'confirmed', date: '2026-06-25 10:00:00' },
  { code: 'BK-D4E5F6', userId: 2, flightId: 8, name: 'Nguyễn Văn A', email: 'nguyenvana@gmail.com', phone: '0912345678', idNum: '079123456789', seatClass: 'business', price: 3000000, status: 'pending', date: '2026-06-26 14:30:00' },
  { code: 'BK-G7H8I9', userId: 3, flightId: 3, name: 'Trần Thị B', email: 'tranthib@gmail.com', phone: '0923456789', idNum: '079987654321', seatClass: 'economy', price: 1800000, status: 'confirmed', date: '2026-06-26 09:15:00' },
  { code: 'BK-J1K2L3', userId: 3, flightId: 14, name: 'Trần Thị B', email: 'tranthib@gmail.com', phone: '0923456789', idNum: '079987654321', seatClass: 'first', price: 7000000, status: 'confirmed', date: '2026-06-27 16:00:00' },
  { code: 'BK-M4N5O6', userId: 2, flightId: 7, name: 'Nguyễn Văn A', email: 'nguyenvana@gmail.com', phone: '0912345678', idNum: '079123456789', seatClass: 'economy', price: 1000000, status: 'cancelled', date: '2026-06-24 08:00:00' },
];

const insertManyBookings = db.transaction(() => {
  for (const b of sampleBookings) {
    insertBooking.run(b.code, b.userId, b.flightId, b.name, b.email, b.phone, b.idNum, b.seatClass, b.price, b.status, b.date);
    if (b.status !== 'cancelled') {
      updateSeats.run(b.flightId);
    }
  }
});
insertManyBookings();

console.log(`✅ Đã tạo ${sampleBookings.length} đặt vé mẫu`);

// ========== TẠO THANH TOÁN MẪU ==========
const insertPayment = db.prepare(`
  INSERT INTO payments (booking_id, amount, method, status, transaction_id, created_at)
  VALUES (?, ?, ?, ?, ?, ?)
`);

const samplePayments = [
  { bookingId: 1, amount: 2500000, method: 'credit_card', status: 'completed', txnId: 'TXN-001-20260625', date: '2026-06-25 10:05:00' },
  { bookingId: 3, amount: 1800000, method: 'bank_transfer', status: 'completed', txnId: 'TXN-002-20260626', date: '2026-06-26 09:20:00' },
  { bookingId: 4, amount: 7000000, method: 'e_wallet', status: 'completed', txnId: 'TXN-003-20260627', date: '2026-06-27 16:05:00' },
  { bookingId: 2, amount: 3000000, method: 'credit_card', status: 'pending', txnId: 'TXN-004-20260626', date: '2026-06-26 14:35:00' },
];

const insertManyPayments = db.transaction(() => {
  for (const p of samplePayments) {
    insertPayment.run(p.bookingId, p.amount, p.method, p.status, p.txnId, p.date);
  }
});
insertManyPayments();

console.log(`✅ Đã tạo ${samplePayments.length} thanh toán mẫu`);

console.log('\n🎉 Hoàn tất tạo dữ liệu mẫu!');
console.log('-----------------------------------');
console.log('Tài khoản Admin: admin / admin123');
console.log('Tài khoản User1: user1 / user123');
console.log('Tài khoản User2: user2 / user123');
console.log('-----------------------------------');
