// routes/airlines.js - Quản lý hãng hàng không
const express = require('express');
const router = express.Router();
const { getDatabase } = require('../database/init');
const { verifyToken, isAdmin } = require('../middleware/auth');

/**
 * GET /api/airlines
 * Lấy danh sách tất cả hãng hàng không
 */
router.get('/', (req, res) => {
  try {
    const db = getDatabase();
    const airlines = db.prepare('SELECT * FROM airlines ORDER BY name ASC').all();
    res.json({ airlines, total: airlines.length });
  } catch (err) {
    console.error('Lỗi lấy danh sách hãng hàng không:', err);
    res.status(500).json({ error: 'Lỗi hệ thống' });
  }
});

/**
 * POST /api/airlines
 * Tạo hãng hàng không mới (chỉ admin)
 */
router.post('/', verifyToken, isAdmin, (req, res) => {
  try {
    const db = getDatabase();
    const { code, name, logo_url } = req.body;

    // Kiểm tra dữ liệu bắt buộc
    if (!code || !name) {
      return res.status(400).json({ error: 'Vui lòng nhập đầy đủ mã và tên hãng hàng không' });
    }

    // Kiểm tra mã đã tồn tại
    const existing = db.prepare('SELECT id FROM airlines WHERE code = ?').get(code.toUpperCase());
    if (existing) {
      return res.status(409).json({ error: 'Mã hãng hàng không đã tồn tại' });
    }

    const result = db.prepare(
      'INSERT INTO airlines (code, name, logo_url) VALUES (?, ?, ?)'
    ).run(code.toUpperCase(), name, logo_url || null);

    const airline = db.prepare('SELECT * FROM airlines WHERE id = ?').get(result.lastInsertRowid);

    res.status(201).json({
      message: 'Tạo hãng hàng không thành công',
      airline
    });
  } catch (err) {
    console.error('Lỗi tạo hãng hàng không:', err);
    res.status(500).json({ error: 'Lỗi hệ thống khi tạo hãng hàng không' });
  }
});

/**
 * PUT /api/airlines/:id
 * Cập nhật hãng hàng không (chỉ admin)
 */
router.put('/:id', verifyToken, isAdmin, (req, res) => {
  try {
    const db = getDatabase();
    const airlineId = req.params.id;

    const existing = db.prepare('SELECT * FROM airlines WHERE id = ?').get(airlineId);
    if (!existing) {
      return res.status(404).json({ error: 'Không tìm thấy hãng hàng không' });
    }

    const { code, name, logo_url } = req.body;

    // Kiểm tra mã mới có trùng không
    if (code && code.toUpperCase() !== existing.code) {
      const duplicate = db.prepare('SELECT id FROM airlines WHERE code = ? AND id != ?').get(code.toUpperCase(), airlineId);
      if (duplicate) {
        return res.status(409).json({ error: 'Mã hãng hàng không đã tồn tại' });
      }
    }

    db.prepare(
      'UPDATE airlines SET code = ?, name = ?, logo_url = ? WHERE id = ?'
    ).run(
      code ? code.toUpperCase() : existing.code,
      name || existing.name,
      logo_url !== undefined ? logo_url : existing.logo_url,
      airlineId
    );

    const airline = db.prepare('SELECT * FROM airlines WHERE id = ?').get(airlineId);

    res.json({
      message: 'Cập nhật hãng hàng không thành công',
      airline
    });
  } catch (err) {
    console.error('Lỗi cập nhật hãng hàng không:', err);
    res.status(500).json({ error: 'Lỗi hệ thống khi cập nhật hãng hàng không' });
  }
});

/**
 * DELETE /api/airlines/:id
 * Xóa hãng hàng không (chỉ admin)
 */
router.delete('/:id', verifyToken, isAdmin, (req, res) => {
  try {
    const db = getDatabase();
    const airlineId = req.params.id;

    const airline = db.prepare('SELECT * FROM airlines WHERE id = ?').get(airlineId);
    if (!airline) {
      return res.status(404).json({ error: 'Không tìm thấy hãng hàng không' });
    }

    // Kiểm tra có chuyến bay nào đang sử dụng hãng này không
    const flightsUsing = db.prepare(
      'SELECT COUNT(*) AS count FROM flights WHERE airline_id = ?'
    ).get(airlineId);

    if (flightsUsing.count > 0) {
      return res.status(400).json({
        error: `Không thể xóa hãng hàng không vì đang có ${flightsUsing.count} chuyến bay liên quan`
      });
    }

    db.prepare('DELETE FROM airlines WHERE id = ?').run(airlineId);

    res.json({ message: 'Xóa hãng hàng không thành công' });
  } catch (err) {
    console.error('Lỗi xóa hãng hàng không:', err);
    res.status(500).json({ error: 'Lỗi hệ thống khi xóa hãng hàng không' });
  }
});

module.exports = router;
