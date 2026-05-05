/**
 * js/product.js - Product Detail Page Logic
 * Fetches and renders a single product, handles interest/wishlist toggles
 */

document.addEventListener('DOMContentLoaded', async () => {
  const urlParams = new URLSearchParams(window.location.search);
  const productId = urlParams.get('id');

  if (!productId) {
    document.getElementById('product-container').innerHTML =
      '<div class="error-state"><h2>Product not found</h2><a href="/index.html" class="btn btn-primary">Browse Products</a></div>';
    return;
  }

  await loadProduct(productId);
});

async function loadProduct(id) {
  const container = document.getElementById('product-container');
  const loading = document.getElementById('loading-state');

  try {
    const result = await Products.getById(id);
    const product = result.data;

    if (loading) loading.style.display = 'none';

    // Update page title
    document.title = `${product.title} | Mini Marketplace`;

    // Check wishlist status
    let inWishlist = false;
    if (isLoggedIn()) {
      try {
        const wlResult = await Users.getWishlist();
        inWishlist = wlResult.data.some((p) => p._id === id);
      } catch {}
    }

    renderProduct(product, inWishlist);
  } catch (error) {
    if (loading) loading.style.display = 'none';
    container.innerHTML = `
      <div class="error-state">
        <div class="error-icon">🔍</div>
        <h2>Product not found</h2>
        <p>This listing may have been removed or is no longer available.</p>
        <a href="/index.html" class="btn btn-primary">Browse Products</a>
      </div>
    `;
  }
}

function renderProduct(product, inWishlist) {
  const container = document.getElementById('product-container');
  const seller = product.seller || {};
  const currentUser = getUser();
  const isOwner = currentUser && currentUser._id === seller._id;

  // Build image gallery
  const images = product.images && product.images.length > 0 ? product.images : [];
  const galleryHtml = images.length > 0
    ? `
      <div class="gallery">
        <div class="gallery-main">
          <img id="main-image" src="http://localhost:5000${images[0]}" alt="${product.title}" />
        </div>
        ${images.length > 1 ? `
        <div class="gallery-thumbs">
          ${images.map((img, i) => `
            <img src="http://localhost:5000${img}" 
                 alt="Image ${i + 1}" 
                 class="thumb ${i === 0 ? 'active' : ''}"
                 onclick="switchImage('http://localhost:5000${img}', this)"
            />
          `).join('')}
        </div>` : ''}
      </div>
    `
    : `
      <div class="gallery">
        <div class="gallery-main placeholder-gallery">
          <span>${getPlaceholderImage(product.category)}</span>
          <p>No images available</p>
        </div>
      </div>
    `;

  container.innerHTML = `
    <div class="product-detail">
      <div class="product-gallery-col">
        ${galleryHtml}
      </div>
      <div class="product-info-col">
        <div class="product-badges">
          <span class="badge badge-category">${product.category}</span>
          <span class="badge badge-condition">${product.condition || 'Good'}</span>
          <span class="badge badge-status ${product.status}">${product.status === 'active' ? '✅ Available' : product.status === 'sold' ? '❌ Sold' : '⏸ Inactive'}</span>
        </div>

        <h1 class="product-title">${product.title}</h1>
        <div class="product-price">${formatPrice(product.price)}</div>

        <div class="product-meta-row">
          <span>👁 ${product.views || 0} views</span>
          <span>🕐 Listed ${timeAgo(product.createdAt)}</span>
        </div>

        <div class="product-description">
          <h3>Description</h3>
          <p>${product.description.replace(/\n/g, '<br>')}</p>
        </div>

        ${!isOwner ? `
        <div class="product-actions">
          <button id="wishlist-btn" class="btn btn-outline ${inWishlist ? 'active' : ''}" onclick="handleWishlist('${product._id}')">
            ${inWishlist ? '❤️ Saved' : '🤍 Save to Wishlist'}
          </button>
          <button id="interest-btn" class="btn btn-primary" onclick="handleInterest('${product._id}')">
            🤝 I'm Interested
          </button>
        </div>
        ` : `
        <div class="owner-actions">
          <a href="/add-product.html?edit=${product._id}" class="btn btn-outline">✏️ Edit Listing</a>
          <button class="btn btn-danger" onclick="handleDelete('${product._id}')">🗑️ Delete Listing</button>
        </div>
        `}

        <div class="seller-card" id="seller-card">
          <h3>Seller Information</h3>
          <div class="seller-info">
            <div class="seller-avatar">
              ${seller.avatar 
                ? `<img src="http://localhost:5000${seller.avatar}" alt="${seller.name}">`
                : `<div class="avatar-placeholder">${seller.name ? seller.name[0].toUpperCase() : '?'}</div>`
              }
            </div>
            <div class="seller-details">
              <strong>${seller.name || 'Unknown Seller'}</strong>
              ${seller.location ? `<span>📍 ${seller.location}</span>` : ''}
              <span>Member since ${new Date(seller.createdAt || Date.now()).toLocaleDateString('en-US', { month: 'long', year: 'numeric' })}</span>
            </div>
          </div>
          ${isLoggedIn() && !isOwner ? `
          <div class="contact-section" id="contact-section" style="display:none">
            <h4>Contact Seller</h4>
            ${seller.phone ? `<p>📞 <a href="tel:${seller.phone}">${seller.phone}</a></p>` : ''}
            ${seller.email ? `<p>✉️ <a href="mailto:${seller.email}">${seller.email}</a></p>` : ''}
          </div>
          <button class="btn btn-success" id="contact-btn" onclick="showContact()">📞 Contact Seller</button>
          ` : !isLoggedIn() ? `
          <p class="login-prompt"><a href="/login.html">Log in</a> to contact the seller</p>
          ` : ''}
        </div>
      </div>
    </div>
  `;
}

// Switch gallery image
function switchImage(src, thumbEl) {
  const mainImg = document.getElementById('main-image');
  if (mainImg) mainImg.src = src;
  document.querySelectorAll('.thumb').forEach((t) => t.classList.remove('active'));
  thumbEl.classList.add('active');
}

// Show contact info
function showContact() {
  const section = document.getElementById('contact-section');
  const btn = document.getElementById('contact-btn');
  if (section) section.style.display = 'block';
  if (btn) btn.style.display = 'none';
}

// Handle wishlist toggle
async function handleWishlist(productId) {
  if (!isLoggedIn()) {
    showToast('Please log in to save to wishlist.', 'info');
    window.location.href = `/login.html?redirect=${encodeURIComponent(window.location.href)}`;
    return;
  }
  try {
    const result = await Users.toggleWishlist(productId);
    const btn = document.getElementById('wishlist-btn');
    if (result.inWishlist) {
      btn.textContent = '❤️ Saved';
      btn.classList.add('active');
    } else {
      btn.textContent = '🤍 Save to Wishlist';
      btn.classList.remove('active');
    }
    showToast(result.message, 'success');
  } catch (error) {
    showToast(error.message, 'error');
  }
}

// Handle interest
async function handleInterest(productId) {
  if (!isLoggedIn()) {
    showToast('Please log in to show interest.', 'info');
    window.location.href = `/login.html?redirect=${encodeURIComponent(window.location.href)}`;
    return;
  }
  try {
    const result = await Products.toggleInterest(productId);
    const btn = document.getElementById('interest-btn');
    btn.textContent = result.interested ? '✅ Interested!' : '🤝 I\'m Interested';
    showToast(result.message, 'success');
  } catch (error) {
    showToast(error.message, 'error');
  }
}

// Handle delete
async function handleDelete(productId) {
  if (!confirm('Are you sure you want to delete this listing? This action cannot be undone.')) return;
  try {
    await Products.delete(productId);
    showToast('Product deleted successfully.', 'success');
    setTimeout(() => { window.location.href = '/dashboard.html'; }, 1200);
  } catch (error) {
    showToast(error.message || 'Failed to delete product.', 'error');
  }
}
