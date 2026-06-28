// routes/flights.js - Quản lý chuyến bay
const express = require('express');
const router = express.Router();
const { getDatabase } = require('../database/init');
const { verifyToken, isAdmin, optionalAuth } = require('../middleware/auth');

/**
 * GET /api/flights
 * Lấy danh sách chuyến bay (có thể lọc)
 * Query params: departure, arrival, date, status
 */
router.get('/', (req, res) => {
  try {
    const db = getDatabase();
    const { departure, arrival, date, status } = req.query;

    let sql = `
      SELECT f.*,
        al.code AS airline_code, al.name AS airline_name, al.logo_url AS airline_logo,
        dep.code AS departure_airport_code, dep.name AS departure_airport_name, dep.city AS departure_city,
        arr.code AS arrival_airport_code, arr.name AS arrival_airport_name, arr.city AS arrival_city
      FROM flights f
      JOIN airlines al ON f.airline_id = al.id
      JOIN airports dep ON f.departure_airport_id = dep.id
      JOIN airports arr ON f.arrival_airport_id = arr.id
      WHERE 1=1
    `;
    const params = [];

    if (departure) {
      sql += ' AND (dep.code = ? OR dep.city LIKE ?)';
      params.push(departure, `%${departure}%`);
    }

    if (arrival) {
      sql += ' AND (arr.code = ? OR arr.city LIKE ?)';
      params.push(arrival, `%${arrival}%`);
    }

    if (date) {
      sql += ' AND DATE(f.departure_time) = ?';
      params.push(date);
    }

    if (status) {
      sql += ' AND f.status = ?';
      params.push(status);
    }

    sql += ' ORDER BY f.departure_time ASC';

    const flights = db.prepare(sql).all(...params);
    res.json({ flights, total: flights.length });
  } catch (err) {
    console.error('Lỗi lấy danh sách chuyến bay:', err);
    res.status(500).json({ error: 'Lỗi hệ thống' });
  }
});

/**
 * GET /api/flights/:id
 * Lấy chi tiết chuyến bay theo ID
 */
router.get('/:id', (req, res) => {
  try {
    const db = getDatabase();
    const flight = db.prepare(`
      SELECT f.*,
        al.code AS airline_code, al.name AS airline_name, al.logo_url AS airline_logo,
        dep.code AS departure_airport_code, dep.name AS departure_airport_name, dep.city AS departure_city,
        arr.code AS arrival_airport_code, arr.name AS arrival_airport_name, arr.city AS arrival_city
      FROM flights f
      JOIN airlines al ON f.airline_id = al.id
      JOIN airports dep ON f.departure_airport_id = dep.id
      JOIN airports arr ON f.arrival_airport_id = arr.id
      WHERE f.id = ?
    `).get(req.params.id);

    if (!flight) {
      return res.status(404).json({ error: 'Không tìm thấy chuyến bay' });
    }

    res.json({ flight });
  } catch (err) {
    console.error('Lỗi lấy chi tiết chuyến bay:', err);
    res.status(500).json({ error: 'Lỗi hệ thống' });
  }
});

/**
 * POST /api/flights
 * Tạo chuyến bay mới (chỉ admin)
 */
router.post('/', verifyToken, isAdmin, (req, res) => {
  try {
    const db = getDatabase();
    const {
      flight_number, airline_id, departure_airport_id, arrival_airport_id,
      departure_time, arrival_time, total_seats, price,
      seat_class_business_price, seat_class_first_price, status
    } = req.body;

    // Kiểm tra dữ liệu bắt buộc
    if (!flight_number || !airline_id || !departure_airport_id || !arrival_airport_id ||
        !departure_time || !arrival_time || !total_seats || !price) {
      return res.status(400).json({ error: 'Thiếu thông tin bắt buộc cho chuyến bay' });
    }

    // Kiểm tra airline tồn tại
    const airline = db.prepare('SELECT id FROM airlines WHERE id = ?').get(airline_id);
    if (!airline) {
      return res.status(400).json({ error: 'Hãng hàng không không tồn tại' });
    }

    // Kiểm tra sân bay tồn tại
    const depAirport = db.prepare('SELECT id FROM airports WHERE id = ?').get(departure_airport_id);
    const arrAirport = db.prepare('SELECT id FROM airports WHERE id = ?').get(arrival_airport_id);
    if (!depAirport || !arrAirport) {
      return res.status(400).json({ error: 'Sân bay không tồn tại' });
    }

    if (departure_airport_id === arrival_airport_id) {
      return res.status(400).json({ error: 'Sân bay đi và sân bay đến không được trùng nhau' });
    }

    const result = db.prepare(`
      INSERT INTO flights (flight_number, airline_id, departure_airport_id, arrival_airport_id,
        departure_time, arrival_time, total_seats, available_seats, price,
        seat_class_business_price, seat_class_first_price, status)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run(
      flight_number, airline_id, departure_airport_id, arrival_airport_id,
      departure_time, arrival_time, total_seats, total_seats, price,
      seat_class_business_price || Math.round(price * 2),
      seat_class_first_price || Math.round(price * 3.5),
      status || 'scheduled'
    );

    const flight = db.prepare('SELECT * FROM flights WHERE id = ?').get(result.lastInsertRowid);

    res.status(201).json({
      message: 'Tạo chuyến bay thành công',
      flight
    });
  } catch (err) {
    console.error('Lỗi tạo chuyến bay:', err);
    res.status(500).json({ error: 'Lỗi hệ thống khi tạo chuyến bay' });
  }
});

/**
 * PUT /api/flights/:id
 * Cập nhật chuyến bay (chỉ admin)
 */
router.put('/:id', verifyToken, isAdmin, (req, res) => {
  try {
    const db = getDatabase();
    const flightId = req.params.id;

    // Kiểm tra chuyến bay tồn tại
    const existing = db.prepare('SELECT * FROM flights WHERE id = ?').get(flightId);
    if (!existing) {
      return res.status(404).json({ error: 'Không tìm thấy chuyến bay' });
    }

    const {
      flight_number, airline_id, departure_airport_id, arrival_airport_id,
      departure_time, arrival_time, total_seats, available_seats, price,
      seat_class_business_price, seat_class_first_price, status
    } = req.body;

    // Cập nhật với giá trị mới hoặc giữ nguyên giá trị cũ
    db.prepare(`
      UPDATE flights SET
        flight_number = ?,
        airline_id = ?,
        departure_airport_id = ?,
        arrival_airport_id = ?,
        departure_time = ?,
        arrival_time = ?,
        total_seats = ?,
        available_seats = ?,
        price = ?,
        seat_class_business_price = ?,
        seat_class_first_price = ?,
        status = ?
      WHERE id = ?
    `).run(
      flight_number || existing.flight_number,
      airline_id || existing.airline_id,
      departure_airport_id || existing.departure_airport_id,
      arrival_airport_id || existing.arrival_airport_id,
      departure_time || existing.departure_time,
      arrival_time || existing.arrival_time,
      total_seats !== undefined ? total_seats : existing.total_seats,
      available_seats !== undefined ? available_seats : existing.available_seats,
      price !== undefined ? price : existing.price,
      seat_class_business_price !== undefined ? seat_class_business_price : existing.seat_class_business_price,
      seat_class_first_price !== undefined ? seat_class_first_price : existing.seat_class_first_price,
      status || existing.status,
      flightId
    );

    const flight = db.prepare(`
      SELECT f.*,
        al.code AS airline_code, al.name AS airline_name, al.logo_url AS airline_logo,
        dep.code AS departure_airport_code, dep.name AS departure_airport_name, dep.city AS departure_city,
        arr.code AS arrival_airport_code, arr.name AS arrival_airport_name, arr.city AS arrival_city
      FROM flights f
      JOIN airlines al ON f.airline_id = al.id
      JOIN airports dep ON f.departure_airport_id = dep.id
      JOIN airports arr ON f.arrival_airport_id = arr.id
      WHERE f.id = ?
    `).get(flightId);

    res.json({
      message: 'Cập nhật chuyến bay thành công',
      flight
    });
  } catch (err) {
    console.error('Lỗi cập nhật chuyến bay:', err);
    res.status(500).json({ error: 'Lỗi hệ thống khi cập nhật chuyến bay' });
  }
});

/**
 * DELETE /api/flights/:id
 * Xóa chuyến bay (chỉ admin)
 */
router.delete('/:id', verifyToken, isAdmin, (req, res) => {
  try {
    const db = getDatabase();
    const flightId = req.params.id;

    // Kiểm tra chuyến bay tồn tại
    const flight = db.prepare('SELECT * FROM flights WHERE id = ?').get(flightId);
    if (!flight) {
      return res.status(404).json({ error: 'Không tìm thấy chuyến bay' });
    }

    // Kiểm tra có đặt vé nào không bị hủy liên quan
    const activeBookings = db.prepare(
      "SELECT COUNT(*) AS count FROM bookings WHERE flight_id = ? AND status != 'cancelled'"
    ).get(flightId);

    if (activeBookings.count > 0) {
      return res.status(400).json({
        error: `Không thể xóa chuyến bay vì còn ${activeBookings.count} đặt vé đang hoạt động`
      });
    }

    db.prepare('DELETE FROM flights WHERE id = ?').run(flightId);

    res.json({ message: 'Xóa chuyến bay thành công' });
  } catch (err) {
    console.error('Lỗi xóa chuyến bay:', err);
    res.status(500).json({ error: 'Lỗi hệ thống khi xóa chuyến bay' });
  }
});

module.exports = router;
