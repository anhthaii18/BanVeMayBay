// Bookings management logic
let allBookings = [];
let filteredBookings = [];
let bookingPage = 1;
const bookingPageSize = 10;

document.addEventListener('DOMContentLoaded', () => {
  loadBookings();
});

async function loadBookings() {
  try {
    showLoading();
    const data = await AdminAPI.get('/api/bookings');
    allBookings = Array.isArray(data) ? data : (data?.data || data?.bookings || []);
    filterBookings();
  } catch (err) {
    showNotification('Lỗi tải danh sách đặt vé: ' + err.message, 'error');
  } finally {
    hideLoading();
  }
}

function filterBookings() {
  const search = (document.getElementById('searchBooking')?.value || '').toLowerCase();
  const status = document.getElementById('filterBookingStatus')?.value || '';

  filteredBookings = allBookings.filter(b => {
    const code = (b.booking_code || b.bookingCode || b._id || '').toLowerCase();
    const matchSearch = !search || code.includes(search);
    const matchStatus = !status || (b.status || '').toLowerCase() === status;
    return matchSearch && matchStatus;
  });

  bookingPage = 1;
  renderBookingsTable();
}

function renderBookingsTable() {
  const tbody = document.getElementById('bookingsTableBody');
  if (!tbody) return;

  const totalPages = Math.ceil(filteredBookings.length / bookingPageSize);
  const start = (bookingPage - 1) * bookingPageSize;
  const pageData = filteredBookings.slice(start, start + bookingPageSize);

  if (pageData.length === 0) {
    tbody.innerHTML = '<tr class="empty-row"><td colspan="8">Không tìm thấy đặt vé nào</td></tr>';
    renderPagination('bookingsPagination', bookingPage, 0, 'goToBookingPage');
    return;
  }

  tbody.innerHTML = pageData.map(b => {
    const customerName = b.user_name || b.passenger_name || b.user?.fullName || b.passengerName || b.user?.username || '—';
    const flightNum = b.flight_number || b.flight?.flightNumber || '—';
    const seatClass = b.seat_class || b.seatClass || b.class || 'Economy';

    return `<tr>
      <td><strong>${b.booking_code || b.bookingCode || b._id || '—'}</strong></td>
      <td>${customerName}</td>
      <td>${flightNum}</td>
      <td>${seatClass}</td>
      <td><strong>${formatPrice(b.total_price || b.totalPrice || b.totalAmount || b.price)}</strong></td>
      <td>${statusBadge(b.status)}</td>
      <td>${formatDate(b.created_at || b.createdAt || b.bookingDate)}</td>
      <td>
        <div class="btn-group">
          <button class="btn btn-secondary btn-icon btn-sm" title="Chi tiết" onclick="viewBooking('${b.id || b._id}')">👁️</button>
          ${(b.status || '').toLowerCase() === 'pending' ? `
            <button class="btn btn-success btn-sm" onclick="updateBookingStatus('${b.id || b._id}', 'confirmed')">✓ Xác nhận</button>
            <button class="btn btn-danger btn-sm" onclick="updateBookingStatus('${b.id || b._id}', 'cancelled')">✗ Hủy</button>
          ` : ''}
        </div>
      </td>
    </tr>`;
  }).join('');

  renderPagination('bookingsPagination', bookingPage, totalPages, 'goToBookingPage');
}

function goToBookingPage(page) {
  bookingPage = page;
  renderBookingsTable();
}

function viewBooking(id) {
  const booking = allBookings.find(b => (b.id || b._id) == id);
  if (!booking) return;

  const customerName = booking.user_name || booking.passenger_name || booking.user?.fullName || booking.passengerName || booking.user?.username || '—';
  const customerEmail = booking.passenger_email || booking.user?.email || booking.email || '—';
  const flightNum = booking.flight_number || booking.flight?.flightNumber || '—';

  const content = document.getElementById('bookingDetailContent');
  content.innerHTML = `
    <div class="detail-row">
      <span class="detail-label">Mã đặt vé</span>
      <span class="detail-value">${booking.booking_code || booking.bookingCode || booking._id || '—'}</span>
    </div>
    <div class="detail-row">
      <span class="detail-label">Khách hàng</span>
      <span class="detail-value">${customerName}</span>
    </div>
    <div class="detail-row">
      <span class="detail-label">Email</span>
      <span class="detail-value">${customerEmail}</span>
    </div>
    <div class="detail-row">
      <span class="detail-label">Chuyến bay</span>
      <span class="detail-value">${flightNum}</span>
    </div>
    <div class="detail-row">
      <span class="detail-label">Hạng ghế</span>
      <span class="detail-value">${booking.seat_class || booking.seatClass || booking.class || 'Economy'}</span>
    </div>
    <div class="detail-row">
      <span class="detail-label">Số ghế</span>
      <span class="detail-value">${booking.seat_number || booking.seatNumber || '—'}</span>
    </div>
    <div class="detail-row">
      <span class="detail-label">Số hành khách</span>
      <span class="detail-value">${booking.passengers || booking.numPassengers || 1}</span>
    </div>
    <div class="detail-row">
      <span class="detail-label">Số tiền</span>
      <span class="detail-value" style="color: var(--secondary); font-size: 16px;">${formatPrice(booking.total_price || booking.totalPrice || booking.totalAmount || booking.price)}</span>
    </div>
    <div class="detail-row">
      <span class="detail-label">Trạng thái</span>
      <span class="detail-value">${statusBadge(booking.status)}</span>
    </div>
    <div class="detail-row">
      <span class="detail-label">Ngày đặt</span>
      <span class="detail-value">${formatDateTime(booking.created_at || booking.createdAt || booking.bookingDate)}</span>
    </div>
  `;

  const footer = document.getElementById('bookingDetailFooter');
  if ((booking.status || '').toLowerCase() === 'pending') {
    footer.innerHTML = `
      <button class="btn btn-secondary" onclick="closeModal('bookingDetailModal')">Đóng</button>
      <button class="btn btn-success" onclick="updateBookingStatus('${booking.id || booking._id}', 'confirmed'); closeModal('bookingDetailModal');">✓ Xác nhận</button>
      <button class="btn btn-danger" onclick="updateBookingStatus('${booking.id || booking._id}', 'cancelled'); closeModal('bookingDetailModal');">✗ Hủy vé</button>
    `;
  } else {
    footer.innerHTML = `<button class="btn btn-secondary" onclick="closeModal('bookingDetailModal')">Đóng</button>`;
  }

  openModal('bookingDetailModal');
}

async function updateBookingStatus(id, status) {
  try {
    showLoading();
    await AdminAPI.put(`/api/bookings/${id}/status`, { status });
    const statusText = status === 'confirmed' ? 'xác nhận' : 'hủy';
    showNotification(`Đã ${statusText} đặt vé thành công!`, 'success');
    await loadBookings();
  } catch (err) {
    showNotification('Lỗi cập nhật trạng thái: ' + err.message, 'error');
  } finally {
    hideLoading();
  }
}
