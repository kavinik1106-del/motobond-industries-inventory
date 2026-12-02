const { randomUUID } = require('crypto');
const Counter = require('../models/Counter');
const Enquiry = require('../models/Enquiry');
const Notification = require('../models/Notification');
const Product = require('../models/Product');
const asyncHandler = require('../utils/asyncHandler');
const { getPagination, paginatedResponse } = require('../utils/pagination');

const csvValue = (value) => {
  const text = value == null ? '' : String(value);
  const safeText = /^[\s]*[=+\-@]/.test(text) ? `'${text}` : text;
  return `"${safeText.replace(/"/g, '""')}"`;
};

const escapeRegex = (value) => value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

const populateProduct = (query) => query.populate(
  'product',
  'name sku category brand width thickness standardRollLength'
);

const normalizeEnquiry = (enquiry) => {
  const data = enquiry?.toObject ? enquiry.toObject() : { ...enquiry };
  data.customerName = data.customerName || data.name || '';
  data.companyName = data.companyName || data.company || '';
  data.enquiryNumber = data.enquiryNumber || `LEGACY-${String(data._id).slice(-8).toUpperCase()}`;
  data.status = data.status || 'NEW';
  data.adminNotes = data.adminNotes || '';
  data.followUpAt = data.followUpAt || null;
  delete data.name;
  delete data.company;
  return data;
};

const buildFilter = (query) => {
  const filter = {};
  if (query.status) {
    filter.status = query.status === 'NEW' ? { $in: ['NEW', null] } : query.status;
  }
  if (query.search) {
    const search = new RegExp(escapeRegex(query.search.trim()), 'i');
    filter.$or = [
      { customerName: search },
      { name: search },
      { companyName: search },
      { company: search },
      { email: search },
      { enquiryNumber: search }
    ];
  }
  if (query.from || query.to) {
    filter.createdAt = {};
    if (query.from) filter.createdAt.$gte = new Date(query.from);
    if (query.to) filter.createdAt.$lte = new Date(`${query.to}T23:59:59.999Z`);
  }
  return filter;
};

const getEnquirySort = (sort) => (sort === 'oldest' ? { createdAt: 1, _id: 1 } : { createdAt: -1, _id: -1 });

const broadcast = (req, eventName, enquiry) => {
  const io = req.app.get('io');
  if (!io) return;
  io.emit(eventName, {
    id: String(enquiry._id),
    enquiryNumber: enquiry.enquiryNumber,
    status: enquiry.status,
    occurredAt: new Date().toISOString()
  });
  if (eventName === 'enquiry:statusChanged') {
    io.emit('enquiry:updated', {
      id: String(enquiry._id),
      enquiryNumber: enquiry.enquiryNumber,
      status: enquiry.status,
      occurredAt: new Date().toISOString()
    });
  }
};

const buildEnquiryNumber = async (year) => {
  const counter = await Counter.findOneAndUpdate(
    { _id: `enquiry:${year}` },
    { $inc: { value: 1 } },
    { new: true, upsert: true }
  );
  return `MB-ENQ-${year}-${String(counter.value).padStart(4, '0')}`;
};

exports.createEnquiry = asyncHandler(async (req, res) => {
  const product = await Product.findOne({ _id: req.body.product, isActive: true }).select('_id');
  if (!product) {
    return res.status(422).json({ success: false, message: 'Select an active Motobond Industries product.' });
  }

  const year = new Date().getFullYear();
  const enquiryNumber = await buildEnquiryNumber(year);
  const enquiry = await Enquiry.create({
    enquiryNumber,
    customerName: req.body.customerName,
    companyName: req.body.companyName,
    email: req.body.email,
    phone: req.body.phone,
    product: product._id,
    requiredQuantity: req.body.requiredQuantity,
    message: req.body.message
  });

  const sourceClientId = req.get?.('x-client-id') || req.headers?.['x-client-id'] || '';
  let savedNotification;
  try {
    savedNotification = await Notification.create({
      eventId: randomUUID(),
      dedupeKey: `enquiry:${enquiry._id}`,
      sourceClientId,
      type: 'info',
      title: 'New customer enquiry',
      message: 'A new customer enquiry was submitted.'
    });
  } catch (error) {
    if (error.code !== 11000) console.error('Unable to persist enquiry notification:', error);
  }

  const io = req.app.get('io');
  if (io) {
    io.emit('enquiry:new', {
      id: String(enquiry._id),
      enquiryNumber: enquiry.enquiryNumber,
      status: enquiry.status,
      sourceClientId,
      occurredAt: enquiry.createdAt
    });
    if (savedNotification) {
      io.emit('notification:new', {
        id: String(savedNotification._id),
        type: savedNotification.type,
        title: savedNotification.title,
        message: savedNotification.message,
        sourceClientId: savedNotification.sourceClientId,
        createdAt: savedNotification.createdAt,
        read: savedNotification.isRead
      });
    }
  }

  return res.status(201).json({
    success: true,
    data: { id: String(enquiry._id), enquiryNumber: enquiry.enquiryNumber },
    message: `Thank you. Your Motobond Industries enquiry reference is ${enquiryNumber}.`
  });
});

exports.getEnquiries = asyncHandler(async (req, res) => {
  const { page, limit, skip } = getPagination(req.query);
  const filter = buildFilter(req.query);
  const [enquiries, total] = await Promise.all([
    populateProduct(Enquiry.find(filter))
      .sort(getEnquirySort(req.query.sort))
      .skip(skip)
      .limit(limit)
      .lean(),
    Enquiry.countDocuments(filter)
  ]);
  return res.json(paginatedResponse(enquiries.map(normalizeEnquiry), page, limit, total));
});

exports.getEnquiryStats = asyncHandler(async (req, res) => {
  const grouped = await Enquiry.aggregate([
    { $project: { status: { $ifNull: ['$status', 'NEW'] } } },
    { $group: { _id: '$status', count: { $sum: 1 } } }
  ]);
  const counts = Object.fromEntries(grouped.map(({ _id, count }) => [_id, count]));
  return res.json({
    success: true,
    data: {
      total: grouped.reduce((sum, item) => sum + item.count, 0),
      new: counts.NEW || 0,
      underReview: counts.UNDER_REVIEW || 0,
      responded: counts.RESPONDED || 0,
      closed: counts.CLOSED || 0
    }
  });
});

exports.getEnquiry = asyncHandler(async (req, res) => {
  const enquiry = await populateProduct(Enquiry.findById(req.params.id)).lean();
  if (!enquiry) return res.status(404).json({ success: false, message: 'Enquiry not found.' });
  return res.json({ success: true, data: normalizeEnquiry(enquiry) });
});

exports.updateEnquiryStatus = asyncHandler(async (req, res) => {
  const enquiry = await Enquiry.findById(req.params.id);
  if (!enquiry) return res.status(404).json({ success: false, message: 'Enquiry not found.' });
  enquiry.status = req.body.status;
  await enquiry.save();
  broadcast(req, 'enquiry:statusChanged', enquiry);
  const updated = await populateProduct(Enquiry.findById(enquiry._id)).lean();
  return res.json({ success: true, data: normalizeEnquiry(updated) });
});

exports.updateEnquiryNotes = asyncHandler(async (req, res) => {
  const enquiry = await Enquiry.findById(req.params.id);
  if (!enquiry) return res.status(404).json({ success: false, message: 'Enquiry not found.' });
  enquiry.adminNotes = req.body.adminNotes;
  await enquiry.save();
  broadcast(req, 'enquiry:updated', enquiry);
  const updated = await populateProduct(Enquiry.findById(enquiry._id)).lean();
  return res.json({ success: true, data: normalizeEnquiry(updated) });
});

exports.updateEnquiryFollowUp = asyncHandler(async (req, res) => {
  const enquiry = await Enquiry.findById(req.params.id);
  if (!enquiry) return res.status(404).json({ success: false, message: 'Enquiry not found.' });
  enquiry.followUpAt = req.body.followUpAt ? new Date(req.body.followUpAt) : null;
  await enquiry.save();
  broadcast(req, 'enquiry:updated', enquiry);
  const updated = await populateProduct(Enquiry.findById(enquiry._id)).lean();
  return res.json({ success: true, data: normalizeEnquiry(updated) });
});

exports.exportEnquiries = asyncHandler(async (req, res) => {
  const enquiries = await populateProduct(Enquiry.find(buildFilter(req.query)))
    .sort(getEnquirySort(req.query.sort))
    .lean();
  const columns = [
    ['Reference', (item) => item.enquiryNumber || `LEGACY-${String(item._id).slice(-8).toUpperCase()}`],
    ['Customer', (item) => item.customerName || item.name || ''],
    ['Company', (item) => item.companyName || item.company || ''],
    ['Email', (item) => item.email],
    ['Phone', (item) => item.phone],
    ['Product', (item) => item.product?.name || ''],
    ['Quantity', (item) => item.requiredQuantity],
    ['Status', (item) => item.status || 'NEW'],
    ['Submitted', (item) => item.createdAt?.toISOString?.() || ''],
    ['Follow-up due', (item) => item.followUpAt?.toISOString?.() || ''],
    ['Message', (item) => item.message],
    ['Admin notes', (item) => item.adminNotes]
  ];
  const csv = [
    columns.map(([label]) => csvValue(label)).join(','),
    ...enquiries.map((item) => columns.map(([, value]) => csvValue(value(item))).join(','))
  ].join('\r\n');
  const filename = `motobond-enquiries-${new Date().toISOString().slice(0, 10)}.csv`;
  return res
    .type('text/csv')
    .attachment(filename)
    .send(`\uFEFF${csv}`);
});
