/**
 * controllers/userController.js
 * Handles user wishlist management and public user profiles
 */

const User = require('../models/User');
const Product = require('../models/Product');

/**
 * @route   GET /api/users/wishlist
 * @desc    Get the logged-in user's wishlist
 * @access  Private
 */
exports.getWishlist = async (req, res, next) => {
  try {
    const user = await User.findById(req.user._id).populate({
      path: 'wishlist',
      match: { status: 'active' }, // Only show active products
      populate: {
        path: 'seller',
        select: 'name email phone location',
      },
    });

    if (!user) {
      return res.status(404).json({ success: false, message: 'User not found.' });
    }

    res.json({ success: true, data: user.wishlist, count: user.wishlist.length });
  } catch (error) {
    next(error);
  }
};

/**
 * @route   POST /api/users/wishlist/:productId
 * @desc    Toggle a product in/out of the wishlist
 * @access  Private
 */
exports.toggleWishlist = async (req, res, next) => {
  try {
    const { productId } = req.params;

    // Verify product exists
    const product = await Product.findById(productId);
    if (!product) {
      return res.status(404).json({ success: false, message: 'Product not found.' });
    }

    const user = await User.findById(req.user._id);
    const isInWishlist = user.wishlist.includes(productId);

    if (isInWishlist) {
      // Remove from wishlist
      user.wishlist.pull(productId);
      await user.save();
      res.json({ success: true, inWishlist: false, message: 'Removed from wishlist.' });
    } else {
      // Add to wishlist
      user.wishlist.push(productId);
      await user.save();
      res.json({ success: true, inWishlist: true, message: 'Added to wishlist!' });
    }
  } catch (error) {
    next(error);
  }
};

/**
 * @route   GET /api/users/:id
 * @desc    Get a public user profile and their listings
 * @access  Public
 */
exports.getPublicProfile = async (req, res, next) => {
  try {
    const user = await User.findById(req.params.id).select('-password -wishlist -email');
    if (!user) {
      return res.status(404).json({ success: false, message: 'User not found.' });
    }

    // Get their active listings
    const products = await Product.find({
      seller: req.params.id,
      status: 'active',
    })
      .sort({ createdAt: -1 })
      .lean();

    res.json({
      success: true,
      user: {
        _id: user._id,
        name: user.name,
        location: user.location,
        avatar: user.avatar,
        bio: user.bio,
        memberSince: user.createdAt,
      },
      products,
    });
  } catch (error) {
    next(error);
  }
};
