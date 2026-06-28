// Dashboard page logic
document.addEventListener('DOMContentLoaded', () => {
  loadDashboard();
});

async function loadDashboard() {
  try {
    // Load overview stats
    const overview = await AdminAPI.get('/api/stats/overview');
    if (overview) {
      renderStats(overview);
      renderRecentBookings(overview.recentBookings || []);
    }
  } catch (err) {
    console.error('Dashboard overview error:', err);
    showNotification('Không thể tải dữ liệu tổng quan: ' + err.message, 'error');
  }

  try {
    // Load revenue chart data
    const revenueData = await AdminAPI.get('/api/stats/revenue?period=daily');
    if (revenueData) {
      renderRevenueChart(revenueData);
    }
  } catch (err) {
    console.error('Revenue chart error:', err);
  }
}

function renderStats(data) {
  // Total Revenue
  const revenueEl = document.getElementById('statRevenue');
  if (revenueEl && data.totalRevenue != null) {
    animatePrice(revenueEl, data.totalRevenue);
  }

  // Total Bookings
  const bookingsEl = document.getElementById('statBookings');
  if (bookingsEl && data.totalBookings != null) {
    animateCounter(bookingsEl, data.totalBookings);
  }

  // Flights Today
  const flightsEl = document.getElementById('statFlights');
  if (flightsEl && data.flightsToday != null) {
    animateCounter(flightsEl, data.flightsToday);
  }

  // Total Users
  const usersEl = document.getElementById('statUsers');
  if (usersEl && data.totalUsers != null) {
    animateCounter(usersEl, data.totalUsers);
  }

  // Booking status chart
  if (data.bookingsByStatus) {
    renderBookingStatusChart(data.bookingsByStatus);
  }
}

function renderRecentBookings(bookings) {
  const tbody = document.getElementById('recentBookingsBody');
  if (!tbody) return;

  if (!bookings || bookings.length === 0) {
    tbody.innerHTML = '<tr class="empty-row"><td colspan="6">Chưa có đặt vé nào</td></tr>';
    return;
  }

  tbody.innerHTML = bookings.slice(0, 10).map(b => `
    <tr>
      <td><strong>${b.booking_code || b.bookingCode || b._id || '—'}</strong></td>
      <td>${b.user_name || b.passenger_name || b.user?.fullName || b.passengerName || b.user?.username || '—'}</td>
      <td>${b.flight_number || b.flight?.flightNumber || '—'}</td>
      <td>${formatDate(b.created_at || b.createdAt || b.bookingDate)}</td>
      <td>${statusBadge(b.status)}</td>
      <td><strong>${formatPrice(b.total_price || b.totalPrice || b.totalAmount)}</strong></td>
    </tr>
  `).join('');
}

let revenueChartInstance = null;
function renderRevenueChart(data) {
  const ctx = document.getElementById('revenueChart');
  if (!ctx) return;

  const labels = (data.data || data).map(d => {
    if (d.date) return new Date(d.date).toLocaleDateString('vi-VN', { day: '2-digit', month: '2-digit' });
    if (d._id) return d._id;
    return '—';
  });

  const values = (data.data || data).map(d => d.revenue || d.total || d.amount || 0);

  if (revenueChartInstance) revenueChartInstance.destroy();

  revenueChartInstance = new Chart(ctx, {
    type: 'line',
    data: {
      labels: labels,
      datasets: [{
        label: 'Doanh thu (VNĐ)',
        data: values,
        borderColor: '#6C63FF',
        backgroundColor: 'rgba(108, 99, 255, 0.1)',
        borderWidth: 2,
        fill: true,
        tension: 0.4,
        pointBackgroundColor: '#6C63FF',
        pointBorderColor: '#fff',
        pointBorderWidth: 2,
        pointRadius: 4,
        pointHoverRadius: 6
      }]
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      plugins: {
        legend: {
          labels: { color: '#8b949e', font: { family: 'Inter' } }
        },
        tooltip: {
          callbacks: {
            label: ctx => 'Doanh thu: ' + formatPrice(ctx.raw)
          }
        }
      },
      scales: {
        x: {
          ticks: { color: '#8b949e', font: { family: 'Inter', size: 11 }, maxRotation: 45 },
          grid: { color: 'rgba(48, 54, 61, 0.5)' }
        },
        y: {
          ticks: {
            color: '#8b949e',
            font: { family: 'Inter', size: 11 },
            callback: v => (v / 1000000).toFixed(0) + 'M'
          },
          grid: { color: 'rgba(48, 54, 61, 0.5)' }
        }
      }
    }
  });
}

let bookingStatusChartInstance = null;
function renderBookingStatusChart(statusData) {
  const ctx = document.getElementById('bookingStatusChart');
  if (!ctx) return;

  let labels, values;
  if (Array.isArray(statusData)) {
    labels = statusData.map(s => s._id || s.status || '—');
    values = statusData.map(s => s.count || s.total || 0);
  } else {
    labels = Object.keys(statusData);
    values = Object.values(statusData);
  }

  const statusLabels = {
    'confirmed': 'Đã xác nhận',
    'pending': 'Chờ xử lý',
    'cancelled': 'Đã hủy'
  };
  labels = labels.map(l => statusLabels[l] || l);

  if (bookingStatusChartInstance) bookingStatusChartInstance.destroy();

  bookingStatusChartInstance = new Chart(ctx, {
    type: 'doughnut',
    data: {
      labels: labels,
      datasets: [{
        data: values,
        backgroundColor: ['#00D4AA', '#FFB347', '#FF6B6B', '#6C63FF', '#54a0ff'],
        borderColor: '#161b22',
        borderWidth: 3
      }]
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      plugins: {
        legend: {
          position: 'bottom',
          labels: { color: '#8b949e', font: { family: 'Inter', size: 12 }, padding: 16 }
        }
      }
    }
  });
}
