/* ============================================
   SkyBooking ✈️ - Search Page Logic
   ============================================ */

let allFlights = [];
let airports = [];

document.addEventListener('DOMContentLoaded', () => {
  loadAirports();
  
  // Check if there are search params in URL
  const depId = getUrlParam('departure_airport_id');
  const arrId = getUrlParam('arrival_airport_id');
  const date = getUrlParam('date');

  if (depId && arrId) {
    // Auto-search from URL params
    setTimeout(() => {
      document.getElementById('search-departure').value = depId;
      document.getElementById('search-arrival').value = arrId;
      if (date) document.getElementById('search-date').value = date;
      searchFlights();
    }, 500);
  }

  // Search form submission
  const searchForm = document.getElementById('search-form');
  if (searchForm) {
    searchForm.addEventListener('submit', (e) => {
      e.preventDefault();
      searchFlights();
    });
  }

  // Sort buttons
  document.querySelectorAll('.sort-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      document.querySelectorAll('.sort-btn').forEach(b => b.classList.remove('active'));
      btn.classList.add('active');
      sortFlights(btn.dataset.sort);
    });
  });
});

// ============================================
// Load Airports
// ============================================

async function loadAirports() {
  try {
    const data = await apiGet('/api/airports');
    airports = data.airports || data || [];
    populateAirportSelects(airports);
  } catch (error) {
    console.error('Error loading airports:', error);
    showNotification('Không thể tải danh sách sân bay', 'error');
  }
}

function populateAirportSelects(airports) {
  const selects = document.querySelectorAll('.airport-select');
  selects.forEach(select => {
    // Keep the first option (placeholder)
    const placeholder = select.querySelector('option');
    select.innerHTML = '';
    if (placeholder) select.appendChild(placeholder);

    airports.forEach(airport => {
      const option = document.createElement('option');
      option.value = airport.id;
      option.textContent = `${airport.code || airport.airport_code} - ${airport.name || airport.airport_name}`;
      select.appendChild(option);
    });

    // Restore value from URL if present
    const paramName = select.dataset.param;
    if (paramName) {
      const val = getUrlParam(paramName);
      if (val) select.value = val;
    }
  });
}

// ============================================
// Search Flights
// ============================================

async function searchFlights() {
  const departure = document.getElementById('search-departure').value;
  const arrival = document.getElementById('search-arrival').value;
  const date = document.getElementById('search-date').value;

  if (!departure || !arrival) {
    showNotification('Vui lòng chọn sân bay đi và sân bay đến', 'warning');
    return;
  }

  if (departure === arrival) {
    showNotification('Sân bay đi và sân bay đến không được trùng nhau', 'warning');
    return;
  }

  // Show loading
  const resultsContainer = document.getElementById('flight-results');
  const emptyState = document.getElementById('empty-state');
  const sortBar = document.getElementById('sort-bar');

  resultsContainer.innerHTML = `
    <div class="loading-section">
      <div class="spinner spinner-lg"></div>
      <p>Đang tìm chuyến bay phù hợp...</p>
    </div>
  `;
  if (emptyState) emptyState.classList.add('hidden');
  if (sortBar) sortBar.classList.add('hidden');

  // Update URL
  const params = new URLSearchParams({
    departure_airport_id: departure,
    arrival_airport_id: arrival
  });
  if (date) params.set('date', date);
  history.replaceState(null, '', `?${params.toString()}`);

  try {
    let url = `/api/flights?departure_airport_id=${departure}&arrival_airport_id=${arrival}`;
    if (date) url += `&date=${date}`;

    const data = await apiGet(url);
    allFlights = data.flights || data || [];

    if (allFlights.length === 0) {
      resultsContainer.innerHTML = '';
      if (emptyState) emptyState.classList.remove('hidden');
      if (sortBar) sortBar.classList.add('hidden');
    } else {
      if (sortBar) sortBar.classList.remove('hidden');
      updateResultsCount(allFlights.length);
      renderFlights(allFlights);
    }
  } catch (error) {
    resultsContainer.innerHTML = '';
    showNotification(error.message || 'Không thể tìm chuyến bay. Vui lòng thử lại.', 'error');
    if (emptyState) emptyState.classList.remove('hidden');
  }
}

// ============================================
// Render Flights
// ============================================

function renderFlights(flights) {
  const container = document.getElementById('flight-results');
  container.innerHTML = '';

  flights.forEach((flight, index) => {
    const depTime = formatTime(flight.departure_time);
    const arrTime = formatTime(flight.arrival_time);
    const depDate = formatDateShort(flight.departure_time);
    const duration = flight.duration ? formatDuration(flight.duration) : calculateDuration(flight.departure_time, flight.arrival_time);
    const price = flight.price || flight.base_price || 0;
    const seats = flight.available_seats ?? flight.seats_available ?? '—';
    const airline = flight.airline || flight.airline_name || 'SkyBooking Air';
    const depCode = flight.departure_airport_code || flight.departure_code || 'DEP';
    const arrCode = flight.arrival_airport_code || flight.arrival_code || 'ARR';
    const depName = flight.departure_airport_name || flight.departure_city || '';
    const arrName = flight.arrival_airport_name || flight.arrival_city || '';
    const flightNumber = flight.flight_number || flight.flight_code || '';

    const card = document.createElement('div');
    card.className = 'flight-card animate-on-scroll';
    card.style.animationDelay = `${index * 0.1}s`;
    card.innerHTML = `
      <div class="flight-card-header">
        <div class="flight-card-airline">
          <div class="airline-logo">✈</div>
          <div>
            <div>${airline}</div>
            <div style="font-size: 0.75rem; color: var(--text-muted); font-weight: 400;">${flightNumber}</div>
          </div>
        </div>
        <span class="badge badge-info">${depDate}</span>
      </div>
      <div class="flight-card-route">
        <div class="flight-card-point">
          <div class="time">${depTime}</div>
          <div class="city-code">${depCode}</div>
          <div class="city-name">${depName}</div>
        </div>
        <div class="flight-card-divider">
          <div class="duration">${duration}</div>
          <div class="line"></div>
          <div class="stops">Bay thẳng</div>
        </div>
        <div class="flight-card-point">
          <div class="time">${arrTime}</div>
          <div class="city-code">${arrCode}</div>
          <div class="city-name">${arrName}</div>
        </div>
      </div>
      <div class="flight-card-footer">
        <div>
          <div class="flight-card-price">${formatPrice(price)}</div>
          <div class="flight-card-seats">Còn <span class="seats-count">${seats}</span> ghế</div>
        </div>
        <a href="/booking.html?flightId=${flight.id}" class="btn btn-primary">Đặt vé →</a>
      </div>
    `;
    container.appendChild(card);
  });

  // Trigger scroll animations
  setTimeout(() => initScrollAnimations(), 100);
}

// ============================================
// Sort Flights
// ============================================

function sortFlights(sortBy) {
  let sorted = [...allFlights];
  switch (sortBy) {
    case 'price-asc':
      sorted.sort((a, b) => (a.price || a.base_price || 0) - (b.price || b.base_price || 0));
      break;
    case 'price-desc':
      sorted.sort((a, b) => (b.price || b.base_price || 0) - (a.price || a.base_price || 0));
      break;
    case 'time-asc':
      sorted.sort((a, b) => new Date(a.departure_time) - new Date(b.departure_time));
      break;
    case 'time-desc':
      sorted.sort((a, b) => new Date(b.departure_time) - new Date(a.departure_time));
      break;
  }
  renderFlights(sorted);
}

function updateResultsCount(count) {
  const el = document.getElementById('results-count');
  if (el) el.innerHTML = `Tìm thấy <span>${count}</span> chuyến bay`;
}

// ============================================
// Helpers
// ============================================

function calculateDuration(dep, arr) {
  if (!dep || !arr) return '';
  const diff = new Date(arr) - new Date(dep);
  const minutes = Math.round(diff / 60000);
  if (minutes <= 0) return '';
  return formatDuration(minutes);
}
