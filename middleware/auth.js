// middleware/auth.js - Middleware xác thực và phân quyền
const jwt = require('jsonwebtoken');
const { getDatabase } = require('../database/init');

const JWT_SECRET = 'banvemaybay_secret_key_2024';

/**
 * Middleware xác thực token JWT
 * Yêu cầu token hợp lệ trong header Authorization
 */
function verifyToken(req, res, next) {
  try {
    const authHeader = req.headers['authorization'];
    if (!authHeader) {
      return res.status(401).json({ error: 'Không tìm thấy token xác thực' });
    }

    const token = authHeader.startsWith('Bearer ')
      ? authHeader.slice(7)
      : authHeader;

    if (!token) {
      return res.status(401).json({ error: 'Token không hợp lệ' });
    }

    const decoded = jwt.verify(token, JWT_SECRET);

    // Kiểm tra user còn tồn tại và đang active
    const db = getDatabase();
    const user = db.prepare('SELECT id, username, full_name, email, phone, role, status FROM users WHERE id = ?').get(decoded.id);

    if (!user) {
      return res.status(401).json({ error: 'Người dùng không tồn tại' });
    }

    if (user.status === 'inactive') {
      return res.status(403).json({ error: 'Tài khoản đã bị vô hiệu hóa' });
    }

    req.user = user;
    next();
  } catch (err) {
    if (err.name === 'JsonWebTokenError') {
      return res.status(401).json({ error: 'Token không hợp lệ' });
    }
    if (err.name === 'TokenExpiredError') {
      return res.status(401).json({ error: 'Token đã hết hạn' });
    }
    return res.status(500).json({ error: 'Lỗi xác thực' });
  }
}

/**
 * Middleware kiểm tra quyền admin
 * Phải được sử dụng SAU verifyToken
 */
function isAdmin(req, res, next) {
  if (!req.user) {
    return res.status(401).json({ error: 'Chưa xác thực' });
  }
  if (req.user.role !== 'admin') {
    return res.status(403).json({ error: 'Bạn không có quyền thực hiện thao tác này' });
  }
  next();
}

/**
 * Middleware xác thực không bắt buộc
 * Nếu có token hợp lệ thì gắn user, không có thì bỏ qua
 */
function optionalAuth(req, res, next) {
  try {
    const authHeader = req.headers['authorization'];
    if (!authHeader) {
      return next();
    }

    const token = authHeader.startsWith('Bearer ')
      ? authHeader.slice(7)
      : authHeader;

    if (!token) {
      return next();
    }

    const decoded = jwt.verify(token, JWT_SECRET);
    const db = getDatabase();
    const user = db.prepare('SELECT id, username, full_name, email, phone, role, status FROM users WHERE id = ?').get(decoded.id);

    if (user && user.status === 'active') {
      req.user = user;
    }

    next();
  } catch (err) {
    // Token không hợp lệ hoặc hết hạn -> bỏ qua
    next();
  }
}

module.exports = { verifyToken, isAdmin, optionalAuth, JWT_SECRET };
