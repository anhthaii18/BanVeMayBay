// Flights CRUD logic
let allFlights = [];
let filteredFlights = [];
let currentPage = 1;
const pageSize = 10;
let deleteFlightId = null;
let airlines = [];
let airports = [];

document.addEventListener('DOMContentLoaded', () => {
  loadDropdowns();
  loadFlights();
});

async function loadDropdowns() {
  try {
    const [airlinesData, airportsData] = await Promise.all([
      AdminAPI.get('/api/airlines'),
      AdminAPI.get('/api/airports')
    ]);

    airlines = Array.isArray(airlinesData) ? airlinesData : (airlinesData?.data || []);
    airports = Array.isArray(airportsData) ? airportsData : (airportsData?.data || []);

    // Populate filter airline dropdown
    const filterAirline = document.getElementById('filterAirline');
    if (filterAirline) {
      airlines.forEach(a => {
        const opt = document.createElement('option');
        opt.value = a._id || a.id;
        opt.textContent = a.name;
        filterAirline.appendChild(opt);
      });
    }

    // Populate form airline dropdown
    const flightAirline = document.getElementById('flightAirline');
    if (flightAirline) {
      airlines.forEach(a => {
        const opt = document.createElement('option');
        opt.value = a._id || a.id;
        opt.textContent = a.name;
        flightAirline.appendChild(opt);
      });
    }

    // Populate airport dropdowns
    ['flightDeparture', 'flightArrival'].forEach(id => {
      const select = document.getElementById(id);
      if (select) {
        airports.forEach(a => {
          const opt = document.createElement('option');
          opt.value = a._id || a.id;
          opt.textContent = `${a.code || a.iataCode || ''} - ${a.name} (${a.city || ''})`;
          select.appendChild(opt);
        });
      }
    });
  } catch (err) {
    console.error('Load dropdowns error:', err);
  }
}

async function loadFlights() {
  try {
    showLoading();
    const data = await AdminAPI.get('/api/flights');
    allFlights = Array.isArray(data) ? data : (data?.data || data?.flights || []);
    filterFlights();
  } catch (err) {
    showNotification('Lỗi tải danh sách chuyến bay: ' + err.message, 'error');
  } finally {
    hideLoading();
  }
}

function filterFlights() {
  const search = (document.getElementById('searchFlight')?.value || '').toLowerCase();
  const airline = document.getElementById('filterAirline')?.value || '';
  const status = document.getElementById('filterStatus')?.value || '';

  filteredFlights = allFlights.filter(f => {
    const matchSearch = !search || (f.flight_number || f.flightNumber || '').toLowerCase().includes(search);
    const airlineId = f.airline_id || f.airline?._id || f.airline || '';
    const matchAirline = !airline || airlineId == airline;
    const matchStatus = !status || (f.status || '').toLowerCase() === status;
    return matchSearch && matchAirline && matchStatus;
  });

  currentPage = 1;
  renderFlightsTable();
}

function renderFlightsTable() {
  const tbody = document.getElementById('flightsTableBody');
  if (!tbody) return;

  const totalPages = Math.ceil(filteredFlights.length / pageSize);
  const start = (currentPage - 1) * pageSize;
  const pageData = filteredFlights.slice(start, start + pageSize);

  if (pageData.length === 0) {
    tbody.innerHTML = '<tr class="empty-row"><td colspan="10">Không tìm thấy chuyến bay nào</td></tr>';
    renderPagination('flightsPagination', currentPage, 0, 'goToFlightPage');
    return;
  }

  tbody.innerHTML = pageData.map(f => {
    const airlineName = f.airline_name || f.airline?.name || airlines.find(a => (a._id || a.id) == (f.airline_id || f.airline))?.name || f.airline || '—';
    const depName = f.departure_airport_code || f.departure_airport_name || f.departureAirport?.code || f.departureAirport?.name || airports.find(a => (a._id || a.id) == (f.departure_airport_id || f.departureAirport))?.code || '—';
    const arrName = f.arrival_airport_code || f.arrival_airport_name || f.arrivalAirport?.code || f.arrivalAirport?.name || airports.find(a => (a._id || a.id) == (f.arrival_airport_id || f.arrivalAirport))?.code || '—';
    const availSeats = f.available_seats != null ? f.available_seats : (f.availableSeats != null ? f.availableSeats : (f.total_seats || f.totalSeats || '—'));

    return `<tr>
      <td><strong>${f.flight_number || f.flightNumber || '—'}</strong></td>
      <td>${airlineName}</td>
      <td>${depName}</td>
      <td>${arrName}</td>
      <td>${formatDateTime(f.departure_time || f.departureTime)}</td>
      <td>${formatDateTime(f.arrival_time || f.arrivalTime)}</td>
      <td>${availSeats}</td>
      <td><strong>${formatPrice(f.price || f.basePrice)}</strong></td>
      <td>${statusBadge(f.status || 'scheduled')}</td>
      <td>
        <div class="btn-group">
          <button class="btn btn-secondary btn-icon btn-sm" title="Sửa" onclick="editFlight('${f.id || f._id}')">✏️</button>
          <button class="btn btn-danger btn-icon btn-sm" title="Xóa" onclick="deleteFlight('${f.id || f._id}', '${f.flight_number || f.flightNumber || ''}')">🗑️</button>
        </div>
      </td>
    </tr>`;
  }).join('');

  renderPagination('flightsPagination', currentPage, totalPages, 'goToFlightPage');
}

function goToFlightPage(page) {
  currentPage = page;
  renderFlightsTable();
}

function openAddFlightModal() {
  document.getElementById('flightModalTitle').textContent = 'Thêm chuyến bay';
  document.getElementById('flightSubmitBtn').textContent = 'Thêm chuyến bay';
  document.getElementById('flightForm').reset();
  document.getElementById('flightId').value = '';
  openModal('flightModal');
}

function editFlight(id) {
  const flight = allFlights.find(f => (f.id || f._id) == id);
  if (!flight) return;

  document.getElementById('flightModalTitle').textContent = 'Sửa chuyến bay';
  document.getElementById('flightSubmitBtn').textContent = 'Cập nhật';
  document.getElementById('flightId').value = id;
  document.getElementById('flightNumber').value = flight.flight_number || flight.flightNumber || '';
  document.getElementById('flightAirline').value = flight.airline_id || flight.airline?._id || flight.airline || '';
  document.getElementById('flightDeparture').value = flight.departure_airport_id || flight.departureAirport?._id || flight.departureAirport || '';
  document.getElementById('flightArrival').value = flight.arrival_airport_id || flight.arrivalAirport?._id || flight.arrivalAirport || '';
  document.getElementById('flightDepartureTime').value = formatDateTimeLocal(flight.departure_time || flight.departureTime);
  document.getElementById('flightArrivalTime').value = formatDateTimeLocal(flight.arrival_time || flight.arrivalTime);
  document.getElementById('flightTotalSeats').value = flight.total_seats || flight.totalSeats || '';
  document.getElementById('flightPrice').value = flight.price || flight.basePrice || '';
  document.getElementById('flightStatus').value = flight.status || 'scheduled';

  openModal('flightModal');
}

async function saveFlight(e) {
  e.preventDefault();
  const id = document.getElementById('flightId').value;
  const payload = {
    flight_number: document.getElementById('flightNumber').value.trim(),
    airline_id: document.getElementById('flightAirline').value,
    departure_airport_id: document.getElementById('flightDeparture').value,
    arrival_airport_id: document.getElementById('flightArrival').value,
    departure_time: document.getElementById('flightDepartureTime').value,
    arrival_time: document.getElementById('flightArrivalTime').value,
    total_seats: parseInt(document.getElementById('flightTotalSeats').value),
    price: parseInt(document.getElementById('flightPrice').value),
    status: document.getElementById('flightStatus').value
  };

  try {
    showLoading();
    if (id) {
      await AdminAPI.put(`/api/flights/${id}`, payload);
      showNotification('Cập nhật chuyến bay thành công!', 'success');
    } else {
      await AdminAPI.post('/api/flights', payload);
      showNotification('Thêm chuyến bay thành công!', 'success');
    }
    closeModal('flightModal');
    await loadFlights();
  } catch (err) {
    showNotification('Lỗi: ' + err.message, 'error');
  } finally {
    hideLoading();
  }
}

function deleteFlight(id, flightNumber) {
  deleteFlightId = id;
  document.getElementById('deleteFlightInfo').textContent = `Chuyến bay: ${flightNumber}`;
  openModal('deleteFlightModal');
}

async function confirmDeleteFlight() {
  if (!deleteFlightId) return;
  try {
    showLoading();
    await AdminAPI.delete(`/api/flights/${deleteFlightId}`);
    showNotification('Xóa chuyến bay thành công!', 'success');
    closeModal('deleteFlightModal');
    deleteFlightId = null;
    await loadFlights();
  } catch (err) {
    showNotification('Lỗi xóa: ' + err.message, 'error');
  } finally {
    hideLoading();
  }
}
