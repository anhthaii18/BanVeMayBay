/* ============================================
   SkyBooking ✈️ - Payment Page Logic
   ============================================ */

let currentBooking = null;
let selectedPaymentMethod = 'credit_card';

document.addEventListener('DOMContentLoaded', () => {
  const user = requireAuth();
  if (!user) return;

  const bookingId = getUrlParam('bookingId');
  if (!bookingId) {
    showNotification('Không tìm thấy thông tin đặt vé', 'error');
    setTimeout(() => window.location.href = '/my-bookings.html', 1500);
    return;
  }

  loadBookingDetails(bookingId);
  initPaymentMethods();
  initPaymentForm();
});

// ============================================
// Load Booking Details
// ============================================

async function loadBookingDetails(bookingId) {
  const container = document.getElementById('booking-summary');
  container.innerHTML = `
    <div class="loading-section" style="padding: 2rem;">
      <div class="spinner"></div>
      <p>Đang tải thông tin đặt vé...</p>
    </div>
  `;

  try {
    const data = await apiGet(`/api/bookings/${bookingId}`);
    currentBooking = data.booking || data;
    renderBookingSummary(currentBooking);
  } catch (error) {
    container.innerHTML = `
      <div class="alert alert-error">
        ❌ ${error.message || 'Không thể tải thông tin đặt vé'}
      </div>
    `;
  }
}

function renderBookingSummary(booking) {
  const container = document.getElementById('booking-summary');
  const flight = booking.flight || booking;

  const bookingCode = booking.booking_code || booking.code || 'N/A';
  const passengerName = booking.passenger_name || booking.name || '';
  const seatClass = booking.seat_class || 'economy';
  const totalPrice = booking.total_price || booking.total || booking.price || 0;
  const depCode = flight.departure_airport_code || flight.departure_code || '';
  const arrCode = flight.arrival_airport_code || flight.arrival_code || '';
  const depTime = formatTime(flight.departure_time);
  const arrTime = formatTime(flight.arrival_time);
  const depDate = formatDateShort(flight.departure_time);
  const airline = flight.airline || flight.airline_name || 'SkyBooking Air';

  const classLabels = {
    economy: 'Phổ thông',
    business: 'Thương gia',
    first: 'Hạng nhất'
  };

  container.innerHTML = `
    <div style="display: flex; align-items: center; justify-content: space-between; margin-bottom: 1.5rem; flex-wrap: wrap; gap: 0.5rem;">
      <div>
        <div style="font-size: 0.75rem; color: var(--text-muted); text-transform: uppercase; letter-spacing: 0.1em;">Mã đặt vé</div>
        <div class="booking-code">${bookingCode}</div>
      </div>
      <span class="badge badge-warning">⏳ Chờ thanh toán</span>
    </div>
    <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 1rem; margin-bottom: 1.5rem;">
      <div class="booking-detail">
        <span class="detail-label">Hành khách</span>
        <span class="detail-value">👤 ${passengerName}</span>
      </div>
      <div class="booking-detail">
        <span class="detail-label">Hạng ghế</span>
        <span class="detail-value">💺 ${classLabels[seatClass] || seatClass}</span>
      </div>
      <div class="booking-detail">
        <span class="detail-label">Chuyến bay</span>
        <span class="detail-value">✈️ ${airline}</span>
      </div>
      <div class="booking-detail">
        <span class="detail-label">Ngày bay</span>
        <span class="detail-value">📅 ${depDate}</span>
      </div>
    </div>
    <div style="background: var(--surface); border-radius: var(--radius-md); padding: 1rem; display: flex; align-items: center; justify-content: space-around; text-align: center;">
      <div>
        <div style="font-size: 1.25rem; font-weight: 700;">${depTime}</div>
        <div style="font-size: 1.5rem; font-weight: 800;">${depCode}</div>
      </div>
      <div style="color: var(--text-muted);">→ ✈ →</div>
      <div>
        <div style="font-size: 1.25rem; font-weight: 700;">${arrTime}</div>
        <div style="font-size: 1.5rem; font-weight: 800;">${arrCode}</div>
      </div>
    </div>
    <div style="margin-top: 1.5rem; padding-top: 1.5rem; border-top: 1px solid var(--border); display: flex; justify-content: space-between; align-items: center;">
      <span style="font-size: 1rem; font-weight: 600; color: var(--text-secondary);">Tổng thanh toán</span>
      <span style="font-size: 1.5rem; font-weight: 800; color: var(--secondary);">${formatPrice(totalPrice)}</span>
    </div>
  `;
}

// ============================================
// Payment Methods
// ============================================

function initPaymentMethods() {
  document.querySelectorAll('.payment-method-card').forEach(card => {
    card.addEventListener('click', () => {
      document.querySelectorAll('.payment-method-card').forEach(c => c.classList.remove('selected'));
      card.classList.add('selected');
      selectedPaymentMethod = card.dataset.method;
      showPaymentDetails(selectedPaymentMethod);
    });
  });

  // Default selection
  showPaymentDetails('credit_card');
}

function showPaymentDetails(method) {
  document.querySelectorAll('.payment-detail-section').forEach(s => s.classList.add('hidden'));
  const section = document.getElementById(`payment-${method}`);
  if (section) section.classList.remove('hidden');
}

// ============================================
// Payment Form
// ============================================

function initPaymentForm() {
  const form = document.getElementById('payment-form');
  if (form) {
    form.addEventListener('submit', handlePayment);
  }

  // Card number formatting
  const cardInput = document.getElementById('card-number');
  if (cardInput) {
    cardInput.addEventListener('input', (e) => {
      let value = e.target.value.replace(/\D/g, '');
      value = value.replace(/(.{4})/g, '$1 ').trim();
      e.target.value = value.substring(0, 19);
    });
  }

  // Expiry formatting
  const expiryInput = document.getElementById('card-expiry');
  if (expiryInput) {
    expiryInput.addEventListener('input', (e) => {
      let value = e.target.value.replace(/\D/g, '');
      if (value.length >= 2) {
        value = value.substring(0, 2) + '/' + value.substring(2, 4);
      }
      e.target.value = value;
    });
  }

  // CVV max length
  const cvvInput = document.getElementById('card-cvv');
  if (cvvInput) {
    cvvInput.addEventListener('input', (e) => {
      e.target.value = e.target.value.replace(/\D/g, '').substring(0, 4);
    });
  }
}

// ============================================
// Handle Payment
// ============================================

async function handlePayment(e) {
  e.preventDefault();
  const btn = e.target.querySelector('button[type="submit"]');

  if (!currentBooking) {
    showNotification('Thông tin đặt vé chưa được tải', 'error');
    return;
  }

  // Validate based on selected method
  if (selectedPaymentMethod === 'credit_card') {
    const cardNumber = document.getElementById('card-number').value.replace(/\s/g, '');
    const expiry = document.getElementById('card-expiry').value;
    const cvv = document.getElementById('card-cvv').value;

    if (!cardNumber || cardNumber.length < 16) {
      showNotification('Vui lòng nhập số thẻ hợp lệ', 'error');
      return;
    }
    if (!expiry || expiry.length < 5) {
      showNotification('Vui lòng nhập ngày hết hạn hợp lệ (MM/YY)', 'error');
      return;
    }
    if (!cvv || cvv.length < 3) {
      showNotification('Vui lòng nhập mã CVV hợp lệ', 'error');
      return;
    }
  }

  setButtonLoading(btn, true);

  try {
    const bookingId = currentBooking.id || getUrlParam('bookingId');
    const paymentData = {
      booking_id: parseInt(bookingId),
      method: selectedPaymentMethod,
      amount: currentBooking.total_price || currentBooking.total || currentBooking.price || 0
    };

    await apiPost('/api/payments', paymentData);

    // Show success state
    showPaymentSuccess();
  } catch (error) {
    showNotification(error.message || 'Thanh toán thất bại. Vui lòng thử lại.', 'error');
  } finally {
    setButtonLoading(btn, false);
  }
}

// ============================================
// Payment Success
// ============================================

function showPaymentSuccess() {
  const main = document.getElementById('payment-content');
  const bookingCode = currentBooking.booking_code || currentBooking.code || 'SKY-XXXXX';

  main.innerHTML = `
    <div class="glass-card-static success-state" style="max-width: 600px; margin: 0 auto;">
      <div class="success-icon">✅</div>
      <h2>Thanh toán thành công!</h2>
      <p style="font-size: 1rem; color: var(--text-secondary);">
        Cảm ơn bạn đã đặt vé với SkyBooking. Vé điện tử đã được gửi đến email của bạn.
      </p>
      <div class="success-booking-code">${bookingCode}</div>
      <p style="font-size: 0.875rem; color: var(--text-muted);">
        Vui lòng lưu mã đặt vé này để tra cứu hoặc quản lý đặt chỗ.
      </p>
      <div style="display: flex; gap: 1rem; justify-content: center; margin-top: 2rem; flex-wrap: wrap;">
        <a href="/my-bookings.html" class="btn btn-primary btn-lg">📋 Xem đặt chỗ của tôi</a>
        <a href="/index.html" class="btn btn-ghost btn-lg">🏠 Về trang chủ</a>
      </div>
    </div>
  `;

  createConfetti();
}
