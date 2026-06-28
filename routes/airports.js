// routes/airports.js - Quản lý sân bay
const express = require('express');
const router = express.Router();
const { getDatabase } = require('../database/init');
const { verifyToken, isAdmin } = require('../middleware/auth');

/**
 * GET /api/airports
 * Lấy danh sách tất cả sân bay
 */
router.get('/', (req, res) => {
  try {
    const db = getDatabase();
    const airports = db.prepare('SELECT * FROM airports ORDER BY code ASC').all();
    res.json({ airports, total: airports.length });
  } catch (err) {
    console.error('Lỗi lấy danh sách sân bay:', err);
    res.status(500).json({ error: 'Lỗi hệ thống' });
  }
});

/**
 * POST /api/airports
 * Tạo sân bay mới (chỉ admin)
 */
router.post('/', verifyToken, isAdmin, (req, res) => {
  try {
    const db = getDatabase();
    const { code, name, city, country } = req.body;

    // Kiểm tra dữ liệu bắt buộc
    if (!code || !name || !city) {
      return res.status(400).json({ error: 'Vui lòng nhập đầy đủ mã sân bay, tên và thành phố' });
    }

    // Kiểm tra mã sân bay đã tồn tại
    const existing = db.prepare('SELECT id FROM airports WHERE code = ?').get(code.toUpperCase());
    if (existing) {
      return res.status(409).json({ error: 'Mã sân bay đã tồn tại' });
    }

    const result = db.prepare(
      'INSERT INTO airports (code, name, city, country) VALUES (?, ?, ?, ?)'
    ).run(code.toUpperCase(), name, city, country || 'Việt Nam');

    const airport = db.prepare('SELECT * FROM airports WHERE id = ?').get(result.lastInsertRowid);

    res.status(201).json({
      message: 'Tạo sân bay thành công',
      airport
    });
  } catch (err) {
    console.error('Lỗi tạo sân bay:', err);
    res.status(500).json({ error: 'Lỗi hệ thống khi tạo sân bay' });
  }
});

/**
 * PUT /api/airports/:id
 * Cập nhật sân bay (chỉ admin)
 */
router.put('/:id', verifyToken, isAdmin, (req, res) => {
  try {
    const db = getDatabase();
    const airportId = req.params.id;

    const existing = db.prepare('SELECT * FROM airports WHERE id = ?').get(airportId);
    if (!existing) {
      return res.status(404).json({ error: 'Không tìm thấy sân bay' });
    }

    const { code, name, city, country } = req.body;

    // Kiểm tra mã mới có trùng không
    if (code && code.toUpperCase() !== existing.code) {
      const duplicate = db.prepare('SELECT id FROM airports WHERE code = ? AND id != ?').get(code.toUpperCase(), airportId);
      if (duplicate) {
        return res.status(409).json({ error: 'Mã sân bay đã tồn tại' });
      }
    }

    db.prepare(
      'UPDATE airports SET code = ?, name = ?, city = ?, country = ? WHERE id = ?'
    ).run(
      code ? code.toUpperCase() : existing.code,
      name || existing.name,
      city || existing.city,
      country || existing.country,
      airportId
    );

    const airport = db.prepare('SELECT * FROM airports WHERE id = ?').get(airportId);

    res.json({
      message: 'Cập nhật sân bay thành công',
      airport
    });
  } catch (err) {
    console.error('Lỗi cập nhật sân bay:', err);
    res.status(500).json({ error: 'Lỗi hệ thống khi cập nhật sân bay' });
  }
});

/**
 * DELETE /api/airports/:id
 * Xóa sân bay (chỉ admin)
 */
router.delete('/:id', verifyToken, isAdmin, (req, res) => {
  try {
    const db = getDatabase();
    const airportId = req.params.id;

    const airport = db.prepare('SELECT * FROM airports WHERE id = ?').get(airportId);
    if (!airport) {
      return res.status(404).json({ error: 'Không tìm thấy sân bay' });
    }

    // Kiểm tra có chuyến bay nào đang sử dụng sân bay này không
    const flightsUsing = db.prepare(
      'SELECT COUNT(*) AS count FROM flights WHERE departure_airport_id = ? OR arrival_airport_id = ?'
    ).get(airportId, airportId);

    if (flightsUsing.count > 0) {
      return res.status(400).json({
        error: `Không thể xóa sân bay vì đang có ${flightsUsing.count} chuyến bay liên quan`
      });
    }

    db.prepare('DELETE FROM airports WHERE id = ?').run(airportId);

    res.json({ message: 'Xóa sân bay thành công' });
  } catch (err) {
    console.error('Lỗi xóa sân bay:', err);
    res.status(500).json({ error: 'Lỗi hệ thống khi xóa sân bay' });
  }
});

module.exports = router;
