/**
 * routes/productRoutes.js - Product Routes
 * Handles CRUD for products, search, filter, and pagination
 */

const express = require('express');
const router = express.Router();
const {
  getProducts,
  getMyProducts,
  getProduct,
  createProduct,
  updateProduct,
  deleteProduct,
  toggleInterest,
  getCategories,
} = require('../controllers/productController');
const { protect } = require('../middleware/auth');
const upload = require('../middleware/upload');

// @route   GET /api/products/categories  (Must be before /:id routes)
router.get('/categories', getCategories);

// @route   GET /api/products/my  (Protected)
router.get('/my', protect, getMyProducts);

// @route   GET /api/products
router.get('/', getProducts);

// @route   POST /api/products  (Protected, up to 5 images)
router.post('/', protect, upload.array('images', 5), createProduct);

// @route   GET /api/products/:id
router.get('/:id', getProduct);

// @route   PUT /api/products/:id  (Protected, owner only)
router.put('/:id', protect, upload.array('images', 5), updateProduct);

// @route   DELETE /api/products/:id  (Protected, owner only)
router.delete('/:id', protect, deleteProduct);

// @route   POST /api/products/:id/interest  (Protected)
router.post('/:id/interest', protect, toggleInterest);

module.exports = router;
