// Reports charts logic
let reportChartInstance = null;

document.addEventListener('DOMContentLoaded', () => {
  // Set default date range (last 30 days)
  const now = new Date();
  const thirtyDaysAgo = new Date(now);
  thirtyDaysAgo.setDate(thirtyDaysAgo.getDate() - 30);

  const pad = n => String(n).padStart(2, '0');
  document.getElementById('reportTo').value = `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
  document.getElementById('reportFrom').value = `${thirtyDaysAgo.getFullYear()}-${pad(thirtyDaysAgo.getMonth() + 1)}-${pad(thirtyDaysAgo.getDate())}`;

  loadReport();
});

async function loadReport() {
  const period = document.getElementById('reportPeriod').value;
  const from = document.getElementById('reportFrom').value;
  const to = document.getElementById('reportTo').value;

  let url = `/api/stats/revenue?period=${period}`;
  if (from) url += `&from=${from}`;
  if (to) url += `&to=${to}`;

  try {
    showLoading();
    const data = await AdminAPI.get(url);
    if (data) {
      renderReportStats(data);
      renderReportChart(data, period);
    }
  } catch (err) {
    showNotification('Lỗi tải báo cáo: ' + err.message, 'error');
  } finally {
    hideLoading();
  }
}

function renderReportStats(data) {
  const items = data.revenueData || data.data || data;

  let totalRevenue = 0;
  let totalBookings = 0;

  if (Array.isArray(items)) {
    items.forEach(d => {
      totalRevenue += d.revenue || d.total || d.amount || 0;
      totalBookings += d.payment_count || d.bookings || d.count || 0;
    });
  } else if (data.totalRevenue != null) {
    totalRevenue = data.totalRevenue;
    totalBookings = data.totalBookings || 0;
  }

  const avgPrice = totalBookings > 0 ? Math.round(totalRevenue / totalBookings) : 0;

  const revEl = document.getElementById('reportTotalRevenue');
  const bookEl = document.getElementById('reportTotalBookings');
  const avgEl = document.getElementById('reportAvgPrice');

  if (revEl) animatePrice(revEl, totalRevenue);
  if (bookEl) animateCounter(bookEl, totalBookings);
  if (avgEl) animatePrice(avgEl, avgPrice);
}

function renderReportChart(data, period) {
  const ctx = document.getElementById('reportChart');
  if (!ctx) return;

  const items = data.revenueData || data.data || data;
  if (!Array.isArray(items)) return;

  const labels = items.map(d => {
    const dateVal = d.period || d.date;
    if (dateVal) {
      if (period === 'monthly') return new Date(dateVal).toLocaleDateString('vi-VN', { month: 'short', year: 'numeric' });
      if (period === 'yearly') return dateVal.toString();
      return new Date(dateVal).toLocaleDateString('vi-VN', { day: '2-digit', month: '2-digit' });
    }
    if (d._id) {
      if (typeof d._id === 'object') {
        if (d._id.year && d._id.month) return `${pad2(d._id.month)}/${d._id.year}`;
        if (d._id.year) return d._id.year.toString();
      }
      return d._id.toString();
    }
    return '—';
  });

  const revenues = items.map(d => d.revenue || d.total || d.amount || 0);
  const bookings = items.map(d => d.payment_count || d.bookings || d.count || 0);

  if (reportChartInstance) reportChartInstance.destroy();

  reportChartInstance = new Chart(ctx, {
    type: 'bar',
    data: {
      labels: labels,
      datasets: [
        {
          label: 'Doanh thu (VNĐ)',
          data: revenues,
          backgroundColor: 'rgba(108, 99, 255, 0.7)',
          borderColor: '#6C63FF',
          borderWidth: 1,
          borderRadius: 4,
          yAxisID: 'y'
        },
        {
          label: 'Số đặt vé',
          data: bookings,
          type: 'line',
          borderColor: '#00D4AA',
          backgroundColor: 'rgba(0, 212, 170, 0.1)',
          borderWidth: 2,
          pointBackgroundColor: '#00D4AA',
          pointBorderColor: '#fff',
          pointBorderWidth: 2,
          pointRadius: 4,
          tension: 0.4,
          fill: false,
          yAxisID: 'y1'
        }
      ]
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      interaction: {
        mode: 'index',
        intersect: false
      },
      plugins: {
        legend: {
          labels: { color: '#8b949e', font: { family: 'Inter', size: 12 } }
        },
        tooltip: {
          callbacks: {
            label: function (ctx) {
              if (ctx.datasetIndex === 0) return 'Doanh thu: ' + formatPrice(ctx.raw);
              return 'Đặt vé: ' + ctx.raw;
            }
          }
        }
      },
      scales: {
        x: {
          ticks: { color: '#8b949e', font: { family: 'Inter', size: 11 }, maxRotation: 45 },
          grid: { color: 'rgba(48, 54, 61, 0.5)' }
        },
        y: {
          position: 'left',
          ticks: {
            color: '#8b949e',
            font: { family: 'Inter', size: 11 },
            callback: v => (v / 1000000).toFixed(0) + 'M'
          },
          grid: { color: 'rgba(48, 54, 61, 0.5)' },
          title: {
            display: true,
            text: 'Doanh thu (VNĐ)',
            color: '#8b949e',
            font: { family: 'Inter', size: 12 }
          }
        },
        y1: {
          position: 'right',
          ticks: {
            color: '#00D4AA',
            font: { family: 'Inter', size: 11 }
          },
          grid: { drawOnChartArea: false },
          title: {
            display: true,
            text: 'Số đặt vé',
            color: '#00D4AA',
            font: { family: 'Inter', size: 12 }
          }
        }
      }
    }
  });
}

function pad2(n) { return String(n).padStart(2, '0'); }
