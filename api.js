/**
 * js/api.js - Centralized API Helper
 * Provides fetch wrapper with base URL, auth headers, and error handling
 */

const API_BASE = 'http://localhost:5000/api';

/**
 * Get the stored JWT token from localStorage
 */
function getToken() {
  return localStorage.getItem('mm_token');
}

/**
 * Get the stored user object from localStorage
 */
function getUser() {
  try {
    return JSON.parse(localStorage.getItem('mm_user'));
  } catch {
    return null;
  }
}

/**
 * Save auth data to localStorage
 */
function saveAuth(token, user) {
  localStorage.setItem('mm_token', token);
  localStorage.setItem('mm_user', JSON.stringify(user));
}

/**
 * Clear auth data from localStorage (logout)
 */
function clearAuth() {
  localStorage.removeItem('mm_token');
  localStorage.removeItem('mm_user');
}

/**
 * Check if user is logged in
 */
function isLoggedIn() {
  return !!getToken() && !!getUser();
}

/**
 * Core API fetch wrapper
 * @param {string} endpoint - API endpoint (relative to base)
 * @param {object} options - fetch options override
 * @param {boolean} isFormData - if true, don't set Content-Type (let browser set multipart)
 */
async function apiRequest(endpoint, options = {}, isFormData = false) {
  const token = getToken();

  const headers = {};
  if (token) headers['Authorization'] = `Bearer ${token}`;
  if (!isFormData) headers['Content-Type'] = 'application/json';

  const config = {
    headers,
    ...options,
  };

  if (options.headers) {
    config.headers = { ...headers, ...options.headers };
  }

  const response = await fetch(`${API_BASE}${endpoint}`, config);
  const data = await response.json();

  if (!response.ok) {
    const error = new Error(data.message || 'Something went wrong');
    error.status = response.status;
    error.data = data;
    throw error;
  }

  return data;
}

// ─── Auth API ─────────────────────────────────────────────────────────────────
const Auth = {
  register: (data) =>
    apiRequest('/auth/register', { method: 'POST', body: JSON.stringify(data) }),

  login: (data) =>
    apiRequest('/auth/login', { method: 'POST', body: JSON.stringify(data) }),

  getMe: () =>
    apiRequest('/auth/me'),

  updateProfile: (formData) =>
    apiRequest('/auth/profile', { method: 'PUT', body: formData }, true),

  changePassword: (data) =>
    apiRequest('/auth/change-password', { method: 'PUT', body: JSON.stringify(data) }),
};

// ─── Products API ─────────────────────────────────────────────────────────────
const Products = {
  getAll: (params = {}) => {
    const query = new URLSearchParams(params).toString();
    return apiRequest(`/products${query ? '?' + query : ''}`);
  },

  getMy: () => apiRequest('/products/my'),

  getById: (id) => apiRequest(`/products/${id}`),

  create: (formData) =>
    apiRequest('/products', { method: 'POST', body: formData }, true),

  update: (id, formData) =>
    apiRequest(`/products/${id}`, { method: 'PUT', body: formData }, true),

  delete: (id) =>
    apiRequest(`/products/${id}`, { method: 'DELETE' }),

  toggleInterest: (id) =>
    apiRequest(`/products/${id}/interest`, { method: 'POST' }),

  getCategories: () =>
    apiRequest('/products/categories'),
};

// ─── Users API ────────────────────────────────────────────────────────────────
const Users = {
  getWishlist: () => apiRequest('/users/wishlist'),

  toggleWishlist: (productId) =>
    apiRequest(`/users/wishlist/${productId}`, { method: 'POST' }),

  getPublicProfile: (id) => apiRequest(`/users/${id}`),
};

// ─── Navigation State ─────────────────────────────────────────────────────────
function updateNavState() {
  const user = getUser();
  const loggedIn = isLoggedIn();

  const navLogin = document.getElementById('nav-login');
  const navRegister = document.getElementById('nav-register');
  const navDashboard = document.getElementById('nav-dashboard');
  const navLogout = document.getElementById('nav-logout');
  const navUserName = document.getElementById('nav-username');

  if (loggedIn && user) {
    if (navLogin) navLogin.style.display = 'none';
    if (navRegister) navRegister.style.display = 'none';
    if (navDashboard) navDashboard.style.display = 'inline-flex';
    if (navLogout) navLogout.style.display = 'inline-flex';
    if (navUserName) {
      navUserName.style.display = 'inline-flex';
      navUserName.textContent = user.name.split(' ')[0];
    }
  } else {
    if (navLogin) navLogin.style.display = 'inline-flex';
    if (navRegister) navRegister.style.display = 'inline-flex';
    if (navDashboard) navDashboard.style.display = 'none';
    if (navLogout) navLogout.style.display = 'none';
    if (navUserName) navUserName.style.display = 'none';
  }
}

function setupLogout() {
  const logoutBtn = document.getElementById('nav-logout');
  if (logoutBtn) {
    logoutBtn.addEventListener('click', () => {
      clearAuth();
      window.location.href = '/index.html';
    });
  }
}

// Show toast notification
function showToast(message, type = 'info') {
  const existing = document.querySelector('.toast');
  if (existing) existing.remove();

  const toast = document.createElement('div');
  toast.className = `toast toast-${type}`;
  toast.innerHTML = `
    <span class="toast-icon">${type === 'success' ? '✅' : type === 'error' ? '❌' : 'ℹ️'}</span>
    <span>${message}</span>
  `;
  document.body.appendChild(toast);

  requestAnimationFrame(() => toast.classList.add('show'));
  setTimeout(() => {
    toast.classList.remove('show');
    setTimeout(() => toast.remove(), 300);
  }, 3500);
}

// Format currency
function formatPrice(price) {
  return new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' }).format(price);
}

// Format relative time
function timeAgo(dateStr) {
  const date = new Date(dateStr);
  const now = new Date();
  const diff = now - date;
  const minutes = Math.floor(diff / 60000);
  const hours = Math.floor(minutes / 60);
  const days = Math.floor(hours / 24);

  if (minutes < 1) return 'Just now';
  if (minutes < 60) return `${minutes}m ago`;
  if (hours < 24) return `${hours}h ago`;
  if (days < 7) return `${days}d ago`;
  return date.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
}

// Get placeholder image for products without images
function getPlaceholderImage(category = '') {
  const categoryEmojis = {
    'Electronics': '💻',
    'Clothing & Fashion': '👗',
    'Home & Garden': '🏡',
    'Sports & Outdoors': '⚽',
    'Books & Media': '📚',
    'Vehicles': '🚗',
    'Toys & Games': '🎮',
    'Health & Beauty': '💄',
    'Furniture': '🛋️',
    'Other': '📦',
  };
  return categoryEmojis[category] || '📦';
}

// Initialize nav on DOM load
document.addEventListener('DOMContentLoaded', () => {
  updateNavState();
  setupLogout();
});
