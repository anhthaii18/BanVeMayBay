/* ============================================
   SkyBooking ✈️ - Auth (Login/Register) Logic
   ============================================ */

document.addEventListener('DOMContentLoaded', () => {
  // Login Form Handler
  const loginForm = document.getElementById('login-form');
  if (loginForm) {
    // If already logged in, redirect
    if (checkAuth()) {
      const redirect = getUrlParam('redirect') || '/index.html';
      window.location.href = redirect;
      return;
    }

    loginForm.addEventListener('submit', async (e) => {
      e.preventDefault();
      const btn = loginForm.querySelector('button[type="submit"]');
      const username = document.getElementById('login-username').value.trim();
      const password = document.getElementById('login-password').value;

      // Validate
      if (!username) {
        showNotification('Vui lòng nhập tên đăng nhập', 'error');
        document.getElementById('login-username').focus();
        return;
      }
      if (!password) {
        showNotification('Vui lòng nhập mật khẩu', 'error');
        document.getElementById('login-password').focus();
        return;
      }

      setButtonLoading(btn, true);

      try {
        const data = await apiPost('/api/auth/login', { username, password });
        
        // Store token and user info
        localStorage.setItem('token', data.token);
        localStorage.setItem('user', JSON.stringify(data.user || { username }));

        showNotification('Đăng nhập thành công! Đang chuyển hướng...', 'success');

        setTimeout(() => {
          let redirect = getUrlParam('redirect') || '/index.html';
          if (data.user && data.user.role === 'admin' && !getUrlParam('redirect')) {
            redirect = '/admin/';
          }
          window.location.href = redirect;
        }, 1000);
      } catch (error) {
        showNotification(error.message || 'Tên đăng nhập hoặc mật khẩu không đúng', 'error');
      } finally {
        setButtonLoading(btn, false);
      }
    });
  }

  // Register Form Handler
  const registerForm = document.getElementById('register-form');
  if (registerForm) {
    // If already logged in, redirect
    if (checkAuth()) {
      window.location.href = '/index.html';
      return;
    }

    registerForm.addEventListener('submit', async (e) => {
      e.preventDefault();
      const btn = registerForm.querySelector('button[type="submit"]');
      
      const username = document.getElementById('reg-username').value.trim();
      const password = document.getElementById('reg-password').value;
      const confirmPassword = document.getElementById('reg-confirm-password').value;
      const fullName = document.getElementById('reg-fullname').value.trim();
      const email = document.getElementById('reg-email').value.trim();
      const phone = document.getElementById('reg-phone').value.trim();

      // Clear previous errors
      document.querySelectorAll('.form-input.error').forEach(el => el.classList.remove('error'));
      document.querySelectorAll('.form-error').forEach(el => el.textContent = '');

      // Validate
      let hasError = false;

      if (!username || username.length < 3) {
        showFieldError('reg-username', 'Tên đăng nhập phải có ít nhất 3 ký tự');
        hasError = true;
      }

      if (!fullName) {
        showFieldError('reg-fullname', 'Vui lòng nhập họ tên');
        hasError = true;
      }

      if (!email || !isValidEmail(email)) {
        showFieldError('reg-email', 'Vui lòng nhập email hợp lệ');
        hasError = true;
      }

      if (!phone || !isValidPhone(phone)) {
        showFieldError('reg-phone', 'Số điện thoại phải có 10-11 số');
        hasError = true;
      }

      if (!password || password.length < 6) {
        showFieldError('reg-password', 'Mật khẩu phải có ít nhất 6 ký tự');
        hasError = true;
      }

      if (password !== confirmPassword) {
        showFieldError('reg-confirm-password', 'Mật khẩu xác nhận không khớp');
        hasError = true;
      }

      if (hasError) {
        showNotification('Vui lòng kiểm tra lại thông tin đăng ký', 'error');
        return;
      }

      setButtonLoading(btn, true);

      try {
        await apiPost('/api/auth/register', {
          username,
          password,
          full_name: fullName,
          email,
          phone
        });

        showNotification('Đăng ký thành công! Đang chuyển đến trang đăng nhập...', 'success');

        setTimeout(() => {
          window.location.href = '/login.html';
        }, 1500);
      } catch (error) {
        showNotification(error.message || 'Đăng ký thất bại. Vui lòng thử lại.', 'error');
      } finally {
        setButtonLoading(btn, false);
      }
    });
  }
});

// ============================================
// Validation Helpers
// ============================================

function isValidEmail(email) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
}

function isValidPhone(phone) {
  return /^[0-9]{10,11}$/.test(phone.replace(/[\s-]/g, ''));
}

function showFieldError(fieldId, message) {
  const field = document.getElementById(fieldId);
  if (field) {
    field.classList.add('error');
    const errorEl = field.parentElement.querySelector('.form-error');
    if (errorEl) errorEl.textContent = message;
  }
}
