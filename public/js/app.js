/* ============================================
   SkyBooking ✈️ - Shared Application Utilities
   ============================================ */

// ============================================
// API Helper Functions
// ============================================

const API_BASE = '';

async function apiGet(url) {
  const headers = { 'Content-Type': 'application/json' };
  const token = localStorage.getItem('token');
  if (token) headers['Authorization'] = `Bearer ${token}`;

  try {
    const response = await fetch(`${API_BASE}${url}`, { method: 'GET', headers });
    if (response.status === 401) {
      handleUnauthorized();
      throw new Error('Phiên đăng nhập đã hết hạn');
    }
    const data = await response.json();
    if (!response.ok) {
      throw new Error(data.message || data.error || 'Có lỗi xảy ra');
    }
    return data;
  } catch (error) {
    if (error.message === 'Phiên đăng nhập đã hết hạn') throw error;
    if (error.name === 'TypeError' && error.message.includes('fetch')) {
      throw new Error('Không thể kết nối đến máy chủ. Vui lòng thử lại sau.');
    }
    throw error;
  }
}

async function apiPost(url, data) {
  const headers = { 'Content-Type': 'application/json' };
  const token = localStorage.getItem('token');
  if (token) headers['Authorization'] = `Bearer ${token}`;

  try {
    const response = await fetch(`${API_BASE}${url}`, {
      method: 'POST',
      headers,
      body: JSON.stringify(data)
    });
    if (response.status === 401) {
      handleUnauthorized();
      throw new Error('Phiên đăng nhập đã hết hạn');
    }
    const responseData = await response.json();
    if (!response.ok) {
      throw new Error(responseData.message || responseData.error || 'Có lỗi xảy ra');
    }
    return responseData;
  } catch (error) {
    if (error.message === 'Phiên đăng nhập đã hết hạn') throw error;
    if (error.name === 'TypeError' && error.message.includes('fetch')) {
      throw new Error('Không thể kết nối đến máy chủ. Vui lòng thử lại sau.');
    }
    throw error;
  }
}

async function apiPut(url, data) {
  const headers = { 'Content-Type': 'application/json' };
  const token = localStorage.getItem('token');
  if (token) headers['Authorization'] = `Bearer ${token}`;

  try {
    const response = await fetch(`${API_BASE}${url}`, {
      method: 'PUT',
      headers,
      body: JSON.stringify(data)
    });
    if (response.status === 401) {
      handleUnauthorized();
      throw new Error('Phiên đăng nhập đã hết hạn');
    }
    const responseData = await response.json();
    if (!response.ok) {
      throw new Error(responseData.message || responseData.error || 'Có lỗi xảy ra');
    }
    return responseData;
  } catch (error) {
    if (error.message === 'Phiên đăng nhập đã hết hạn') throw error;
    if (error.name === 'TypeError' && error.message.includes('fetch')) {
      throw new Error('Không thể kết nối đến máy chủ. Vui lòng thử lại sau.');
    }
    throw error;
  }
}

async function apiDelete(url) {
  const headers = { 'Content-Type': 'application/json' };
  const token = localStorage.getItem('token');
  if (token) headers['Authorization'] = `Bearer ${token}`;

  try {
    const response = await fetch(`${API_BASE}${url}`, { method: 'DELETE', headers });
    if (response.status === 401) {
      handleUnauthorized();
      throw new Error('Phiên đăng nhập đã hết hạn');
    }
    const data = await response.json();
    if (!response.ok) {
      throw new Error(data.message || data.error || 'Có lỗi xảy ra');
    }
    return data;
  } catch (error) {
    if (error.message === 'Phiên đăng nhập đã hết hạn') throw error;
    if (error.name === 'TypeError' && error.message.includes('fetch')) {
      throw new Error('Không thể kết nối đến máy chủ. Vui lòng thử lại sau.');
    }
    throw error;
  }
}

function handleUnauthorized() {
  localStorage.removeItem('token');
  localStorage.removeItem('user');
  if (!window.location.pathname.includes('login.html')) {
    window.location.href = '/login.html?redirect=' + encodeURIComponent(window.location.pathname + window.location.search);
  }
}

// ============================================
// Notification System
// ============================================

function showNotification(message, type = 'info') {
  let container = document.querySelector('.notification-container');
  if (!container) {
    container = document.createElement('div');
    container.className = 'notification-container';
    document.body.appendChild(container);
  }

  const icons = {
    success: '✅',
    error: '❌',
    warning: '⚠️',
    info: 'ℹ️'
  };

  const notification = document.createElement('div');
  notification.className = `notification ${type}`;
  notification.innerHTML = `
    <span class="notification-icon">${icons[type] || icons.info}</span>
    <span class="notification-message">${message}</span>
    <button class="notification-close" onclick="this.parentElement.remove()">×</button>
  `;

  container.appendChild(notification);

  // Auto-remove after 5 seconds
  setTimeout(() => {
    if (notification.parentElement) {
      notification.classList.add('removing');
      setTimeout(() => notification.remove(), 300);
    }
  }, 5000);
}

// ============================================
// Formatting Functions
// ============================================

function formatPrice(number) {
  if (!number && number !== 0) return '0 VND';
  return new Intl.NumberFormat('vi-VN').format(number) + ' VND';
}

function formatDate(dateString) {
  if (!dateString) return '';
  const date = new Date(dateString);
  const options = { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' };
  return date.toLocaleDateString('vi-VN', options);
}

function formatDateShort(dateString) {
  if (!dateString) return '';
  const date = new Date(dateString);
  return date.toLocaleDateString('vi-VN', { day: '2-digit', month: '2-digit', year: 'numeric' });
}

function formatTime(dateString) {
  if (!dateString) return '';
  const date = new Date(dateString);
  return date.toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit', hour12: false });
}

function formatDuration(minutes) {
  if (!minutes) return '';
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  return `${h}h ${m > 0 ? m + 'm' : ''}`.trim();
}

// ============================================
// Auth Functions
// ============================================

function checkAuth() {
  const token = localStorage.getItem('token');
  const userStr = localStorage.getItem('user');
  if (token && userStr) {
    try {
      return JSON.parse(userStr);
    } catch (e) {
      return null;
    }
  }
  return null;
}

function requireAuth() {
  const user = checkAuth();
  if (!user) {
    window.location.href = '/login.html?redirect=' + encodeURIComponent(window.location.pathname + window.location.search);
    return null;
  }
  return user;
}

function logout() {
  localStorage.removeItem('token');
  localStorage.removeItem('user');
  showNotification('Đã đăng xuất thành công', 'success');
  setTimeout(() => {
    window.location.href = '/index.html';
  }, 500);
}

// ============================================
// Navbar Update
// ============================================

function updateNavbar() {
  const user = checkAuth();
  const navAuth = document.getElementById('nav-auth');
  if (!navAuth) return;

  if (user) {
    navAuth.innerHTML = `
      <a href="/my-bookings.html">📋 Đặt chỗ của tôi</a>
      <span class="navbar-nav-divider" style="color: var(--text-muted); display: flex; align-items: center; gap: 0.25rem; padding: 0.5rem 1rem; font-size: 0.875rem; color: var(--primary-light); font-weight: 600;">
        👤 ${user.full_name || user.username}
      </span>
      <button onclick="logout()" class="nav-btn" style="background: var(--accent);">Đăng xuất</button>
    `;
  } else {
    navAuth.innerHTML = `
      <a href="/my-bookings.html">📋 Đặt chỗ của tôi</a>
      <a href="/login.html" class="nav-btn">Đăng nhập</a>
      <a href="/register.html" style="color: var(--secondary);">Đăng ký</a>
    `;
  }
}

// ============================================
// Navbar scroll effect & mobile toggle
// ============================================

function initNavbar() {
  const navbar = document.querySelector('.navbar');
  const toggle = document.querySelector('.navbar-toggle');
  const navMenu = document.querySelector('.navbar-nav');

  if (navbar) {
    window.addEventListener('scroll', () => {
      navbar.classList.toggle('scrolled', window.scrollY > 50);
    });
  }

  if (toggle && navMenu) {
    toggle.addEventListener('click', () => {
      navMenu.classList.toggle('open');
      const spans = toggle.querySelectorAll('span');
      if (navMenu.classList.contains('open')) {
        spans[0].style.transform = 'rotate(45deg) translate(5px, 5px)';
        spans[1].style.opacity = '0';
        spans[2].style.transform = 'rotate(-45deg) translate(5px, -5px)';
      } else {
        spans[0].style.transform = '';
        spans[1].style.opacity = '';
        spans[2].style.transform = '';
      }
    });

    // Close on link click
    navMenu.querySelectorAll('a').forEach(link => {
      link.addEventListener('click', () => {
        navMenu.classList.remove('open');
      });
    });
  }
}

// ============================================
// Animate on Scroll
// ============================================

function initScrollAnimations() {
  const observer = new IntersectionObserver((entries) => {
    entries.forEach(entry => {
      if (entry.isIntersecting) {
        entry.target.classList.add('visible');
      }
    });
  }, { threshold: 0.1 });

  document.querySelectorAll('.animate-on-scroll').forEach(el => {
    observer.observe(el);
  });
}

// ============================================
// Confetti Effect
// ============================================

function createConfetti() {
  const container = document.createElement('div');
  container.className = 'confetti-container';
  document.body.appendChild(container);

  const colors = ['#6C63FF', '#00D4AA', '#FF6B6B', '#FFC107', '#8B83FF', '#33DDBB'];

  for (let i = 0; i < 80; i++) {
    const piece = document.createElement('div');
    piece.className = 'confetti-piece';
    piece.style.left = Math.random() * 100 + '%';
    piece.style.backgroundColor = colors[Math.floor(Math.random() * colors.length)];
    piece.style.animationDelay = Math.random() * 2 + 's';
    piece.style.animationDuration = (2 + Math.random() * 2) + 's';
    piece.style.width = (5 + Math.random() * 10) + 'px';
    piece.style.height = (5 + Math.random() * 10) + 'px';
    piece.style.borderRadius = Math.random() > 0.5 ? '50%' : '0';
    piece.style.transform = `rotate(${Math.random() * 360}deg)`;
    container.appendChild(piece);
  }

  setTimeout(() => container.remove(), 5000);
}

// ============================================
// Utility: Get URL params
// ============================================

function getUrlParam(name) {
  const params = new URLSearchParams(window.location.search);
  return params.get(name);
}

// ============================================
// Utility: Set button loading state
// ============================================

function setButtonLoading(btn, loading) {
  if (loading) {
    btn.disabled = true;
    btn.dataset.originalText = btn.innerHTML;
    btn.innerHTML = `<span class="spinner spinner-sm"></span>`;
  } else {
    btn.disabled = false;
    btn.innerHTML = btn.dataset.originalText || btn.innerHTML;
  }
}

// ============================================
// Initialize on DOMContentLoaded
// ============================================

document.addEventListener('DOMContentLoaded', () => {
  updateNavbar();
  initNavbar();
  initScrollAnimations();
});
