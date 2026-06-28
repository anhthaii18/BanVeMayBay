// routes/users.js - Quản lý người dùng (chỉ admin)
const express = require('express');
const router = express.Router();
const { getDatabase } = require('../database/init');
const { verifyToken, isAdmin } = require('../middleware/auth');

/**
 * GET /api/users
 * Lấy danh sách tất cả người dùng (chỉ admin)
 */
router.get('/', verifyToken, isAdmin, (req, res) => {
  try {
    const db = getDatabase();
    const users = db.prepare(`
      SELECT id, username, full_name, email, phone, role, status, created_at
      FROM users
      ORDER BY created_at DESC
    `).all();

    // Đếm số booking cho mỗi user
    const usersWithStats = users.map(user => {
      const bookingCount = db.prepare(
        'SELECT COUNT(*) AS count FROM bookings WHERE user_id = ?'
      ).get(user.id);
      return {
        ...user,
        booking_count: bookingCount.count
      };
    });

    res.json({ users: usersWithStats, total: usersWithStats.length });
  } catch (err) {
    console.error('Lỗi lấy danh sách người dùng:', err);
    res.status(500).json({ error: 'Lỗi hệ thống' });
  }
});

/**
 * PUT /api/users/:id/status
 * Bật/tắt trạng thái người dùng (chỉ admin)
 */
router.put('/:id/status', verifyToken, isAdmin, (req, res) => {
  try {
    const db = getDatabase();
    const userId = req.params.id;

    const user = db.prepare('SELECT * FROM users WHERE id = ?').get(userId);
    if (!user) {
      return res.status(404).json({ error: 'Không tìm thấy người dùng' });
    }

    // Không cho phép admin tự vô hiệu hóa chính mình
    if (user.id === req.user.id) {
      return res.status(400).json({ error: 'Không thể thay đổi trạng thái tài khoản của chính mình' });
    }

    // Toggle trạng thái
    const newStatus = user.status === 'active' ? 'inactive' : 'active';

    db.prepare('UPDATE users SET status = ? WHERE id = ?').run(newStatus, userId);

    const updatedUser = db.prepare(
      'SELECT id, username, full_name, email, phone, role, status, created_at FROM users WHERE id = ?'
    ).get(userId);

    res.json({
      message: `Đã ${newStatus === 'active' ? 'kích hoạt' : 'vô hiệu hóa'} tài khoản thành công`,
      user: updatedUser
    });
  } catch (err) {
    console.error('Lỗi cập nhật trạng thái người dùng:', err);
    res.status(500).json({ error: 'Lỗi hệ thống' });
  }
});

/**
 * DELETE /api/users/:id
 * Xóa người dùng (chỉ admin)
 */
router.delete('/:id', verifyToken, isAdmin, (req, res) => {
  try {
    const db = getDatabase();
    const userId = req.params.id;

    const user = db.prepare('SELECT * FROM users WHERE id = ?').get(userId);
    if (!user) {
      return res.status(404).json({ error: 'Không tìm thấy người dùng' });
    }

    // Không cho phép admin tự xóa chính mình
    if (user.id === req.user.id) {
      return res.status(400).json({ error: 'Không thể xóa tài khoản của chính mình' });
    }

    // Kiểm tra có booking đang hoạt động không
    const activeBookings = db.prepare(
      "SELECT COUNT(*) AS count FROM bookings WHERE user_id = ? AND status != 'cancelled'"
    ).get(userId);

    if (activeBookings.count > 0) {
      return res.status(400).json({
        error: `Không thể xóa người dùng vì còn ${activeBookings.count} đặt vé đang hoạt động. Hãy hủy các đặt vé trước.`
      });
    }

    // Xóa các booking đã hủy và payments liên quan
    const deleteUser = db.transaction(() => {
      // Lấy danh sách booking ids
      const bookingIds = db.prepare('SELECT id FROM bookings WHERE user_id = ?').all(userId);
      for (const b of bookingIds) {
        db.prepare('DELETE FROM payments WHERE booking_id = ?').run(b.id);
      }
      db.prepare('DELETE FROM bookings WHERE user_id = ?').run(userId);
      db.prepare('DELETE FROM users WHERE id = ?').run(userId);
    });

    deleteUser();

    res.json({ message: 'Xóa người dùng thành công' });
  } catch (err) {
    console.error('Lỗi xóa người dùng:', err);
    res.status(500).json({ error: 'Lỗi hệ thống khi xóa người dùng' });
  }
});

module.exports = router;
