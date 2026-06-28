// routes/auth.js - Xử lý đăng ký và đăng nhập
const express = require('express');
const router = express.Router();
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const { getDatabase } = require('../database/init');
const { JWT_SECRET } = require('../middleware/auth');

/**
 * POST /api/auth/register
 * Đăng ký tài khoản mới
 */
router.post('/register', (req, res) => {
  try {
    const { username, password, full_name, email, phone } = req.body;

    // Kiểm tra dữ liệu đầu vào
    if (!username || !password || !full_name) {
      return res.status(400).json({ error: 'Vui lòng nhập đầy đủ tên đăng nhập, mật khẩu và họ tên' });
    }

    if (username.length < 3) {
      return res.status(400).json({ error: 'Tên đăng nhập phải có ít nhất 3 ký tự' });
    }

    if (password.length < 6) {
      return res.status(400).json({ error: 'Mật khẩu phải có ít nhất 6 ký tự' });
    }

    const db = getDatabase();

    // Kiểm tra username đã tồn tại
    const existingUser = db.prepare('SELECT id FROM users WHERE username = ?').get(username);
    if (existingUser) {
      return res.status(409).json({ error: 'Tên đăng nhập đã tồn tại' });
    }

    // Mã hóa mật khẩu
    const passwordHash = bcrypt.hashSync(password, 10);

    // Tạo user mới (mặc định role là customer)
    const result = db.prepare(`
      INSERT INTO users (username, password_hash, full_name, email, phone, role, status)
      VALUES (?, ?, ?, ?, ?, 'customer', 'active')
    `).run(username, passwordHash, full_name, email || null, phone || null);

    // Tạo token
    const token = jwt.sign(
      { id: result.lastInsertRowid, username, role: 'customer' },
      JWT_SECRET,
      { expiresIn: '24h' }
    );

    // Lấy thông tin user vừa tạo
    const user = db.prepare('SELECT id, username, full_name, email, phone, role, status, created_at FROM users WHERE id = ?')
      .get(result.lastInsertRowid);

    res.status(201).json({
      message: 'Đăng ký thành công',
      token,
      user
    });
  } catch (err) {
    console.error('Lỗi đăng ký:', err);
    res.status(500).json({ error: 'Lỗi hệ thống khi đăng ký' });
  }
});

/**
 * POST /api/auth/login
 * Đăng nhập
 */
router.post('/login', (req, res) => {
  try {
    const { username, password } = req.body;

    // Kiểm tra dữ liệu đầu vào
    if (!username || !password) {
      return res.status(400).json({ error: 'Vui lòng nhập tên đăng nhập và mật khẩu' });
    }

    const db = getDatabase();

    // Tìm user
    const user = db.prepare('SELECT * FROM users WHERE username = ?').get(username);
    if (!user) {
      return res.status(401).json({ error: 'Tên đăng nhập hoặc mật khẩu không đúng' });
    }

    // Kiểm tra trạng thái tài khoản
    if (user.status === 'inactive') {
      return res.status(403).json({ error: 'Tài khoản đã bị vô hiệu hóa' });
    }

    // So sánh mật khẩu
    const isMatch = bcrypt.compareSync(password, user.password_hash);
    if (!isMatch) {
      return res.status(401).json({ error: 'Tên đăng nhập hoặc mật khẩu không đúng' });
    }

    // Tạo token
    const token = jwt.sign(
      { id: user.id, username: user.username, role: user.role },
      JWT_SECRET,
      { expiresIn: '24h' }
    );

    // Trả về thông tin (không bao gồm password_hash)
    res.json({
      message: 'Đăng nhập thành công',
      token,
      user: {
        id: user.id,
        username: user.username,
        full_name: user.full_name,
        email: user.email,
        phone: user.phone,
        role: user.role,
        status: user.status,
        created_at: user.created_at
      }
    });
  } catch (err) {
    console.error('Lỗi đăng nhập:', err);
    res.status(500).json({ error: 'Lỗi hệ thống khi đăng nhập' });
  }
});

module.exports = router;
