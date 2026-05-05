/**
 * routes/userRoutes.js - User Routes
 * Handles wishlist management and public user profiles
 */

const express = require('express');
const router = express.Router();
const {
  getWishlist,
  toggleWishlist,
  getPublicProfile,
} = require('../controllers/userController');
const { protect } = require('../middleware/auth');

// @route   GET /api/users/wishlist  (Protected)
router.get('/wishlist', protect, getWishlist);

// @route   POST /api/users/wishlist/:productId  (Protected)
router.post('/wishlist/:productId', protect, toggleWishlist);

// @route   GET /api/users/:id  (Public profile)
router.get('/:id', getPublicProfile);

module.exports = router;
