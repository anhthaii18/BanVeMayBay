/* ============================================
   SkyBooking ✈️ - Booking Page Logic
   ============================================ */

let currentFlight = null;
const CLASS_MULTIPLIERS = {
  economy: 1,
  business: 1.75,
  first: 2.5
};

document.addEventListener('DOMContentLoaded', () => {
  const user = requireAuth();
  if (!user) return;

  const flightId = getUrlParam('flightId');
  if (!flightId) {
    showNotification('Không tìm thấy thông tin chuyến bay', 'error');
    setTimeout(() => window.location.href = '/search.html', 1500);
    return;
  }

  loadFlightDetails(flightId);
  initBookingForm();
});

// ============================================
// Load Flight Details
// ============================================

async function loadFlightDetails(flightId) {
  const container = document.getElementById('flight-summary');
  container.innerHTML = `
    <div class="loading-section" style="padding: 2rem;">
      <div class="spinner"></div>
      <p>Đang tải thông tin chuyến bay...</p>
    </div>
  `;

  try {
    const data = await apiGet(`/api/flights/${flightId}`);
    currentFlight = data.flight || data;
    renderFlightSummary(currentFlight);
    updatePriceBreakdown();
  } catch (error) {
    container.innerHTML = `
      <div class="alert alert-error">
        ❌ ${error.message || 'Không thể tải thông tin chuyến bay'}
      </div>
    `;
    showNotification(error.message || 'Không thể tải thông tin chuyến bay', 'error');
  }
}

function renderFlightSummary(flight) {
  const container = document.getElementById('flight-summary');
  const depTime = formatTime(flight.departure_time);
  const arrTime = formatTime(flight.arrival_time);
  const depDate = formatDate(flight.departure_time);
  const airline = flight.airline || flight.airline_name || 'SkyBooking Air';
  const flightNumber = flight.flight_number || flight.flight_code || '';
  const depCode = flight.departure_airport_code || flight.departure_code || '';
  const arrCode = flight.arrival_airport_code || flight.arrival_code || '';
  const depName = flight.departure_airport_name || flight.departure_city || '';
  const arrName = flight.arrival_airport_name || flight.arrival_city || '';

  container.innerHTML = `
    <div class="flight-card-header">
      <div class="flight-card-airline">
        <div class="airline-logo">✈</div>
        <div>
          <div>${airline}</div>
          <div style="font-size: 0.75rem; color: var(--text-muted); font-weight: 400;">${flightNumber}</div>
        </div>
      </div>
      <span class="badge badge-info">✈️ Chuyến bay đã chọn</span>
    </div>
    <div style="font-size: 0.875rem; color: var(--text-muted); margin-bottom: 1rem;">📅 ${depDate}</div>
    <div class="flight-card-route">
      <div class="flight-card-point">
        <div class="time">${depTime}</div>
        <div class="city-code">${depCode}</div>
        <div class="city-name">${depName}</div>
      </div>
      <div class="flight-card-divider">
        <div class="duration">${flight.duration ? formatDuration(flight.duration) : ''}</div>
        <div class="line"></div>
        <div class="stops">Bay thẳng</div>
      </div>
      <div class="flight-card-point">
        <div class="time">${arrTime}</div>
        <div class="city-code">${arrCode}</div>
        <div class="city-name">${arrName}</div>
      </div>
    </div>
  `;
}

// ============================================
// Init Booking Form
// ============================================

function initBookingForm() {
  // Pre-fill email/phone from user info
  const user = checkAuth();
  if (user) {
    const emailField = document.getElementById('passenger-email');
    const phoneField = document.getElementById('passenger-phone');
    const nameField = document.getElementById('passenger-name');
    if (emailField && user.email) emailField.value = user.email;
    if (phoneField && user.phone) phoneField.value = user.phone;
    if (nameField && user.full_name) nameField.value = user.full_name;
  }

  // Seat class change handler
  const seatClassSelect = document.getElementById('seat-class');
  if (seatClassSelect) {
    seatClassSelect.addEventListener('change', updatePriceBreakdown);
  }

  // Form submission
  const bookingForm = document.getElementById('booking-form');
  if (bookingForm) {
    bookingForm.addEventListener('submit', handleBooking);
  }
}

// ============================================
// Price Breakdown
// ============================================

function updatePriceBreakdown() {
  if (!currentFlight) return;

  const seatClass = document.getElementById('seat-class').value || 'economy';
  const basePrice = currentFlight.price || currentFlight.base_price || 0;
  const multiplier = CLASS_MULTIPLIERS[seatClass] || 1;
  const totalPrice = Math.round(basePrice * multiplier);

  const classLabels = {
    economy: 'Phổ thông (Economy)',
    business: 'Thương gia (Business)',
    first: 'Hạng nhất (First)'
  };

  document.getElementById('price-base').textContent = formatPrice(basePrice);
  document.getElementById('price-class').textContent = `×${multiplier} (${classLabels[seatClass]})`;
  document.getElementById('price-total').textContent = formatPrice(totalPrice);
}

// ============================================
// Handle Booking Submission
// ============================================

async function handleBooking(e) {
  e.preventDefault();
  const btn = e.target.querySelector('button[type="submit"]');

  const name = document.getElementById('passenger-name').value.trim();
  const email = document.getElementById('passenger-email').value.trim();
  const phone = document.getElementById('passenger-phone').value.trim();
  const idNumber = document.getElementById('passenger-id').value.trim();
  const seatClass = document.getElementById('seat-class').value;

  // Validation
  if (!name) {
    showNotification('Vui lòng nhập họ tên hành khách', 'error');
    return;
  }
  if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    showNotification('Vui lòng nhập email hợp lệ', 'error');
    return;
  }
  if (!phone || !/^[0-9]{10,11}$/.test(phone.replace(/[\s-]/g, ''))) {
    showNotification('Vui lòng nhập số điện thoại hợp lệ (10-11 số)', 'error');
    return;
  }
  if (!idNumber || idNumber.length < 9) {
    showNotification('Vui lòng nhập số CCCD hợp lệ', 'error');
    return;
  }
  if (!seatClass) {
    showNotification('Vui lòng chọn hạng ghế', 'error');
    return;
  }

  setButtonLoading(btn, true);

  try {
    const bookingData = {
      flight_id: parseInt(getUrlParam('flightId')),
      passenger_name: name,
      passenger_email: email,
      passenger_phone: phone,
      passenger_id_number: idNumber,
      seat_class: seatClass,
      num_passengers: 1
    };

    const result = await apiPost('/api/bookings', bookingData);
    const bookingId = result.booking?.id || result.id || result.booking_id;

    showNotification('Đặt vé thành công! Đang chuyển đến thanh toán...', 'success');

    setTimeout(() => {
      window.location.href = `/payment.html?bookingId=${bookingId}`;
    }, 1000);
  } catch (error) {
    showNotification(error.message || 'Không thể đặt vé. Vui lòng thử lại.', 'error');
  } finally {
    setButtonLoading(btn, false);
  }
}
