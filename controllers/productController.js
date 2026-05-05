/**
 * controllers/productController.js
 * Handles CRUD operations for product listings
 * Supports search, filter, pagination, and image uploads
 */

const Product = require('../models/Product');

/**
 * @route   GET /api/products
 * @desc    Get all active products with optional search, filter, and pagination
 * @access  Public
 * @query   search, category, minPrice, maxPrice, page, limit, sort
 */
exports.getProducts = async (req, res, next) => {
  try {
    const {
      search,
      category,
      minPrice,
      maxPrice,
      page = 1,
      limit = 12,
      sort = '-createdAt',
      condition,
    } = req.query;

    // Build query filter
    const filter = { status: 'active' };

    // Full-text search on title and description
    if (search && search.trim()) {
      filter.$text = { $search: search.trim() };
    }

    // Category filter
    if (category && category !== 'All') {
      filter.category = category;
    }

    // Price range filter
    if (minPrice || maxPrice) {
      filter.price = {};
      if (minPrice) filter.price.$gte = Number(minPrice);
      if (maxPrice) filter.price.$lte = Number(maxPrice);
    }

    // Condition filter
    if (condition) {
      filter.condition = condition;
    }

    // Pagination
    const pageNum = Math.max(1, parseInt(page));
    const limitNum = Math.min(50, Math.max(1, parseInt(limit)));
    const skip = (pageNum - 1) * limitNum;

    // Determine sort order
    let sortOption = {};
    switch (sort) {
      case 'price-asc':  sortOption = { price: 1 }; break;
      case 'price-desc': sortOption = { price: -1 }; break;
      case 'oldest':     sortOption = { createdAt: 1 }; break;
      default:           sortOption = { createdAt: -1 }; // newest first
    }

    // Execute query with seller population
    const [products, total] = await Promise.all([
      Product.find(filter)
        .populate('seller', 'name email phone location avatar')
        .sort(sortOption)
        .skip(skip)
        .limit(limitNum)
        .lean(),
      Product.countDocuments(filter),
    ]);

    res.json({
      success: true,
      data: products,
      pagination: {
        total,
        page: pageNum,
        limit: limitNum,
        totalPages: Math.ceil(total / limitNum),
        hasNext: pageNum < Math.ceil(total / limitNum),
        hasPrev: pageNum > 1,
      },
    });
  } catch (error) {
    next(error);
  }
};

/**
 * @route   GET /api/products/my
 * @desc    Get all products listed by the logged-in user
 * @access  Private
 */
exports.getMyProducts = async (req, res, next) => {
  try {
    const products = await Product.find({ seller: req.user._id })
      .sort({ createdAt: -1 })
      .lean();

    res.json({ success: true, data: products, count: products.length });
  } catch (error) {
    next(error);
  }
};

/**
 * @route   GET /api/products/:id
 * @desc    Get a single product by ID, increment view count
 * @access  Public
 */
exports.getProduct = async (req, res, next) => {
  try {
    const product = await Product.findById(req.params.id)
      .populate('seller', 'name email phone location avatar bio createdAt');

    if (!product) {
      return res.status(404).json({ success: false, message: 'Product not found.' });
    }

    // Increment view count asynchronously (don't await)
    Product.findByIdAndUpdate(req.params.id, { $inc: { views: 1 } }).exec();

    res.json({ success: true, data: product });
  } catch (error) {
    next(error);
  }
};

/**
 * @route   POST /api/products
 * @desc    Create a new product listing
 * @access  Private
 */
exports.createProduct = async (req, res, next) => {
  try {
    const { title, description, price, category, condition } = req.body;

    // Collect uploaded image paths
    const images = req.files ? req.files.map((f) => `/uploads/${f.filename}`) : [];

    const product = await Product.create({
      title,
      description,
      price: parseFloat(price),
      category,
      condition: condition || 'Good',
      images,
      seller: req.user._id,
    });

    // Populate seller for response
    await product.populate('seller', 'name email phone location avatar');

    res.status(201).json({ success: true, data: product, message: 'Product listed successfully!' });
  } catch (error) {
    next(error);
  }
};

/**
 * @route   PUT /api/products/:id
 * @desc    Update a product listing (owner only)
 * @access  Private
 */
exports.updateProduct = async (req, res, next) => {
  try {
    let product = await Product.findById(req.params.id);

    if (!product) {
      return res.status(404).json({ success: false, message: 'Product not found.' });
    }

    // Ensure the logged-in user owns this product
    if (product.seller.toString() !== req.user._id.toString()) {
      return res.status(403).json({ success: false, message: 'You are not authorized to update this product.' });
    }

    const { title, description, price, category, condition, status } = req.body;

    // Build update object
    const updateData = {};
    if (title) updateData.title = title;
    if (description) updateData.description = description;
    if (price !== undefined) updateData.price = parseFloat(price);
    if (category) updateData.category = category;
    if (condition) updateData.condition = condition;
    if (status) updateData.status = status;

    // If new images are uploaded, append them (or replace — using replace here)
    if (req.files && req.files.length > 0) {
      updateData.images = req.files.map((f) => `/uploads/${f.filename}`);
    }

    product = await Product.findByIdAndUpdate(req.params.id, updateData, {
      new: true,
      runValidators: true,
    }).populate('seller', 'name email phone location avatar');

    res.json({ success: true, data: product, message: 'Product updated successfully!' });
  } catch (error) {
    next(error);
  }
};

/**
 * @route   DELETE /api/products/:id
 * @desc    Delete a product listing (owner only)
 * @access  Private
 */
exports.deleteProduct = async (req, res, next) => {
  try {
    const product = await Product.findById(req.params.id);

    if (!product) {
      return res.status(404).json({ success: false, message: 'Product not found.' });
    }

    // Ensure the logged-in user owns this product
    if (product.seller.toString() !== req.user._id.toString()) {
      return res.status(403).json({ success: false, message: 'You are not authorized to delete this product.' });
    }

    await product.deleteOne();

    res.json({ success: true, message: 'Product deleted successfully.' });
  } catch (error) {
    next(error);
  }
};

/**
 * @route   POST /api/products/:id/interest
 * @desc    Toggle "Interested" status for a product
 * @access  Private
 */
exports.toggleInterest = async (req, res, next) => {
  try {
    const product = await Product.findById(req.params.id);
    if (!product) {
      return res.status(404).json({ success: false, message: 'Product not found.' });
    }

    const userId = req.user._id;
    const isInterested = product.interestedUsers.includes(userId);

    if (isInterested) {
      product.interestedUsers.pull(userId);
    } else {
      product.interestedUsers.push(userId);
    }

    await product.save();

    res.json({
      success: true,
      interested: !isInterested,
      count: product.interestedUsers.length,
      message: isInterested ? 'Removed interest.' : 'Marked as interested!',
    });
  } catch (error) {
    next(error);
  }
};

/**
 * @route   GET /api/products/categories
 * @desc    Get list of all available categories
 * @access  Public
 */
exports.getCategories = async (req, res) => {
  res.json({ success: true, categories: Product.schema.statics.CATEGORIES });
};
