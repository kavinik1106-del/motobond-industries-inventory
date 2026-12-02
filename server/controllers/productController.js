const Product = require('../models/Product');
const asyncHandler = require('../utils/asyncHandler');
const { getPagination, paginatedResponse } = require('../utils/pagination');
const getSort = require('../utils/sort');
const publishChange = require('../utils/realtime');

exports.getProducts = asyncHandler(async (req, res) => {
  const { page, limit, skip } = getPagination(req.query);
  const filter = {};
  if (req.query.active !== undefined) filter.isActive = req.query.active === 'true';
  if (req.query.category) filter.category = req.query.category;
  if (req.query.search) {
    const search = new RegExp(req.query.search.trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');
    filter.$or = [{ name: search }, { sku: search }, { brand: search }];
  }
  const [products, total] = await Promise.all([
    Product.find(filter)
      .sort(getSort(req.query, ['name', 'sku', 'category', 'width', 'minStockLevel', 'createdAt'], { name: 1, _id: 1 }))
      .skip(skip)
      .limit(limit),
    Product.countDocuments(filter)
  ]);
  res.json(paginatedResponse(products, page, limit, total));
});

exports.getProductCategories = asyncHandler(async (req, res) => {
  const categories = await Product.aggregate([
    { $match: { isActive: true } },
    { $group: { _id: '$category', productCount: { $sum: 1 } } },
    { $sort: { _id: 1 } },
    { $project: { _id: 0, category: '$_id', productCount: 1 } }
  ]);
  res.json({ success: true, data: categories });
});

exports.getProduct = asyncHandler(async (req, res) => {
  const product = await Product.findById(req.params.id);
  if (!product) return res.status(404).json({ success: false, message: 'Product not found' });
  res.json({ success: true, data: product });
});

exports.createProduct = asyncHandler(async (req, res) => {
  const product = await Product.create(req.body);
  const payload = { productId: String(product._id), product };
  await publishChange(req, ['product:created', 'dashboard:updated', 'lowstock:updated'], payload, {
    type: 'success',
    title: 'Product added',
    message: `${product.name} was added to the catalogue.`
  });
  res.status(201).json({ success: true, data: product, message: 'Product created' });
});

exports.updateProduct = asyncHandler(async (req, res) => {
  const product = await Product.findByIdAndUpdate(req.params.id, req.body, { new: true, runValidators: true });
  if (!product) return res.status(404).json({ success: false, message: 'Product not found' });
  await publishChange(req, ['product:updated', 'dashboard:updated', 'lowstock:updated'], {
    productId: String(product._id),
    product
  }, {
    type: 'info',
    title: 'Product updated',
    message: `${product.name} details were updated.`
  });
  res.json({ success: true, data: product, message: 'Product updated' });
});

exports.updateProductStatus = asyncHandler(async (req, res) => {
  const product = await Product.findByIdAndUpdate(
    req.params.id,
    { isActive: req.body.isActive },
    { new: true, runValidators: true }
  );
  if (!product) return res.status(404).json({ success: false, message: 'Product not found' });
  await publishChange(req, ['product:statusChanged', 'dashboard:updated', 'lowstock:updated'], {
    productId: String(product._id),
    isActive: product.isActive,
    product
  }, {
    type: 'info',
    title: `Product ${product.isActive ? 'activated' : 'deactivated'}`,
    message: `${product.name} is ${product.isActive ? 'active' : 'inactive'}.`
  });
  res.json({ success: true, data: product, message: `Product ${product.isActive ? 'activated' : 'deactivated'}` });
});
