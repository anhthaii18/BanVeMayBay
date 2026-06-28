// routes/stats.js - Thống kê và báo cáo (chỉ admin)
const express = require('express');
const router = express.Router();
const { getDatabase } = require('../database/init');
const { verifyToken, isAdmin } = require('../middleware/auth');

/**
 * GET /api/stats/overview
 * Thống kê tổng quan hệ thống
 */
router.get('/overview', verifyToken, isAdmin, (req, res) => {
  try {
    const db = getDatabase();

    // Tổng doanh thu (từ các thanh toán đã hoàn thành)
    const revenueResult = db.prepare(
      "SELECT COALESCE(SUM(amount), 0) AS totalRevenue FROM payments WHERE status = 'completed'"
    ).get();

    // Tổng số đặt vé
    const bookingsResult = db.prepare(
      'SELECT COUNT(*) AS totalBookings FROM bookings'
    ).get();

    // Tổng số chuyến bay
    const flightsResult = db.prepare(
      'SELECT COUNT(*) AS totalFlights FROM flights'
    ).get();

    // Tổng số người dùng
    const usersResult = db.prepare(
      'SELECT COUNT(*) AS totalUsers FROM users'
    ).get();

    // Chuyến bay hôm nay
    const todayFlightsResult = db.prepare(
      "SELECT COUNT(*) AS todayFlights FROM flights WHERE DATE(departure_time) = DATE('now')"
    ).get();

    // Đặt vé hôm nay
    const todayBookingsResult = db.prepare(
      "SELECT COUNT(*) AS todayBookings FROM bookings WHERE DATE(created_at) = DATE('now')"
    ).get();

    // 10 đặt vé gần đây nhất
    const recentBookings = db.prepare(`
      SELECT b.*,
        f.flight_number, f.departure_time, f.arrival_time,
        u.full_name AS user_name,
        al.name AS airline_name,
        dep.code AS departure_airport_code, dep.city AS departure_city,
        arr.code AS arrival_airport_code, arr.city AS arrival_city
      FROM bookings b
      JOIN flights f ON b.flight_id = f.id
      JOIN users u ON b.user_id = u.id
      JOIN airlines al ON f.airline_id = al.id
      JOIN airports dep ON f.departure_airport_id = dep.id
      JOIN airports arr ON f.arrival_airport_id = arr.id
      ORDER BY b.created_at DESC
      LIMIT 10
    `).all();

    // Thống kê theo trạng thái đặt vé
    const bookingsByStatus = db.prepare(`
      SELECT status, COUNT(*) AS count
      FROM bookings
      GROUP BY status
    `).all();

    // Thống kê theo trạng thái chuyến bay
    const flightsByStatus = db.prepare(`
      SELECT status, COUNT(*) AS count
      FROM flights
      GROUP BY status
    `).all();

    res.json({
      totalRevenue: revenueResult.totalRevenue,
      totalBookings: bookingsResult.totalBookings,
      totalFlights: flightsResult.totalFlights,
      totalUsers: usersResult.totalUsers,
      todayFlights: todayFlightsResult.todayFlights,
      todayBookings: todayBookingsResult.todayBookings,
      recentBookings,
      bookingsByStatus,
      flightsByStatus
    });
  } catch (err) {
    console.error('Lỗi lấy thống kê tổng quan:', err);
    res.status(500).json({ error: 'Lỗi hệ thống' });
  }
});

/**
 * GET /api/stats/revenue
 * Thống kê doanh thu theo kỳ
 * Query: period = daily | monthly | yearly
 */
router.get('/revenue', verifyToken, isAdmin, (req, res) => {
  try {
    const db = getDatabase();
    const { period, from, to } = req.query;

    let groupBy;
    let dateFormat;

    switch (period) {
      case 'yearly':
        dateFormat = '%Y';
        groupBy = "strftime('%Y', p.created_at)";
        break;
      case 'monthly':
        dateFormat = '%Y-%m';
        groupBy = "strftime('%Y-%m', p.created_at)";
        break;
      case 'daily':
      default:
        dateFormat = '%Y-%m-%d';
        groupBy = "strftime('%Y-%m-%d', p.created_at)";
        break;
    }

    let dateWhere = '';
    const params = [];
    if (from) {
      dateWhere += " AND DATE(p.created_at) >= DATE(?)";
      params.push(from);
    }
    if (to) {
      dateWhere += " AND DATE(p.created_at) <= DATE(?)";
      params.push(to);
    }

    const revenueData = db.prepare(`
      SELECT
        ${groupBy} AS period,
        SUM(p.amount) AS revenue,
        COUNT(p.id) AS payment_count
      FROM payments p
      WHERE p.status = 'completed' ${dateWhere}
      GROUP BY ${groupBy}
      ORDER BY period ASC
      LIMIT 30
    `).all(...params);

    // Doanh thu theo hãng hàng không
    const revenueByAirline = db.prepare(`
      SELECT
        al.name AS airline_name,
        al.code AS airline_code,
        SUM(p.amount) AS revenue,
        COUNT(p.id) AS payment_count
      FROM payments p
      JOIN bookings b ON p.booking_id = b.id
      JOIN flights f ON b.flight_id = f.id
      JOIN airlines al ON f.airline_id = al.id
      WHERE p.status = 'completed' ${dateWhere}
      GROUP BY al.id
      ORDER BY revenue DESC
    `).all(...params);

    // Doanh thu theo tuyến bay phổ biến
    const revenueByRoute = db.prepare(`
      SELECT
        dep.code AS departure_code, dep.city AS departure_city,
        arr.code AS arrival_code, arr.city AS arrival_city,
        SUM(p.amount) AS revenue,
        COUNT(p.id) AS booking_count
      FROM payments p
      JOIN bookings b ON p.booking_id = b.id
      JOIN flights f ON b.flight_id = f.id
      JOIN airports dep ON f.departure_airport_id = dep.id
      JOIN airports arr ON f.arrival_airport_id = arr.id
      WHERE p.status = 'completed' ${dateWhere}
      GROUP BY dep.id, arr.id
      ORDER BY revenue DESC
      LIMIT 10
    `).all(...params);

    res.json({
      period: period || 'daily',
      revenueData,
      revenueByAirline,
      revenueByRoute
    });
  } catch (err) {
    console.error('Lỗi lấy thống kê doanh thu:', err);
    res.status(500).json({ error: 'Lỗi hệ thống' });
  }
});

module.exports = router;
