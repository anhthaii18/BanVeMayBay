// server.js - Điểm khởi chạy ứng dụng
const express = require('express');
const cors = require('cors');
const path = require('path');
const { initializeDatabase } = require('./database/init');

const app = express();
const PORT = process.env.PORT || 3000;

// ========== MIDDLEWARE ==========
// Cho phép CORS từ mọi nguồn
app.use(cors());

// Parse JSON body
app.use(express.json());

// Parse URL-encoded body
app.use(express.urlencoded({ extended: true }));

// Phục vụ file tĩnh từ thư mục public
app.use(express.static(path.join(__dirname, 'public')));

// ========== KHỞI TẠO DATABASE ==========
try {
  initializeDatabase();
  console.log('📦 Kết nối cơ sở dữ liệu thành công');
} catch (err) {
  console.error('❌ Lỗi khởi tạo cơ sở dữ liệu:', err);
  process.exit(1);
}

// ========== ROUTES ==========
// Import route files
const authRoutes = require('./routes/auth');
const flightRoutes = require('./routes/flights');
const bookingRoutes = require('./routes/bookings');
const airportRoutes = require('./routes/airports');
const airlineRoutes = require('./routes/airlines');
const paymentRoutes = require('./routes/payments');
const userRoutes = require('./routes/users');
const statsRoutes = require('./routes/stats');

// Đăng ký routes
app.use('/api/auth', authRoutes);
app.use('/api/flights', flightRoutes);
app.use('/api/bookings', bookingRoutes);
app.use('/api/airports', airportRoutes);
app.use('/api/airlines', airlineRoutes);
app.use('/api/payments', paymentRoutes);
app.use('/api/users', userRoutes);
app.use('/api/stats', statsRoutes);

// ========== API ROOT ==========
app.get('/api', (req, res) => {
  res.json({
    message: 'Hệ thống quản lý bán vé máy bay - API',
    version: '1.0.0',
    endpoints: {
      auth: '/api/auth (POST /register, POST /login)',
      flights: '/api/flights (GET, POST, PUT, DELETE)',
      bookings: '/api/bookings (GET, POST, PUT /cancel, PUT /status)',
      airports: '/api/airports (GET, POST, PUT, DELETE)',
      airlines: '/api/airlines (GET, POST, PUT, DELETE)',
      payments: '/api/payments (GET, POST, PUT /status)',
      users: '/api/users (GET, PUT /status, DELETE)',
      stats: '/api/stats (GET /overview, GET /revenue)'
    }
  });
});

// ========== PHỤC VỤ TRANG FRONTEND ==========
// Mọi route không phải API sẽ trả về index.html (cho SPA)
app.get('*', (req, res) => {
  const indexPath = path.join(__dirname, 'public', 'index.html');
  res.sendFile(indexPath, (err) => {
    if (err) {
      res.status(404).json({ error: 'Không tìm thấy trang' });
    }
  });
});

// ========== XỬ LÝ LỖI TOÀN CỤC ==========
app.use((err, req, res, next) => {
  console.error('❌ Lỗi không xử lý:', err);
  res.status(500).json({ error: 'Đã xảy ra lỗi hệ thống' });
});

// ========== KHỞI ĐỘNG SERVER ==========
app.listen(PORT, () => {
  console.log('=========================================');
  console.log('✈️  HỆ THỐNG QUẢN LÝ BÁN VÉ MÁY BAY');
  console.log('=========================================');
  console.log(`🚀 Server đang chạy tại: http://localhost:${PORT}`);
  console.log(`📡 API endpoint: http://localhost:${PORT}/api`);
  console.log(`📅 Thời gian khởi động: ${new Date().toLocaleString('vi-VN')}`);
  console.log('=========================================');
});

module.exports = app;
