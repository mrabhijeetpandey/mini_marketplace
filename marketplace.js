/**
 * js/marketplace.js - Main marketplace page logic
 * Handles product listing, search, filter, and wishlist
 */

let currentPage = 1;
let currentFilters = {};
let searchTimeout = null;
let wishlist = [];

document.addEventListener('DOMContentLoaded', async () => {
  await loadWishlist();
  await loadCategories();
  await loadProducts();
  setupEventListeners();
});

// ─── Load user's wishlist IDs for heart icon state ───────────────────────────
async function loadWishlist() {
  if (!isLoggedIn()) return;
  try {
    const result = await Users.getWishlist();
    wishlist = result.data.map((p) => p._id);
  } catch {
    wishlist = [];
  }
}

// ─── Load categories into filter dropdown ────────────────────────────────────
async function loadCategories() {
  try {
    const result = await Products.getCategories();
    const select = document.getElementById('filter-category');
    if (!select) return;

    result.categories.forEach((cat) => {
      const opt = document.createElement('option');
      opt.value = cat;
      opt.textContent = cat;
      select.appendChild(opt);
    });
  } catch (err) {
    console.error('Failed to load categories:', err);
  }
}

// ─── Main product loading ─────────────────────────────────────────────────────
async function loadProducts(resetPage = false) {
  if (resetPage) currentPage = 1;

  const grid = document.getElementById('products-grid');
  const loading = document.getElementById('loading-state');
  const emptyState = document.getElementById('empty-state');
  const paginationEl = document.getElementById('pagination');

  if (loading) loading.style.display = 'flex';
  if (grid) grid.innerHTML = '';
  if (emptyState) emptyState.style.display = 'none';

  const params = {
    page: currentPage,
    limit: 12,
    ...currentFilters,
  };

  // Remove empty/undefined params
  Object.keys(params).forEach((k) => {
    if (!params[k] || params[k] === 'All') delete params[k];
  });

  try {
    const result = await Products.getAll(params);

    if (loading) loading.style.display = 'none';

    if (!result.data || result.data.length === 0) {
      if (emptyState) emptyState.style.display = 'flex';
      if (paginationEl) paginationEl.innerHTML = '';
      return;
    }

    renderProducts(result.data);
    renderPagination(result.pagination);
  } catch (error) {
    if (loading) loading.style.display = 'none';
    showToast('Failed to load products. Is the server running?', 'error');
    if (emptyState) emptyState.style.display = 'flex';
  }
}

// ─── Render product cards ─────────────────────────────────────────────────────
function renderProducts(products) {
  const grid = document.getElementById('products-grid');
  if (!grid) return;

  grid.innerHTML = products.map((product) => createProductCard(product)).join('');

  // Add event listeners to wishlist buttons
  grid.querySelectorAll('.wishlist-btn').forEach((btn) => {
    btn.addEventListener('click', handleWishlistToggle);
  });

  // Animate cards in
  setTimeout(() => {
    grid.querySelectorAll('.product-card').forEach((card, i) => {
      setTimeout(() => card.classList.add('visible'), i * 60);
    });
  }, 50);
}

function createProductCard(product) {
  const inWishlist = wishlist.includes(product._id);
  const hasImage = product.images && product.images.length > 0;
  const imageHtml = hasImage
    ? `<img src="http://localhost:5000${product.images[0]}" alt="${product.title}" loading="lazy" onerror="this.style.display='none';this.nextElementSibling.style.display='flex'">`
    : '';
  const placeholderHtml = `<div class="card-img-placeholder" style="${hasImage ? 'display:none' : ''}">${getPlaceholderImage(product.category)}</div>`;

  return `
    <article class="product-card" data-id="${product._id}">
      <a href="/product-detail.html?id=${product._id}" class="card-image-link">
        <div class="card-image">
          ${imageHtml}
          ${placeholderHtml}
          <span class="card-category">${product.category}</span>
          ${product.condition ? `<span class="card-condition">${product.condition}</span>` : ''}
        </div>
      </a>
      <div class="card-body">
        <h3 class="card-title">
          <a href="/product-detail.html?id=${product._id}">${product.title}</a>
        </h3>
        <p class="card-description">${product.description.substring(0, 90)}${product.description.length > 90 ? '...' : ''}</p>
        <div class="card-footer">
          <span class="card-price">${formatPrice(product.price)}</span>
          <div class="card-actions">
            <button class="wishlist-btn ${inWishlist ? 'active' : ''}" 
                    data-id="${product._id}" 
                    title="${inWishlist ? 'Remove from wishlist' : 'Add to wishlist'}"
                    aria-label="Toggle wishlist">
              ${inWishlist ? '❤️' : '🤍'}
            </button>
            <a href="/product-detail.html?id=${product._id}" class="btn btn-sm btn-primary">View</a>
          </div>
        </div>
        <div class="card-meta">
          <span class="seller-name">👤 ${product.seller?.name || 'Unknown'}</span>
          <span class="post-time">🕐 ${timeAgo(product.createdAt)}</span>
        </div>
      </div>
    </article>
  `;
}

// ─── Wishlist toggle handler ───────────────────────────────────────────────────
async function handleWishlistToggle(e) {
  if (!isLoggedIn()) {
    showToast('Please log in to save products to your wishlist.', 'info');
    window.location.href = '/login.html';
    return;
  }

  const btn = e.currentTarget;
  const productId = btn.dataset.id;

  try {
    const result = await Users.toggleWishlist(productId);
    if (result.inWishlist) {
      wishlist.push(productId);
      btn.textContent = '❤️';
      btn.classList.add('active');
      btn.title = 'Remove from wishlist';
    } else {
      wishlist = wishlist.filter((id) => id !== productId);
      btn.textContent = '🤍';
      btn.classList.remove('active');
      btn.title = 'Add to wishlist';
    }
    showToast(result.message, 'success');
  } catch (error) {
    showToast(error.message || 'Failed to update wishlist.', 'error');
  }
}

// ─── Pagination rendering ─────────────────────────────────────────────────────
function renderPagination(pagination) {
  const el = document.getElementById('pagination');
  if (!el || !pagination) return;

  const { page, totalPages, total } = pagination;

  if (totalPages <= 1) {
    el.innerHTML = `<p class="results-count">${total} product${total !== 1 ? 's' : ''} found</p>`;
    return;
  }

  let html = `<p class="results-count">${total} products found</p><div class="page-buttons">`;

  // Prev button
  html += `<button class="page-btn" ${page === 1 ? 'disabled' : ''} onclick="goToPage(${page - 1})">← Prev</button>`;

  // Page numbers
  for (let i = 1; i <= totalPages; i++) {
    if (i === 1 || i === totalPages || (i >= page - 2 && i <= page + 2)) {
      html += `<button class="page-btn ${i === page ? 'active' : ''}" onclick="goToPage(${i})">${i}</button>`;
    } else if (i === page - 3 || i === page + 3) {
      html += `<span class="page-ellipsis">…</span>`;
    }
  }

  // Next button
  html += `<button class="page-btn" ${page === totalPages ? 'disabled' : ''} onclick="goToPage(${page + 1})">Next →</button>`;
  html += `</div>`;

  el.innerHTML = html;
}

function goToPage(page) {
  currentPage = page;
  loadProducts();
  window.scrollTo({ top: 0, behavior: 'smooth' });
}

// ─── Event Listeners ─────────────────────────────────────────────────────────
function setupEventListeners() {
  // Search input with debounce
  const searchInput = document.getElementById('search-input');
  if (searchInput) {
    searchInput.addEventListener('input', () => {
      clearTimeout(searchTimeout);
      searchTimeout = setTimeout(() => {
        currentFilters.search = searchInput.value.trim();
        loadProducts(true);
      }, 400);
    });
  }

  // Category filter
  const categoryFilter = document.getElementById('filter-category');
  if (categoryFilter) {
    categoryFilter.addEventListener('change', () => {
      currentFilters.category = categoryFilter.value;
      loadProducts(true);
    });
  }

  // Price range
  const minPrice = document.getElementById('filter-min-price');
  const maxPrice = document.getElementById('filter-max-price');
  const applyPriceBtn = document.getElementById('apply-price');
  if (applyPriceBtn) {
    applyPriceBtn.addEventListener('click', () => {
      currentFilters.minPrice = minPrice?.value || '';
      currentFilters.maxPrice = maxPrice?.value || '';
      loadProducts(true);
    });
  }

  // Sort
  const sortSelect = document.getElementById('sort-select');
  if (sortSelect) {
    sortSelect.addEventListener('change', () => {
      currentFilters.sort = sortSelect.value;
      loadProducts(true);
    });
  }

  // Clear filters button
  const clearBtn = document.getElementById('clear-filters');
  if (clearBtn) {
    clearBtn.addEventListener('click', () => {
      currentFilters = {};
      if (searchInput) searchInput.value = '';
      if (categoryFilter) categoryFilter.value = '';
      if (minPrice) minPrice.value = '';
      if (maxPrice) maxPrice.value = '';
      if (sortSelect) sortSelect.value = '-createdAt';
      loadProducts(true);
    });
  }
}
