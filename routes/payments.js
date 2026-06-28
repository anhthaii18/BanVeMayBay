// routes/payments.js - Quản lý thanh toán
const express = require('express');
const router = express.Router();
const { getDatabase } = require('../database/init');
const { verifyToken, isAdmin } = require('../middleware/auth');

/**
 * GET /api/payments
 * Lấy danh sách thanh toán
 * Admin: xem tất cả, Customer: chỉ xem của mình
 */
router.get('/', verifyToken, (req, res) => {
  try {
    const db = getDatabase();
    let payments;

    const sql = `
      SELECT p.*,
        b.booking_code, b.passenger_name, b.seat_class, b.total_price AS booking_total,
        f.flight_number,
        al.name AS airline_name,
        dep.code AS departure_airport_code, dep.city AS departure_city,
        arr.code AS arrival_airport_code, arr.city AS arrival_city
      FROM payments p
      JOIN bookings b ON p.booking_id = b.id
      JOIN flights f ON b.flight_id = f.id
      JOIN airlines al ON f.airline_id = al.id
      JOIN airports dep ON f.departure_airport_id = dep.id
      JOIN airports arr ON f.arrival_airport_id = arr.id
    `;

    if (req.user.role === 'admin') {
      payments = db.prepare(sql + ' ORDER BY p.created_at DESC').all();
    } else {
      payments = db.prepare(sql + ' WHERE b.user_id = ? ORDER BY p.created_at DESC').all(req.user.id);
    }

    res.json({ payments, total: payments.length });
  } catch (err) {
    console.error('Lỗi lấy danh sách thanh toán:', err);
    res.status(500).json({ error: 'Lỗi hệ thống' });
  }
});

/**
 * POST /api/payments
 * Tạo thanh toán mới
 */
router.post('/', verifyToken, (req, res) => {
  try {
    const db = getDatabase();
    const { booking_id, amount, method } = req.body;

    // Kiểm tra dữ liệu bắt buộc
    if (!booking_id || !amount || !method) {
      return res.status(400).json({ error: 'Vui lòng nhập đầy đủ thông tin thanh toán' });
    }

    // Kiểm tra phương thức thanh toán hợp lệ
    if (!['credit_card', 'bank_transfer', 'e_wallet'].includes(method)) {
      return res.status(400).json({ error: 'Phương thức thanh toán không hợp lệ. Phải là: credit_card, bank_transfer, e_wallet' });
    }

    // Kiểm tra booking tồn tại
    const booking = db.prepare('SELECT * FROM bookings WHERE id = ?').get(booking_id);
    if (!booking) {
      return res.status(404).json({ error: 'Không tìm thấy đặt vé' });
    }

    // Customer chỉ được thanh toán đặt vé của mình
    if (req.user.role !== 'admin' && booking.user_id !== req.user.id) {
      return res.status(403).json({ error: 'Bạn không có quyền thanh toán cho đặt vé này' });
    }

    if (booking.status === 'cancelled') {
      return res.status(400).json({ error: 'Không thể thanh toán cho đặt vé đã hủy' });
    }

    // Tạo mã giao dịch
    const transactionId = 'TXN-' + Date.now() + '-' + Math.random().toString(36).substr(2, 6).toUpperCase();

    const result = db.transaction(() => {
      const res = db.prepare(`
        INSERT INTO payments (booking_id, amount, method, status, transaction_id)
        VALUES (?, ?, ?, 'completed', ?)
      `).run(booking_id, amount, method, transactionId);

      // Tự động xác nhận booking khi thanh toán (vì đây là ứng dụng mô phỏng)
      db.prepare("UPDATE bookings SET status = 'confirmed' WHERE id = ?").run(booking_id);

      return res;
    })();

    const payment = db.prepare('SELECT * FROM payments WHERE id = ?').get(result.lastInsertRowid);

    res.status(201).json({
      message: 'Tạo thanh toán thành công',
      payment
    });
  } catch (err) {
    console.error('Lỗi tạo thanh toán:', err);
    res.status(500).json({ error: 'Lỗi hệ thống khi tạo thanh toán' });
  }
});

/**
 * PUT /api/payments/:id/status
 * Cập nhật trạng thái thanh toán (chỉ admin)
 */
router.put('/:id/status', verifyToken, isAdmin, (req, res) => {
  try {
    const db = getDatabase();
    const paymentId = req.params.id;
    const { status } = req.body;

    if (!status || !['pending', 'completed', 'failed'].includes(status)) {
      return res.status(400).json({ error: 'Trạng thái không hợp lệ. Phải là: pending, completed, failed' });
    }

    const payment = db.prepare('SELECT * FROM payments WHERE id = ?').get(paymentId);
    if (!payment) {
      return res.status(404).json({ error: 'Không tìm thấy thanh toán' });
    }

    // Cập nhật trạng thái thanh toán
    const updatePayment = db.transaction(() => {
      db.prepare('UPDATE payments SET status = ? WHERE id = ?').run(status, paymentId);

      // Nếu thanh toán thành công -> tự động xác nhận booking
      if (status === 'completed') {
        const booking = db.prepare('SELECT * FROM bookings WHERE id = ?').get(payment.booking_id);
        if (booking && booking.status === 'pending') {
          db.prepare("UPDATE bookings SET status = 'confirmed' WHERE id = ?").run(payment.booking_id);
        }
      }
    });

    updatePayment();

    const updatedPayment = db.prepare(`
      SELECT p.*,
        b.booking_code, b.passenger_name, b.status AS booking_status
      FROM payments p
      JOIN bookings b ON p.booking_id = b.id
      WHERE p.id = ?
    `).get(paymentId);

    res.json({
      message: 'Cập nhật trạng thái thanh toán thành công',
      payment: updatedPayment
    });
  } catch (err) {
    console.error('Lỗi cập nhật trạng thái thanh toán:', err);
    res.status(500).json({ error: 'Lỗi hệ thống' });
  }
});

module.exports = router;
