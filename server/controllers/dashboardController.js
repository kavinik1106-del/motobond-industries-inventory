const Product = require('../models/Product');
const Roll = require('../models/Roll');
const Transaction = require('../models/Transaction');
const Purchase = require('../models/Purchase');
const Vendor = require('../models/Vendor');
const asyncHandler = require('../utils/asyncHandler');
const { getPagination, paginatedResponse } = require('../utils/pagination');
const getSort = require('../utils/sort');

exports.getSummary = asyncHandler(async (req, res) => {
  const [
    activeProductCount,
    totalProductCount,
    totalVendorCount,
    rollStats,
    lowStock,
    activeProducts,
    recentMovements
  ] = await Promise.all([
    Product.countDocuments({ isActive: true }),
    Product.countDocuments(),
    Vendor.countDocuments(),
    Roll.aggregate([
      { $match: { status: 'AVAILABLE', remainingLength: { $gt: 0 } } },
      {
        $group: {
          _id: null,
          availableRollCount: { $sum: 1 },
          availableMetres: { $sum: '$remainingLength' },
          inventoryValue: { $sum: { $multiply: ['$remainingLength', '$purchasePricePerMetre'] } }
        }
      }
    ]),
    Roll.aggregate([
      { $match: { status: 'AVAILABLE', remainingLength: { $gt: 0 } } },
      { $group: { _id: '$product', availableMetres: { $sum: '$remainingLength' } } }
    ]),
    Product.find({ isActive: true }).select('_id minStockLevel name sku').lean(),
    Transaction.find()
      .populate('product', 'name sku')
      .populate('roll', 'rollId')
      .populate('vendor', 'name')
      .sort({ createdAt: -1 })
      .limit(10)
      .lean()
  ]);

  const stockByProduct = new Map(lowStock.map((item) => [String(item._id), item.availableMetres]));
  const lowStockCount = activeProducts.filter(
    (product) => (stockByProduct.get(String(product._id)) || 0) < product.minStockLevel
  ).length;

  const stats = rollStats[0] || { availableRollCount: 0, availableMetres: 0, inventoryValue: 0 };
  res.json({
    success: true,
    data: {
      activeProductCount,
      totalProductCount,
      totalVendorCount,
      availableRollCount: stats.availableRollCount,
      availableMetres: stats.availableMetres,
      inventoryValue: stats.inventoryValue,
      lowStockCount,
      recentMovements
    }
  });
});

exports.getLowStock = asyncHandler(async (req, res) => {
  const { page, limit, skip } = getPagination(req.query);
  const productFilter = { isActive: true };
  if (req.query.search) {
    const search = new RegExp(req.query.search.trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');
    productFilter.$or = [{ name: search }, { sku: search }, { category: search }];
  }
  const products = await Product.find(productFilter).select('name sku category minStockLevel').lean();
  const stock = await Roll.aggregate([
    { $match: { status: 'AVAILABLE', remainingLength: { $gt: 0 } } },
    { $group: { _id: '$product', availableMetres: { $sum: '$remainingLength' }, availableRollCount: { $sum: 1 } } }
  ]);
  const stockByProduct = new Map(stock.map((item) => [String(item._id), item]));

  const sort = getSort(
    req.query,
    ['availableMetres', 'availableRollCount', 'name', 'sku', 'minStockLevel'],
    { availableMetres: 1, _id: 1 }
  );
  const [sortField, sortDirection] = Object.entries(sort)[0];
  const matched = products
    .map((product) => {
      const current = stockByProduct.get(String(product._id));
      return {
        ...product,
        availableMetres: current?.availableMetres || 0,
        availableRollCount: current?.availableRollCount || 0,
        stockStatus: (current?.availableMetres || 0) === 0 ? 'CRITICAL' : 'LOW'
      };
    })
    .filter((product) => product.availableMetres < product.minStockLevel)
    .sort((a, b) => {
      const left = a[sortField];
      const right = b[sortField];
      const comparison = typeof left === 'string'
        ? left.localeCompare(right) * sortDirection
        : (left - right) * sortDirection;
      return comparison || String(a._id).localeCompare(String(b._id)) * sortDirection;
    });

  res.json(paginatedResponse(matched.slice(skip, skip + limit), page, limit, matched.length));
});

exports.getStockByCategory = asyncHandler(async (req, res) => {
  const [products, stockByProduct] = await Promise.all([
    Product.find({ isActive: true }).select('_id category').lean(),
    Roll.aggregate([
      { $match: { status: 'AVAILABLE', remainingLength: { $gt: 0 } } },
      { $group: { _id: '$product', metres: { $sum: '$remainingLength' }, rolls: { $sum: 1 } } }
    ])
  ]);
  const stockMap = new Map(stockByProduct.map((item) => [String(item._id), item]));
  const totalsByCategory = new Map();
  products.forEach((product) => {
    const stock = stockMap.get(String(product._id));
    if (!stock) return;
    const current = totalsByCategory.get(product.category) || { category: product.category, metres: 0, rolls: 0 };
    current.metres += stock.metres;
    current.rolls += stock.rolls;
    totalsByCategory.set(product.category, current);
  });
  const data = [...totalsByCategory.values()].sort((first, second) => second.metres - first.metres);
  res.json({ success: true, data: data.map((item) => ({ category: item.category, metres: item.metres, rolls: item.rolls })) });
});

exports.getVendorSummary = asyncHandler(async (req, res) => {
  const data = await Purchase.aggregate([
    {
      $group: {
        _id: '$vendor',
        purchaseCount: { $sum: 1 },
        rollCount: { $sum: '$quantity' },
        totalMetres: { $sum: { $multiply: ['$quantity', '$lengthPerRoll'] } },
        purchaseValue: { $sum: '$purchasePrice' }
      }
    },
    {
      $lookup: {
        from: 'vendors',
        localField: '_id',
        foreignField: '_id',
        as: 'vendor'
      }
    },
    { $unwind: '$vendor' },
    {
      $project: {
        _id: 0,
        vendorId: '$_id',
        name: '$vendor.name',
        isActive: '$vendor.isActive',
        purchaseCount: 1,
        rollCount: 1,
        totalMetres: 1,
        purchaseValue: 1
      }
    },
    { $sort: { purchaseValue: -1, name: 1 } },
    { $limit: 10 }
  ]);
  res.json({ success: true, data });
});

exports.getMovements = asyncHandler(async (req, res) => {
  const from = req.query.from ? new Date(req.query.from) : new Date(Date.now() - 30 * 86400000);
  const to = req.query.to ? new Date(`${req.query.to}T23:59:59.999Z`) : new Date();
  const data = await Transaction.aggregate([
    { $match: { type: { $in: ['RECEIPT', 'CUT'] }, createdAt: { $gte: from, $lte: to } } },
    {
      $group: {
        _id: { date: { $dateToString: { format: '%Y-%m-%d', date: '$createdAt' } }, type: '$type' },
        metres: { $sum: { $cond: [{ $eq: ['$type', 'RECEIPT'] }, '$lengthChanged', { $abs: '$lengthChanged' }] } },
        count: { $sum: 1 }
      }
    },
    { $sort: { '_id.date': 1 } }
  ]);
  res.json({ success: true, data });
});
