/* ============================================
   ADMIN SHARED UTILITIES
   ============================================ */

// --- Auth Check ---
(function checkAdminAuth() {
  const token = localStorage.getItem('token');
  const user = JSON.parse(localStorage.getItem('user') || 'null');
  if (!token || !user) {
    window.location.href = '/login.html';
    return;
  }
  if (user.role !== 'admin') {
    alert('⚠️ Bạn đang đăng nhập bằng tài khoản Khách Hàng. Vui lòng đăng xuất và đăng nhập bằng tài khoản Admin để truy cập trang này.');
    window.location.href = '/index.html';
    return;
  }
  // Set user info in header
  document.addEventListener('DOMContentLoaded', () => {
    const nameEl = document.getElementById('adminUserName');
    if (nameEl) nameEl.textContent = user.fullName || user.username || 'Admin';
    const avatarEl = document.getElementById('adminUserAvatar');
    if (avatarEl) avatarEl.textContent = (user.fullName || user.username || 'A').charAt(0).toUpperCase();
  });
})();

// --- API Helpers ---
const AdminAPI = {
  getToken() {
    return localStorage.getItem('token');
  },

  getHeaders() {
    return {
      'Content-Type': 'application/json',
      'Authorization': `Bearer ${this.getToken()}`
    };
  },

  async request(url, options = {}) {
    try {
      const res = await fetch(url, {
        headers: this.getHeaders(),
        ...options
      });
      if (res.status === 401 || res.status === 403) {
        localStorage.removeItem('token');
        localStorage.removeItem('user');
        window.location.href = '/login.html';
        return null;
      }
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.message || data.error || `HTTP ${res.status}`);
      }
      return data;
    } catch (err) {
      if (err.message.includes('Failed to fetch')) {
        throw new Error('Không thể kết nối đến server');
      }
      throw err;
    }
  },

  get(url) {
    return this.request(url);
  },

  post(url, body) {
    return this.request(url, { method: 'POST', body: JSON.stringify(body) });
  },

  put(url, body) {
    return this.request(url, { method: 'PUT', body: JSON.stringify(body) });
  },

  delete(url) {
    return this.request(url, { method: 'DELETE' });
  }
};

// --- Formatters ---
function formatPrice(amount) {
  if (amount == null) return '0 ₫';
  return new Intl.NumberFormat('vi-VN', { style: 'currency', currency: 'VND' }).format(amount);
}

function formatDate(dateStr) {
  if (!dateStr) return '—';
  const d = new Date(dateStr);
  return d.toLocaleDateString('vi-VN', { day: '2-digit', month: '2-digit', year: 'numeric' });
}

function formatDateTime(dateStr) {
  if (!dateStr) return '—';
  const d = new Date(dateStr);
  return d.toLocaleDateString('vi-VN', {
    day: '2-digit', month: '2-digit', year: 'numeric',
    hour: '2-digit', minute: '2-digit'
  });
}

function formatDateTimeLocal(dateStr) {
  if (!dateStr) return '';
  const d = new Date(dateStr);
  const pad = n => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

function statusBadge(status) {
  const map = {
    'confirmed': { cls: 'badge-success', label: 'Đã xác nhận' },
    'pending': { cls: 'badge-warning', label: 'Chờ xử lý' },
    'cancelled': { cls: 'badge-danger', label: 'Đã hủy' },
    'active': { cls: 'badge-success', label: 'Hoạt động' },
    'inactive': { cls: 'badge-danger', label: 'Ngưng' },
    'scheduled': { cls: 'badge-info', label: 'Đã lên lịch' },
    'completed': { cls: 'badge-success', label: 'Hoàn thành' },
    'delayed': { cls: 'badge-warning', label: 'Trễ' }
  };
  const s = (status || '').toLowerCase();
  const info = map[s] || { cls: 'badge-info', label: status || '—' };
  return `<span class="badge ${info.cls}">${info.label}</span>`;
}

// --- Sidebar Toggle ---
document.addEventListener('DOMContentLoaded', () => {
  const toggle = document.getElementById('sidebarToggle');
  const sidebar = document.getElementById('sidebar');
  const overlay = document.getElementById('sidebarOverlay');

  if (toggle && sidebar) {
    toggle.addEventListener('click', () => {
      sidebar.classList.toggle('open');
      if (overlay) overlay.classList.toggle('active');
    });
  }

  if (overlay) {
    overlay.addEventListener('click', () => {
      sidebar.classList.remove('open');
      overlay.classList.remove('active');
    });
  }
});

// --- Logout ---
function adminLogout() {
  localStorage.removeItem('token');
  localStorage.removeItem('user');
  window.location.href = '/login.html';
}

// --- Modal Helpers ---
function openModal(id) {
  const modal = document.getElementById(id);
  if (modal) {
    modal.classList.add('active');
    document.body.style.overflow = 'hidden';
  }
}

function closeModal(id) {
  const modal = document.getElementById(id);
  if (modal) {
    modal.classList.remove('active');
    document.body.style.overflow = '';
  }
}

// Close modal on overlay click
document.addEventListener('click', (e) => {
  if (e.target.classList.contains('modal-overlay') && e.target.classList.contains('active')) {
    e.target.classList.remove('active');
    document.body.style.overflow = '';
  }
});

// Close modal on ESC
document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape') {
    document.querySelectorAll('.modal-overlay.active').forEach(m => {
      m.classList.remove('active');
    });
    document.body.style.overflow = '';
  }
});

// --- Toast Notifications ---
function showNotification(message, type = 'info') {
  let container = document.querySelector('.toast-container');
  if (!container) {
    container = document.createElement('div');
    container.className = 'toast-container';
    document.body.appendChild(container);
  }

  const icons = {
    success: '✅',
    error: '❌',
    warning: '⚠️',
    info: 'ℹ️'
  };

  const toast = document.createElement('div');
  toast.className = `toast toast-${type}`;
  toast.innerHTML = `
    <span class="toast-icon">${icons[type] || icons.info}</span>
    <span class="toast-message">${message}</span>
    <button class="toast-close" onclick="this.parentElement.remove()">✕</button>
  `;

  container.appendChild(toast);

  setTimeout(() => {
    toast.classList.add('removing');
    setTimeout(() => toast.remove(), 300);
  }, 4000);
}

// --- Loading Overlay ---
function showLoading() {
  let overlay = document.querySelector('.loading-overlay');
  if (!overlay) {
    overlay = document.createElement('div');
    overlay.className = 'loading-overlay';
    overlay.innerHTML = '<div class="spinner"></div>';
    document.body.appendChild(overlay);
  }
  overlay.classList.add('active');
}

function hideLoading() {
  const overlay = document.querySelector('.loading-overlay');
  if (overlay) overlay.classList.remove('active');
}

// --- Pagination Renderer ---
function renderPagination(containerId, currentPage, totalPages, onPageChange) {
  const container = document.getElementById(containerId);
  if (!container || totalPages <= 1) {
    if (container) container.innerHTML = '';
    return;
  }

  let html = '';
  html += `<button ${currentPage === 1 ? 'disabled' : ''} onclick="${onPageChange}(${currentPage - 1})">‹</button>`;

  const maxVisible = 5;
  let start = Math.max(1, currentPage - Math.floor(maxVisible / 2));
  let end = Math.min(totalPages, start + maxVisible - 1);
  if (end - start < maxVisible - 1) start = Math.max(1, end - maxVisible + 1);

  if (start > 1) {
    html += `<button onclick="${onPageChange}(1)">1</button>`;
    if (start > 2) html += '<span class="page-info">…</span>';
  }

  for (let i = start; i <= end; i++) {
    html += `<button class="${i === currentPage ? 'active' : ''}" onclick="${onPageChange}(${i})">${i}</button>`;
  }

  if (end < totalPages) {
    if (end < totalPages - 1) html += '<span class="page-info">…</span>';
    html += `<button onclick="${onPageChange}(${totalPages})">${totalPages}</button>`;
  }

  html += `<button ${currentPage === totalPages ? 'disabled' : ''} onclick="${onPageChange}(${currentPage + 1})">›</button>`;

  container.innerHTML = html;
}

// --- Counter Animation ---
function animateCounter(el, target, duration = 1500) {
  const start = 0;
  const startTime = performance.now();

  function update(currentTime) {
    const elapsed = currentTime - startTime;
    const progress = Math.min(elapsed / duration, 1);
    const eased = 1 - Math.pow(1 - progress, 3); // ease out cubic
    const current = Math.floor(start + (target - start) * eased);
    el.textContent = current.toLocaleString('vi-VN');
    if (progress < 1) requestAnimationFrame(update);
  }

  requestAnimationFrame(update);
}

function animatePrice(el, target, duration = 1500) {
  const start = 0;
  const startTime = performance.now();

  function update(currentTime) {
    const elapsed = currentTime - startTime;
    const progress = Math.min(elapsed / duration, 1);
    const eased = 1 - Math.pow(1 - progress, 3);
    const current = Math.floor(start + (target - start) * eased);
    el.textContent = formatPrice(current);
    if (progress < 1) requestAnimationFrame(update);
  }

  requestAnimationFrame(update);
}

// --- Sidebar HTML Generator ---
function getSidebarHTML(activePage) {
  const links = [
    { href: '/admin/', icon: '📊', label: 'Dashboard', id: 'dashboard' },
    { href: '/admin/flights.html', icon: '✈️', label: 'Chuyến bay', id: 'flights' },
    { href: '/admin/bookings.html', icon: '🎫', label: 'Đặt vé', id: 'bookings' },
    { href: '/admin/airports.html', icon: '🏢', label: 'Sân bay', id: 'airports' },
    { href: '/admin/airlines.html', icon: '🛩️', label: 'Hãng bay', id: 'airlines' },
    { href: '/admin/users.html', icon: '👥', label: 'Người dùng', id: 'users' },
    { href: '/admin/reports.html', icon: '📈', label: 'Báo cáo', id: 'reports' },
  ];

  let nav = links.map(l =>
    `<a href="${l.href}" class="${l.id === activePage ? 'active' : ''}"><span class="nav-icon">${l.icon}</span>${l.label}</a>`
  ).join('\n          ');

  return nav;
}
