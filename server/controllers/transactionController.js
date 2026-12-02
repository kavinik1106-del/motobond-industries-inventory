const Transaction = require('../models/Transaction');
const Product = require('../models/Product');
const Roll = require('../models/Roll');
const asyncHandler = require('../utils/asyncHandler');
const { getPagination, paginatedResponse } = require('../utils/pagination');
const getSort = require('../utils/sort');

exports.getTransactions = asyncHandler(async (req, res) => {
  const { page, limit, skip } = getPagination(req.query);
  const filter = {};
  if (req.query.type) filter.type = req.query.type;
  if (req.query.product) filter.product = req.query.product;
  if (req.query.roll) filter.roll = req.query.roll;
  if (req.query.vendor) filter.vendor = req.query.vendor;
  if (req.query.search) {
    const search = new RegExp(req.query.search.trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');
    const [products, rolls] = await Promise.all([
      Product.find({ $or: [{ name: search }, { sku: search }] }).select('_id').lean(),
      Roll.find({ rollId: search }).select('_id').lean()
    ]);
    filter.$or = [
      { notes: search },
      { invoiceNumber: search },
      { product: { $in: products.map((product) => product._id) } },
      { roll: { $in: rolls.map((roll) => roll._id) } }
    ];
  }
  if (req.query.from || req.query.to) {
    filter.createdAt = {};
    if (req.query.from) filter.createdAt.$gte = new Date(req.query.from);
    if (req.query.to) filter.createdAt.$lte = new Date(`${req.query.to}T23:59:59.999Z`);
  }

  const [transactions, total] = await Promise.all([
    Transaction.find(filter)
      .populate('product', 'name sku')
      .populate('roll', 'rollId')
      .populate('vendor', 'name')
      .sort(getSort(req.query, ['createdAt', 'type', 'lengthChanged', 'remainingAfter'], { createdAt: -1, _id: -1 }))
      .skip(skip)
      .limit(limit),
    Transaction.countDocuments(filter)
  ]);
  res.json(paginatedResponse(transactions, page, limit, total));
});

exports.getTransaction = asyncHandler(async (req, res) => {
  const transaction = await Transaction.findById(req.params.id)
    .populate('product', 'name sku')
    .populate('roll', 'rollId')
    .populate('vendor', 'name');
  if (!transaction) return res.status(404).json({ success: false, message: 'Transaction not found' });
  res.json({ success: true, data: transaction });
});
