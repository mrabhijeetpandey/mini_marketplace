/**
 * js/auth.js - Authentication page logic
 * Handles login and register form submissions
 */

document.addEventListener('DOMContentLoaded', () => {
  // If already logged in, redirect to marketplace
  if (isLoggedIn()) {
    window.location.href = '/index.html';
    return;
  }

  // ─── Register Form ──────────────────────────────────────────────────────────
  const registerForm = document.getElementById('register-form');
  if (registerForm) {
    registerForm.addEventListener('submit', async (e) => {
      e.preventDefault();
      const btn = registerForm.querySelector('button[type="submit"]');
      const name = document.getElementById('reg-name').value.trim();
      const email = document.getElementById('reg-email').value.trim();
      const password = document.getElementById('reg-password').value;
      const confirmPassword = document.getElementById('reg-confirm-password').value;
      const phone = document.getElementById('reg-phone')?.value.trim() || '';
      const location = document.getElementById('reg-location')?.value.trim() || '';

      // Client-side validation
      if (password !== confirmPassword) {
        showToast('Passwords do not match.', 'error');
        return;
      }
      if (password.length < 6) {
        showToast('Password must be at least 6 characters.', 'error');
        return;
      }

      btn.disabled = true;
      btn.innerHTML = '<span class="spinner"></span> Creating account...';

      try {
        const result = await Auth.register({ name, email, password, phone, location });
        saveAuth(result.token, result.user);
        showToast('Account created successfully! Welcome! 🎉', 'success');
        setTimeout(() => { window.location.href = '/index.html'; }, 1000);
      } catch (error) {
        showToast(error.message || 'Registration failed. Please try again.', 'error');
        btn.disabled = false;
        btn.innerHTML = 'Create Account';
      }
    });
  }

  // ─── Login Form ─────────────────────────────────────────────────────────────
  const loginForm = document.getElementById('login-form');
  if (loginForm) {
    loginForm.addEventListener('submit', async (e) => {
      e.preventDefault();
      const btn = loginForm.querySelector('button[type="submit"]');
      const email = document.getElementById('login-email').value.trim();
      const password = document.getElementById('login-password').value;

      if (!email || !password) {
        showToast('Please fill in all fields.', 'error');
        return;
      }

      btn.disabled = true;
      btn.innerHTML = '<span class="spinner"></span> Signing in...';

      try {
        const result = await Auth.login({ email, password });
        saveAuth(result.token, result.user);
        showToast(`Welcome back, ${result.user.name.split(' ')[0]}! 👋`, 'success');
        setTimeout(() => {
          const redirect = new URLSearchParams(window.location.search).get('redirect') || '/index.html';
          window.location.href = redirect;
        }, 800);
      } catch (error) {
        showToast(error.message || 'Login failed. Check your credentials.', 'error');
        btn.disabled = false;
        btn.innerHTML = 'Sign In';
      }
    });
  }

  // ─── Password visibility toggle ──────────────────────────────────────────────
  document.querySelectorAll('.toggle-password').forEach((btn) => {
    btn.addEventListener('click', () => {
      const targetId = btn.dataset.target;
      const input = document.getElementById(targetId);
      if (!input) return;
      const isText = input.type === 'text';
      input.type = isText ? 'password' : 'text';
      btn.textContent = isText ? '👁️' : '🙈';
    });
  });
});
