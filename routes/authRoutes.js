/**
 * routes/authRoutes.js - Authentication Routes
 * Handles user registration, login, profile management
 */

const express = require('express');
const router = express.Router();
const {
  register,
  login,
  getMe,
  updateProfile,
  changePassword,
} = require('../controllers/authController');
const { protect } = require('../middleware/auth');
const upload = require('../middleware/upload');

// @route   POST /api/auth/register
router.post('/register', register);

// @route   POST /api/auth/login
router.post('/login', login);

// @route   GET /api/auth/me  (Protected)
router.get('/me', protect, getMe);

// @route   PUT /api/auth/profile  (Protected, optional avatar upload)
router.put('/profile', protect, upload.single('avatar'), updateProfile);

// @route   PUT /api/auth/change-password  (Protected)
router.put('/change-password', protect, changePassword);

module.exports = router;
