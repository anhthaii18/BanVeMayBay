// routes/bookings.js - Quản lý đặt vé
const express = require('express');
const router = express.Router();
const { getDatabase } = require('../database/init');
const { verifyToken, isAdmin } = require('../middleware/auth');

/**
 * Tạo mã đặt vé ngẫu nhiên dạng BK-XXXXXX
 */
function generateBookingCode() {
  const chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789';
  let code = 'BK-';
  for (let i = 0; i < 6; i++) {
    code += chars.charAt(Math.floor(Math.random() * chars.length));
  }
  return code;
}

/**
 * Tạo mã đặt vé duy nhất (kiểm tra trùng lặp)
 */
function generateUniqueBookingCode(db) {
  let code;
  let exists;
  do {
    code = generateBookingCode();
    exists = db.prepare('SELECT id FROM bookings WHERE booking_code = ?').get(code);
  } while (exists);
  return code;
}

/**
 * Query cơ bản để lấy thông tin booking kèm flight details
 */
const BOOKING_SELECT_SQL = `
  SELECT b.*,
    f.flight_number, f.departure_time, f.arrival_time, f.price AS flight_price,
    al.code AS airline_code, al.name AS airline_name,
    dep.code AS departure_airport_code, dep.name AS departure_airport_name, dep.city AS departure_city,
    arr.code AS arrival_airport_code, arr.name AS arrival_airport_name, arr.city AS arrival_city
  FROM bookings b
  JOIN flights f ON b.flight_id = f.id
  JOIN airlines al ON f.airline_id = al.id
  JOIN airports dep ON f.departure_airport_id = dep.id
  JOIN airports arr ON f.arrival_airport_id = arr.id
`;

/**
 * GET /api/bookings
 * Lấy danh sách đặt vé
 * Admin: xem tất cả, Customer: chỉ xem của mình
 */
router.get('/', verifyToken, (req, res) => {
  try {
    const db = getDatabase();
    let bookings;

    if (req.user.role === 'admin') {
      bookings = db.prepare(BOOKING_SELECT_SQL + ' ORDER BY b.created_at DESC').all();
    } else {
      bookings = db.prepare(BOOKING_SELECT_SQL + ' WHERE b.user_id = ? ORDER BY b.created_at DESC').all(req.user.id);
    }

    res.json({ bookings, total: bookings.length });
  } catch (err) {
    console.error('Lỗi lấy danh sách đặt vé:', err);
    res.status(500).json({ error: 'Lỗi hệ thống' });
  }
});

/**
 * GET /api/bookings/:id
 * Lấy chi tiết đặt vé theo ID
 */
router.get('/:id', verifyToken, (req, res) => {
  try {
    const db = getDatabase();
    const booking = db.prepare(BOOKING_SELECT_SQL + ' WHERE b.id = ?').get(req.params.id);

    if (!booking) {
      return res.status(404).json({ error: 'Không tìm thấy đặt vé' });
    }

    // Customer chỉ được xem đặt vé của mình
    if (req.user.role !== 'admin' && booking.user_id !== req.user.id) {
      return res.status(403).json({ error: 'Bạn không có quyền xem đặt vé này' });
    }

    // Lấy thông tin thanh toán liên quan
    const payments = db.prepare('SELECT * FROM payments WHERE booking_id = ? ORDER BY created_at DESC').all(booking.id);

    res.json({ booking, payments });
  } catch (err) {
    console.error('Lỗi lấy chi tiết đặt vé:', err);
    res.status(500).json({ error: 'Lỗi hệ thống' });
  }
});

/**
 * GET /api/bookings/code/:code
 * Tra cứu đặt vé theo mã booking
 */
router.get('/code/:code', verifyToken, (req, res) => {
  try {
    const db = getDatabase();
    const booking = db.prepare(BOOKING_SELECT_SQL + ' WHERE b.booking_code = ?').get(req.params.code);

    if (!booking) {
      return res.status(404).json({ error: 'Không tìm thấy đặt vé với mã này' });
    }

    // Customer chỉ được xem đặt vé của mình
    if (req.user.role !== 'admin' && booking.user_id !== req.user.id) {
      return res.status(403).json({ error: 'Bạn không có quyền xem đặt vé này' });
    }

    const payments = db.prepare('SELECT * FROM payments WHERE booking_id = ? ORDER BY created_at DESC').all(booking.id);

    res.json({ booking, payments });
  } catch (err) {
    console.error('Lỗi tra cứu đặt vé:', err);
    res.status(500).json({ error: 'Lỗi hệ thống' });
  }
});

/**
 * POST /api/bookings
 * Tạo đặt vé mới
 */
router.post('/', verifyToken, (req, res) => {
  try {
    const db = getDatabase();
    const {
      flight_id, passenger_name, passenger_email,
      passenger_phone, passenger_id_number, seat_class
    } = req.body;

    // Kiểm tra dữ liệu bắt buộc
    if (!flight_id || !passenger_name || !passenger_id_number) {
      return res.status(400).json({ error: 'Vui lòng nhập đầy đủ thông tin hành khách (tên, số CCCD/CMND)' });
    }

    // Kiểm tra chuyến bay
    const flight = db.prepare('SELECT * FROM flights WHERE id = ?').get(flight_id);
    if (!flight) {
      return res.status(404).json({ error: 'Không tìm thấy chuyến bay' });
    }

    if (flight.status === 'cancelled') {
      return res.status(400).json({ error: 'Chuyến bay đã bị hủy' });
    }

    if (flight.status === 'completed') {
      return res.status(400).json({ error: 'Chuyến bay đã hoàn thành' });
    }

    if (flight.available_seats <= 0) {
      return res.status(400).json({ error: 'Chuyến bay đã hết chỗ' });
    }

    // Tính giá vé theo hạng ghế
    const selectedClass = seat_class || 'economy';
    let totalPrice;
    switch (selectedClass) {
      case 'business':
        totalPrice = flight.seat_class_business_price || Math.round(flight.price * 2);
        break;
      case 'first':
        totalPrice = flight.seat_class_first_price || Math.round(flight.price * 3.5);
        break;
      default:
        totalPrice = flight.price;
    }

    // Tạo mã đặt vé duy nhất
    const bookingCode = generateUniqueBookingCode(db);

    // Sử dụng transaction để đảm bảo tính nhất quán
    const createBooking = db.transaction(() => {
      // Tạo booking
      const result = db.prepare(`
        INSERT INTO bookings (booking_code, user_id, flight_id, passenger_name, passenger_email,
          passenger_phone, passenger_id_number, seat_class, total_price, status)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 'pending')
      `).run(
        bookingCode, req.user.id, flight_id, passenger_name,
        passenger_email || null, passenger_phone || null,
        passenger_id_number, selectedClass, totalPrice
      );

      // Giảm số ghế trống
      db.prepare('UPDATE flights SET available_seats = available_seats - 1 WHERE id = ?').run(flight_id);

      return result.lastInsertRowid;
    });

    const bookingId = createBooking();

    // Lấy thông tin booking vừa tạo
    const booking = db.prepare(BOOKING_SELECT_SQL + ' WHERE b.id = ?').get(bookingId);

    res.status(201).json({
      message: 'Đặt vé thành công',
      booking
    });
  } catch (err) {
    console.error('Lỗi đặt vé:', err);
    res.status(500).json({ error: 'Lỗi hệ thống khi đặt vé' });
  }
});

/**
 * PUT /api/bookings/:id/cancel
 * Hủy đặt vé
 */
router.put('/:id/cancel', verifyToken, (req, res) => {
  try {
    const db = getDatabase();
    const bookingId = req.params.id;

    const booking = db.prepare('SELECT * FROM bookings WHERE id = ?').get(bookingId);
    if (!booking) {
      return res.status(404).json({ error: 'Không tìm thấy đặt vé' });
    }

    // Customer chỉ được hủy đặt vé của mình
    if (req.user.role !== 'admin' && booking.user_id !== req.user.id) {
      return res.status(403).json({ error: 'Bạn không có quyền hủy đặt vé này' });
    }

    if (booking.status === 'cancelled') {
      return res.status(400).json({ error: 'Đặt vé này đã được hủy trước đó' });
    }

    // Sử dụng transaction
    const cancelBooking = db.transaction(() => {
      // Cập nhật trạng thái booking
      db.prepare("UPDATE bookings SET status = 'cancelled' WHERE id = ?").run(bookingId);

      // Tăng lại số ghế trống
      db.prepare('UPDATE flights SET available_seats = available_seats + 1 WHERE id = ?').run(booking.flight_id);
    });

    cancelBooking();

    const updatedBooking = db.prepare(BOOKING_SELECT_SQL + ' WHERE b.id = ?').get(bookingId);

    res.json({
      message: 'Hủy đặt vé thành công',
      booking: updatedBooking
    });
  } catch (err) {
    console.error('Lỗi hủy đặt vé:', err);
    res.status(500).json({ error: 'Lỗi hệ thống khi hủy đặt vé' });
  }
});

/**
 * PUT /api/bookings/:id/status
 * Cập nhật trạng thái đặt vé (chỉ admin)
 */
router.put('/:id/status', verifyToken, isAdmin, (req, res) => {
  try {
    const db = getDatabase();
    const bookingId = req.params.id;
    const { status } = req.body;

    if (!status || !['pending', 'confirmed', 'cancelled'].includes(status)) {
      return res.status(400).json({ error: 'Trạng thái không hợp lệ. Phải là: pending, confirmed, cancelled' });
    }

    const booking = db.prepare('SELECT * FROM bookings WHERE id = ?').get(bookingId);
    if (!booking) {
      return res.status(404).json({ error: 'Không tìm thấy đặt vé' });
    }

    // Xử lý logic ghế khi thay đổi trạng thái
    const updateStatus = db.transaction(() => {
      // Nếu đang chuyển sang cancelled và trước đó chưa cancelled
      if (status === 'cancelled' && booking.status !== 'cancelled') {
        db.prepare('UPDATE flights SET available_seats = available_seats + 1 WHERE id = ?').run(booking.flight_id);
      }
      // Nếu đang chuyển từ cancelled sang trạng thái khác
      if (booking.status === 'cancelled' && status !== 'cancelled') {
        const flight = db.prepare('SELECT available_seats FROM flights WHERE id = ?').get(booking.flight_id);
        if (flight.available_seats <= 0) {
          throw new Error('Chuyến bay đã hết chỗ, không thể khôi phục đặt vé');
        }
        db.prepare('UPDATE flights SET available_seats = available_seats - 1 WHERE id = ?').run(booking.flight_id);
      }

      db.prepare('UPDATE bookings SET status = ? WHERE id = ?').run(status, bookingId);
    });

    try {
      updateStatus();
    } catch (txnErr) {
      return res.status(400).json({ error: txnErr.message });
    }

    const updatedBooking = db.prepare(BOOKING_SELECT_SQL + ' WHERE b.id = ?').get(bookingId);

    res.json({
      message: 'Cập nhật trạng thái đặt vé thành công',
      booking: updatedBooking
    });
  } catch (err) {
    console.error('Lỗi cập nhật trạng thái đặt vé:', err);
    res.status(500).json({ error: 'Lỗi hệ thống' });
  }
});

module.exports = router;
