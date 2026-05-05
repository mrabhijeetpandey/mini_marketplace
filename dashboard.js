/**
 * js/dashboard.js - User Dashboard Logic
 * Shows user's listings, profile, wishlist, and handles edit/delete
 */

document.addEventListener('DOMContentLoaded', async () => {
  // Protect dashboard - must be logged in
  if (!isLoggedIn()) {
    window.location.href = '/login.html?redirect=/dashboard.html';
    return;
  }

  await Promise.all([loadProfile(), loadMyListings()]);
  setupTabs();
  setupProfileForm();
});

// ─── Load User Profile ────────────────────────────────────────────────────────
async function loadProfile() {
  try {
    const result = await Auth.getMe();
    const user = result.user;

    // Update profile UI
    const nameEl = document.getElementById('profile-name');
    const emailEl = document.getElementById('profile-email');
    const locationEl = document.getElementById('profile-location');
    const phoneEl = document.getElementById('profile-phone');
    const bioEl = document.getElementById('profile-bio');
    const avatarEl = document.getElementById('profile-avatar');

    if (nameEl) nameEl.textContent = user.name;
    if (emailEl) emailEl.textContent = user.email;
    if (locationEl) locationEl.textContent = user.location || 'Not set';
    if (phoneEl) phoneEl.textContent = user.phone || 'Not set';
    if (bioEl) bioEl.textContent = user.bio || 'No bio added yet.';

    if (avatarEl) {
      if (user.avatar) {
        avatarEl.innerHTML = `<img src="http://localhost:5000${user.avatar}" alt="${user.name}">`;
      } else {
        avatarEl.innerHTML = `<div class="avatar-large">${user.name[0].toUpperCase()}</div>`;
      }
    }

    // Pre-fill edit form
    const editName = document.getElementById('edit-name');
    const editPhone = document.getElementById('edit-phone');
    const editLocation = document.getElementById('edit-location');
    const editBio = document.getElementById('edit-bio');
    if (editName) editName.value = user.name;
    if (editPhone) editPhone.value = user.phone || '';
    if (editLocation) editLocation.value = user.location || '';
    if (editBio) editBio.value = user.bio || '';

    // Load wishlist count
    if (result.wishlist) {
      const wlCount = document.getElementById('wishlist-count');
      if (wlCount) wlCount.textContent = result.wishlist.length;
      renderWishlist(result.wishlist);
    }
  } catch (error) {
    showToast('Failed to load profile.', 'error');
  }
}

// ─── Load My Listings ─────────────────────────────────────────────────────────
async function loadMyListings() {
  const grid = document.getElementById('my-listings-grid');
  const countEl = document.getElementById('listings-count');
  if (!grid) return;

  try {
    const result = await Products.getMy();
    const products = result.data;

    if (countEl) countEl.textContent = products.length;

    if (!products.length) {
      grid.innerHTML = `
        <div class="empty-listings">
          <div class="empty-icon">📦</div>
          <h3>No listings yet</h3>
          <p>Start selling by creating your first listing!</p>
          <a href="/add-product.html" class="btn btn-primary">+ Create Listing</a>
        </div>
      `;
      return;
    }

    grid.innerHTML = products.map((product) => createListingCard(product)).join('');

    // Attach delete handlers
    grid.querySelectorAll('.delete-btn').forEach((btn) => {
      btn.addEventListener('click', () => handleDeleteListing(btn.dataset.id));
    });
  } catch (error) {
    grid.innerHTML = '<p class="error-msg">Failed to load your listings.</p>';
  }
}

function createListingCard(product) {
  const hasImage = product.images && product.images.length > 0;
  const statusClass = product.status === 'active' ? 'status-active' : product.status === 'sold' ? 'status-sold' : 'status-inactive';

  return `
    <div class="listing-card">
      <div class="listing-image">
        ${hasImage
          ? `<img src="http://localhost:5000${product.images[0]}" alt="${product.title}" loading="lazy">`
          : `<div class="listing-placeholder">${getPlaceholderImage(product.category)}</div>`
        }
        <span class="listing-status ${statusClass}">${product.status}</span>
      </div>
      <div class="listing-info">
        <h4>${product.title}</h4>
        <p class="listing-price">${formatPrice(product.price)}</p>
        <p class="listing-category">${product.category}</p>
        <p class="listing-date">Listed ${timeAgo(product.createdAt)}</p>
        <p class="listing-views">👁 ${product.views || 0} views</p>
      </div>
      <div class="listing-actions">
        <a href="/product-detail.html?id=${product._id}" class="btn btn-sm btn-outline">👁 View</a>
        <a href="/add-product.html?edit=${product._id}" class="btn btn-sm btn-primary">✏️ Edit</a>
        <button class="btn btn-sm btn-danger delete-btn" data-id="${product._id}">🗑️ Delete</button>
      </div>
    </div>
  `;
}

async function handleDeleteListing(productId) {
  if (!confirm('Delete this listing? This cannot be undone.')) return;
  try {
    await Products.delete(productId);
    showToast('Listing deleted.', 'success');
    await loadMyListings();
  } catch (error) {
    showToast(error.message || 'Failed to delete.', 'error');
  }
}

// ─── Render Wishlist ──────────────────────────────────────────────────────────
function renderWishlist(items) {
  const container = document.getElementById('wishlist-grid');
  if (!container) return;

  if (!items || !items.length) {
    container.innerHTML = `
      <div class="empty-listings">
        <div class="empty-icon">🤍</div>
        <h3>Your wishlist is empty</h3>
        <p>Browse the marketplace and save items you love!</p>
        <a href="/index.html" class="btn btn-primary">Browse Products</a>
      </div>
    `;
    return;
  }

  container.innerHTML = items.map((product) => `
    <div class="listing-card">
      <div class="listing-image">
        ${product.images && product.images.length > 0
          ? `<img src="http://localhost:5000${product.images[0]}" alt="${product.title}" loading="lazy">`
          : `<div class="listing-placeholder">${getPlaceholderImage(product.category)}</div>`
        }
      </div>
      <div class="listing-info">
        <h4>${product.title}</h4>
        <p class="listing-price">${formatPrice(product.price)}</p>
        <p class="listing-category">${product.category}</p>
      </div>
      <div class="listing-actions">
        <a href="/product-detail.html?id=${product._id}" class="btn btn-sm btn-primary">View</a>
        <button class="btn btn-sm btn-outline" onclick="removeFromWishlist('${product._id}', this)">Remove</button>
      </div>
    </div>
  `).join('');
}

async function removeFromWishlist(productId, btn) {
  try {
    await Users.toggleWishlist(productId);
    btn.closest('.listing-card').remove();
    showToast('Removed from wishlist.', 'success');
  } catch (error) {
    showToast('Failed to remove.', 'error');
  }
}

// ─── Tab Switching ────────────────────────────────────────────────────────────
function setupTabs() {
  const tabs = document.querySelectorAll('.dashboard-tab');
  const panels = document.querySelectorAll('.dashboard-panel');

  tabs.forEach((tab) => {
    tab.addEventListener('click', () => {
      tabs.forEach((t) => t.classList.remove('active'));
      panels.forEach((p) => p.classList.remove('active'));
      tab.classList.add('active');
      const panelId = tab.dataset.panel;
      const panel = document.getElementById(panelId);
      if (panel) panel.classList.add('active');
    });
  });
}

// ─── Profile Edit Form ─────────────────────────────────────────────────────────
function setupProfileForm() {
  const form = document.getElementById('edit-profile-form');
  if (!form) return;

  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    const btn = form.querySelector('button[type="submit"]');
    btn.disabled = true;
    btn.innerHTML = '<span class="spinner"></span> Saving...';

    const formData = new FormData(form);

    try {
      const result = await Auth.updateProfile(formData);
      saveAuth(getToken(), result.user);
      showToast('Profile updated successfully! ✅', 'success');
      await loadProfile();
    } catch (error) {
      showToast(error.message || 'Failed to update profile.', 'error');
    } finally {
      btn.disabled = false;
      btn.textContent = 'Save Changes';
    }
  });

  // Avatar preview
  const avatarInput = document.getElementById('avatar-input');
  if (avatarInput) {
    avatarInput.addEventListener('change', (e) => {
      const file = e.target.files[0];
      if (file) {
        const reader = new FileReader();
        reader.onload = (ev) => {
          const preview = document.getElementById('avatar-preview');
          if (preview) preview.src = ev.target.result;
        };
        reader.readAsDataURL(file);
      }
    });
  }
}
