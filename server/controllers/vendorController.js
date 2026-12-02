const mongoose = require('mongoose');
const Vendor = require('../models/Vendor');
const Product = require('../models/Product');
const Purchase = require('../models/Purchase');
const Roll = require('../models/Roll');
const asyncHandler = require('../utils/asyncHandler');
const { getPagination, paginatedResponse } = require('../utils/pagination');
const getSort = require('../utils/sort');
const publishChange = require('../utils/realtime');

exports.getVendors = asyncHandler(async (req, res) => {
  const { page, limit, skip } = getPagination(req.query);
  const filter = {};
  if (req.query.active !== undefined) filter.isActive = req.query.active === 'true';
  if (req.query.search) {
    const search = new RegExp(req.query.search.trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');
    filter.$or = [{ name: search }, { contactPerson: search }];
  }
  const [vendors, total] = await Promise.all([
    Vendor.find(filter)
      .sort(getSort(req.query, ['name', 'contactPerson', 'createdAt'], { name: 1, _id: 1 }))
      .skip(skip)
      .limit(limit),
    Vendor.countDocuments(filter)
  ]);
  res.json(paginatedResponse(vendors, page, limit, total));
});

exports.getVendor = asyncHandler(async (req, res) => {
  const vendor = await Vendor.findById(req.params.id);
  if (!vendor) return res.status(404).json({ success: false, message: 'Vendor not found' });
  res.json({ success: true, data: vendor });
});

exports.createVendor = asyncHandler(async (req, res) => {
  const vendor = await Vendor.create(req.body);
  await publishChange(req, ['vendor:created'], { vendorId: String(vendor._id), vendor }, {
    type: 'success',
    title: 'Vendor added',
    message: `${vendor.name} was added to the vendor list.`
  });
  res.status(201).json({ success: true, data: vendor, message: 'Vendor created' });
});

exports.updateVendor = asyncHandler(async (req, res) => {
  const vendor = await Vendor.findByIdAndUpdate(req.params.id, req.body, { new: true, runValidators: true });
  if (!vendor) return res.status(404).json({ success: false, message: 'Vendor not found' });
  await publishChange(req, ['vendor:updated'], { vendorId: String(vendor._id), vendor }, {
    type: 'info',
    title: 'Vendor updated',
    message: `${vendor.name} details were updated.`
  });
  res.json({ success: true, data: vendor, message: 'Vendor updated' });
});

exports.updateVendorStatus = asyncHandler(async (req, res) => {
  const vendor = await Vendor.findByIdAndUpdate(
    req.params.id,
    { isActive: req.body.isActive },
    { new: true, runValidators: true }
  );
  if (!vendor) return res.status(404).json({ success: false, message: 'Vendor not found' });
  await publishChange(req, ['vendor:statusChanged'], {
    vendorId: String(vendor._id),
    isActive: vendor.isActive,
    vendor
  }, {
    type: 'info',
    title: `Vendor ${vendor.isActive ? 'activated' : 'deactivated'}`,
    message: `${vendor.name} is ${vendor.isActive ? 'active' : 'inactive'}.`
  });
  res.json({ success: true, data: vendor, message: `Vendor ${vendor.isActive ? 'activated' : 'deactivated'}` });
});

exports.getVendorPurchases = asyncHandler(async (req, res) => {
  if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
    const error = new Error('Invalid vendor ID');
    error.statusCode = 400;
    throw error;
  }
  const vendorId = new mongoose.Types.ObjectId(req.params.id);
  const { page, limit, skip } = getPagination(req.query);
  const filter = { vendor: vendorId };
  if (req.query.from || req.query.to) {
    filter.purchaseDate = {};
    if (req.query.from) filter.purchaseDate.$gte = new Date(req.query.from);
    if (req.query.to) filter.purchaseDate.$lte = new Date(`${req.query.to}T23:59:59.999Z`);
  }
  if (req.query.product) filter.product = req.query.product;
  if (req.query.search) {
    const search = new RegExp(req.query.search.trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');
    const matchingProducts = await Product.find({ $or: [{ name: search }, { sku: search }] }).select('_id').lean();
    const productIds = matchingProducts.map((product) => product._id);
    filter.$or = [{ invoiceNumber: search }, { product: { $in: productIds } }];
  }

  const [purchases, total] = await Promise.all([
    Purchase.find(filter)
    .populate('product', 'name sku')
    .sort(getSort(req.query, ['purchaseDate', 'quantity', 'purchasePrice'], { purchaseDate: -1, _id: -1 }))
    .skip(skip)
    .limit(limit),
    Purchase.countDocuments(filter)
  ]);
  const purchaseIds = purchases.map((purchase) => purchase._id);

  const rollCounts = await Roll.aggregate([
    { $match: { vendor: vendorId, purchase: { $in: purchaseIds } } },
    { $group: { _id: '$purchase', rolls: { $sum: 1 }, metres: { $sum: '$originalLength' } } }
  ]);
  const counts = new Map(rollCounts.map((item) => [String(item._id), item]));

  res.json(paginatedResponse(
    purchases.map((purchase) => ({
      ...purchase.toObject(),
      rollCount: counts.get(String(purchase._id))?.rolls || 0,
      totalMetres: counts.get(String(purchase._id))?.metres || 0
    })),
    page,
    limit,
    total
  ));
});
