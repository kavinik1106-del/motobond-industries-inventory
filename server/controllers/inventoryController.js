const mongoose = require('mongoose');
const Product = require('../models/Product');
const Vendor = require('../models/Vendor');
const Roll = require('../models/Roll');
const asyncHandler = require('../utils/asyncHandler');
const { getPagination, paginatedResponse } = require('../utils/pagination');
const getSort = require('../utils/sort');
const inventoryService = require('../services/inventoryService');
const publishChange = require('../utils/realtime');

exports.getInventory = asyncHandler(async (req, res) => {
  const { page, limit, skip } = getPagination(req.query);
  const match = { isActive: true };
  if (req.query.category) match.category = req.query.category;
  if (req.query.search) {
    const search = new RegExp(req.query.search.trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');
    match.$or = [{ name: search }, { sku: search }];
  }

  const [products, total] = await Promise.all([
    Product.find(match)
      .sort(getSort(req.query, ['name', 'sku', 'category', 'minStockLevel'], { name: 1, _id: 1 }))
      .skip(skip)
      .limit(limit)
      .lean(),
    Product.countDocuments(match)
  ]);
  if (!products.length) return res.json(paginatedResponse([], page, limit, total));

  const productIds = products.map((product) => product._id);
  const [rollSummary, latestVendorSummary] = await Promise.all([
    Roll.aggregate([
      { $match: { product: { $in: productIds } } },
      {
        $group: {
          _id: '$product',
          availableRollCount: {
            $sum: { $cond: [{ $and: [{ $eq: ['$status', 'AVAILABLE'] }, { $gt: ['$remainingLength', 0] }] }, 1, 0] }
          },
          availableMetres: {
            $sum: { $cond: [{ $and: [{ $eq: ['$status', 'AVAILABLE'] }, { $gt: ['$remainingLength', 0] }] }, '$remainingLength', 0] }
          },
          inventoryValue: {
            $sum: {
              $cond: [
                { $and: [{ $eq: ['$status', 'AVAILABLE'] }, { $gt: ['$remainingLength', 0] }] },
                { $multiply: ['$remainingLength', '$purchasePricePerMetre'] },
                0
              ]
            }
          }
        }
      }
    ]),
    Roll.aggregate([
      { $match: { product: { $in: productIds }, vendor: { $ne: null } } },
      { $sort: { purchaseDate: -1, _id: -1 } },
      { $group: { _id: '$product', vendor: { $first: '$vendor' } } },
      { $lookup: { from: Vendor.collection.name, localField: 'vendor', foreignField: '_id', as: 'vendor' } },
      { $unwind: { path: '$vendor', preserveNullAndEmptyArrays: true } },
      { $project: { vendorName: '$vendor.name' } }
    ])
  ]);
  const summaryByProduct = new Map(rollSummary.map((item) => [String(item._id), item]));
  const vendorByProduct = new Map(latestVendorSummary.map((item) => [String(item._id), item.vendorName]));

  const data = products.map((product) => {
    const summary = summaryByProduct.get(String(product._id));
    const availableMetres = summary?.availableMetres || 0;
    return {
      ...product,
      availableRollCount: summary?.availableRollCount || 0,
      availableMetres,
      inventoryValue: summary?.inventoryValue || 0,
      latestVendorName: vendorByProduct.get(String(product._id)) || null,
      lowStock: availableMetres < product.minStockLevel,
      stockStatus: availableMetres === 0
        ? 'CRITICAL'
        : availableMetres < product.minStockLevel ? 'LOW' : 'HEALTHY'
    };
  });

  res.json(paginatedResponse(data, page, limit, total));
});

exports.getProductInventory = asyncHandler(async (req, res) => {
  const product = await Product.findById(req.params.id);
  if (!product) return res.status(404).json({ success: false, message: 'Product not found' });

  const { page, limit, skip } = getPagination(req.query);
  const filter = { product: product._id };
  if (req.query.status) filter.status = req.query.status;
  if (req.query.vendor) filter.vendor = req.query.vendor;
  if (req.query.search) {
    const search = new RegExp(req.query.search.trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');
    filter.rollId = search;
  }
  const sort = getSort(
    req.query,
    ['rollId', 'originalLength', 'remainingLength', 'purchaseDate', 'status'],
    { status: 1, purchaseDate: -1, _id: -1 }
  );
  const [rolls, total] = await Promise.all([
    Roll.find(filter)
    .populate('vendor', 'name')
    .sort(sort)
    .skip(skip)
    .limit(limit),
    Roll.countDocuments(filter)
  ]);

  res.json({
    success: true,
    data: {
      product,
      rolls,
      pagination: { page, limit, total, pages: Math.ceil(total / limit) }
    }
  });
});

exports.receiveStock = asyncHandler(async (req, res) => {
  const product = await Product.findOne({ _id: req.body.product, isActive: true });
  if (!product) return res.status(404).json({ success: false, message: 'Active product not found' });
  const vendor = await Vendor.findOne({ _id: req.body.vendor, isActive: true });
  if (!vendor) return res.status(404).json({ success: false, message: 'Active vendor not found' });

  const result = await inventoryService.receiveStock({
    product,
    vendor: vendor._id,
    numberOfRolls: req.body.numberOfRolls,
    lengthPerRoll: req.body.lengthPerRoll,
    purchaseDate: req.body.purchaseDate,
    invoiceNumber: req.body.invoiceNumber,
    purchasePrice: req.body.purchasePrice,
    notes: req.body.notes
  });

  const payload = {
    type: 'RECEIPT',
    productId: String(product._id),
    productName: product.name,
    vendorId: String(vendor._id),
    rollIds: result.rolls.map((roll) => String(roll._id)),
    rollCount: result.rolls.length,
    totalMetres: result.rolls.length * req.body.lengthPerRoll
  };
  await publishChange(
    req,
    ['inventory:received', 'inventory:updated', 'transaction:created', 'dashboard:updated', 'lowstock:updated'],
    payload,
    { type: 'success', title: 'Stock received', message: `${payload.rollCount} roll(s) of ${product.name} received.` }
  );

  res.status(201).json({
    success: true,
    data: result,
    message: `Received ${result.rolls.length} roll(s), total ${result.rolls.length * req.body.lengthPerRoll} metres`
  });
});

exports.cutRoll = asyncHandler(async (req, res) => {
  const roll = await inventoryService.cutRoll({
    rollId: req.body.roll,
    cutLength: req.body.cutLength,
    notes: req.body.notes
  });
  const payload = {
    type: 'CUT',
    productId: String(roll.product),
    rollId: String(roll._id),
    rollCode: roll.rollId,
    remainingLength: roll.remainingLength,
    status: roll.status,
    cutLength: Number(req.body.cutLength)
  };
  await publishChange(
    req,
    ['inventory:cut', 'inventory:updated', 'transaction:created', 'dashboard:updated', 'lowstock:updated'],
    payload,
    { type: 'success', title: 'Tape cut recorded', message: `${payload.cutLength} m cut from ${payload.rollCode}; ${payload.remainingLength} m remain.` }
  );
  res.json({ success: true, data: roll, message: 'Tape cut recorded' });
});

exports.damageRoll = asyncHandler(async (req, res) => {
  const roll = await inventoryService.damageRoll({
    rollId: req.body.roll,
    damagedLength: req.body.damagedLength,
    notes: req.body.notes
  });
  const payload = {
    type: 'DAMAGE',
    productId: String(roll.product),
    rollId: String(roll._id),
    rollCode: roll.rollId,
    remainingLength: roll.remainingLength,
    status: roll.status,
    damagedLength: Number(req.body.damagedLength)
  };
  await publishChange(
    req,
    ['inventory:damaged', 'inventory:updated', 'transaction:created', 'dashboard:updated', 'lowstock:updated'],
    payload,
    { type: 'warning', title: 'Damaged stock recorded', message: `${payload.rollCode} has ${payload.remainingLength} m usable after damage.` }
  );
  res.json({ success: true, data: roll, message: 'Damaged stock recorded' });
});

exports.adjustRoll = asyncHandler(async (req, res) => {
  const roll = await inventoryService.adjustRoll({
    rollId: req.body.roll,
    newRemainingLength: req.body.newRemainingLength,
    reason: req.body.reason
  });
  const payload = {
    type: 'ADJUSTMENT',
    productId: String(roll.product),
    rollId: String(roll._id),
    rollCode: roll.rollId,
    remainingLength: roll.remainingLength,
    status: roll.status
  };
  await publishChange(
    req,
    ['inventory:adjusted', 'inventory:updated', 'transaction:created', 'dashboard:updated', 'lowstock:updated'],
    payload,
    { type: 'info', title: 'Inventory adjusted', message: `${payload.rollCode} is now recorded at ${payload.remainingLength} m.` }
  );
  res.json({ success: true, data: roll, message: 'Roll length adjusted' });
});
