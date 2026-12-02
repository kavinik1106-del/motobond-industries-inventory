const test = require('node:test');
const assert = require('node:assert/strict');
const mongoose = require('mongoose');
const { MongoMemoryReplSet } = require('mongodb-memory-server');

const Product = require('../models/Product');
const Vendor = require('../models/Vendor');
const Roll = require('../models/Roll');
const Purchase = require('../models/Purchase');
const Transaction = require('../models/Transaction');
const Counter = require('../models/Counter');
const Notification = require('../models/Notification');
const Enquiry = require('../models/Enquiry');
const { receiveStock, cutRoll, damageRoll, adjustRoll } = require('../services/inventoryService');
const dashboardController = require('../controllers/dashboardController');
const productController = require('../controllers/productController');
const vendorController = require('../controllers/vendorController');
const inventoryController = require('../controllers/inventoryController');
const notificationController = require('../controllers/notificationController');
const enquiryController = require('../controllers/enquiryController');
const requireAdmin = require('../middleware/requireAdmin');
const { validationResult } = require('express-validator');
const {
  createEnquiryValidators,
  updateEnquiryFollowUpValidators
} = require('../validators/enquiryValidators');

let mongo;

test.before(async () => {
  mongo = await MongoMemoryReplSet.create({ replSet: { count: 1, storageEngine: 'wiredTiger' } });
  await mongoose.connect(mongo.getUri());
});

test.after(async () => {
  await mongoose.disconnect();
  await mongo.stop();
});

test.beforeEach(async () => {
  await Promise.all([
    Transaction.deleteMany({}),
    Notification.deleteMany({}),
    Enquiry.deleteMany({}),
    Counter.deleteMany({}),
    Roll.deleteMany({}),
    Purchase.deleteMany({}),
    Product.deleteMany({}),
    Vendor.deleteMany({})
  ]);
});

const createProduct = (overrides = {}) => Product.create({
  name: 'Test Automotive Tape',
  sku: `MB-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
  category: 'Automotive protection tapes',
  width: 50,
  thickness: 180,
  brand: 'Motobond Test',
  standardRollLength: 100,
  purchasePrice: 25,
  sellingPrice: 40,
  minStockLevel: 100,
  isActive: true,
  ...overrides
});

const createVendor = (name) => Vendor.create({
  name,
  contactPerson: 'Sales Contact',
  email: `${name.toLowerCase().replace(/[^a-z]/g, '')}@example.com`,
  phone: '+91 9000000000',
  isActive: true
});

const invokeController = async (handler, req) => {
  let responseBody;
  const res = {
    json(payload) {
      responseBody = payload;
      return this;
    },
    status() {
      return this;
    }
  };
  await handler(req, res, (error) => {
    if (error) throw error;
  });
  return responseBody;
};

test('rejects over-cutting without stock or CUT transaction changes', async () => {
  const product = await createProduct();
  const vendor = await createVendor('Vendor One');
  const received = await receiveStock({
    product,
    vendor: vendor._id,
    numberOfRolls: 1,
    lengthPerRoll: 50,
    purchaseDate: new Date(),
    invoiceNumber: 'TEST-OVER-CUT',
    purchasePrice: 1250,
    notes: 'Over-cut test'
  });
  const roll = received.rolls[0];

  await assert.rejects(
    () => cutRoll({ rollId: roll._id, cutLength: 60, notes: 'Invalid cut' }),
    /exceeds remaining length/
  );

  const unchanged = await Roll.findById(roll._id);
  assert.equal(unchanged.remainingLength, 50);
  assert.equal(await Transaction.countDocuments({ roll: roll._id, type: 'CUT' }), 0);
});

test('records a correct cut and leaves the roll AVAILABLE', async () => {
  const product = await createProduct();
  const vendor = await createVendor('Vendor One');
  const received = await receiveStock({
    product,
    vendor: vendor._id,
    numberOfRolls: 1,
    lengthPerRoll: 100,
    purchaseDate: new Date(),
    invoiceNumber: 'TEST-CUT',
    purchasePrice: 2500,
    notes: 'Cut test'
  });

  const roll = received.rolls[0];

  const updated = await cutRoll({ rollId: roll._id, cutLength: 35, notes: 'Job 1001' });

  assert.equal(updated.remainingLength, 65);
  assert.equal(updated.status, 'AVAILABLE');
  assert.equal(await Transaction.countDocuments({ roll: roll._id, type: 'CUT' }), 1);
});

test('emits inventory events and saves one notification only after a successful cut', async () => {
  const product = await createProduct();
  const vendor = await createVendor('Vendor One');
  const received = await receiveStock({
    product,
    vendor: vendor._id,
    numberOfRolls: 1,
    lengthPerRoll: 100,
    purchaseDate: new Date(),
    invoiceNumber: 'TEST-SOCKET-CUT',
    purchasePrice: 2500
  });
  const emitted = [];
  const io = { emit: (name, payload) => emitted.push({ name, payload }) };
  const req = {
    app: { get: (name) => name === 'io' ? io : undefined },
    body: { roll: received.rolls[0]._id, cutLength: 35, notes: 'Realtime test' }
  };

  const response = await invokeController(inventoryController.cutRoll, req);
  assert.equal(response.success, true);
  assert.ok(emitted.some((event) => event.name === 'inventory:cut'));
  assert.ok(emitted.some((event) => event.name === 'inventory:updated'));
  assert.ok(emitted.some((event) => event.name === 'transaction:created'));
  assert.ok(emitted.some((event) => event.name === 'dashboard:updated'));
  assert.ok(emitted.some((event) => event.name === 'notification:new'));
  assert.equal(await Notification.countDocuments({}), 2);
  assert.equal(await Notification.countDocuments({ dedupeKey: { $exists: true } }), 1);
  assert.equal((await Roll.findById(received.rolls[0]._id)).remainingLength, 65);

  emitted.length = 0;
  await assert.rejects(
    () => invokeController(inventoryController.cutRoll, {
      ...req,
      body: { roll: received.rolls[0]._id, cutLength: 70 }
    }),
    /exceeds remaining length/
  );
  assert.equal(emitted.length, 0);
  assert.equal(await Notification.countDocuments({}), 2);
});

test('notification APIs expose unread state and synchronize read changes', async () => {
  const notification = await Notification.create({
    eventId: 'notification-test-1',
    type: 'info',
    title: 'Test notification',
    message: 'A stock update was recorded.'
  });
  const emitted = [];
  const io = { emit: (name, payload) => emitted.push({ name, payload }) };
  const req = {
    app: { get: (name) => name === 'io' ? io : undefined },
    params: { id: String(notification._id) },
    query: { page: '1', limit: '10' }
  };
  const list = await invokeController(notificationController.getNotifications, req);
  const count = await invokeController(notificationController.getUnreadCount, req);

  assert.equal(list.data.length, 1);
  assert.equal(list.data[0].read, false);
  assert.equal(count.data.count, 1);

  const result = await invokeController(notificationController.markNotificationRead, req);
  assert.equal(result.data.read, true);
  assert.ok(emitted.some((event) => event.name === 'notification:updated'));
  assert.equal(await Notification.countDocuments({ isRead: false }), 0);
});

test('creates referenced enquiries, persists a notification, and emits only after saving', async () => {
  const product = await createProduct();
  const emitted = [];
  const io = { emit: (name, payload) => emitted.push({ name, payload }) };
  const submit = () => invokeController(enquiryController.createEnquiry, {
    body: {
      customerName: 'Alex Customer',
      companyName: 'ABC Automotive',
      email: 'alex@abc.example',
      phone: '+91 9876543210',
      product: String(product._id),
      requiredQuantity: 25,
      message: 'Please share a quote.'
    },
    headers: { 'x-client-id': 'public-client' },
    get: (name) => name === 'x-client-id' ? 'public-client' : undefined,
    app: { get: (name) => name === 'io' ? io : undefined }
  });

  const [first, second] = await Promise.all([submit(), submit()]);
  assert.match(first.data.enquiryNumber, /^MB-ENQ-\d{4}-\d{4}$/);
  assert.match(second.data.enquiryNumber, /^MB-ENQ-\d{4}-\d{4}$/);
  assert.notEqual(first.data.enquiryNumber, second.data.enquiryNumber);
  assert.equal(await Enquiry.countDocuments({ product: product._id }), 2);
  assert.equal(await Notification.countDocuments({ dedupeKey: /^enquiry:/ }), 2);
  assert.equal(emitted.filter((event) => event.name === 'enquiry:new').length, 2);
  assert.equal(emitted.filter((event) => event.name === 'notification:new').length, 2);
  assert.ok(emitted.every((event) => !event.payload.email && !event.payload.phone && !event.payload.adminNotes));

  await Product.updateOne({ _id: product._id }, { isActive: false });
  const inactiveProductResponse = await submit();
  assert.equal(inactiveProductResponse.success, false);
  assert.equal(await Enquiry.countDocuments({ product: product._id }), 2);
  assert.equal(emitted.filter((event) => event.name === 'enquiry:new').length, 2);
});

test('rejects invalid public enquiry fields before persistence', async () => {
  const req = {
    body: {
      customerName: '',
      companyName: '',
      email: 'not-an-email',
      phone: '123',
      product: 'invalid-product-id',
      requiredQuantity: -2,
      message: ''
    }
  };
  await Promise.all(createEnquiryValidators.map((validator) => validator.run(req)));
  const errors = validationResult(req).array();

  assert.ok(errors.some((error) => error.path === 'customerName'));
  assert.ok(errors.some((error) => error.path === 'companyName'));
  assert.ok(errors.some((error) => error.path === 'email'));
  assert.ok(errors.some((error) => error.path === 'phone'));
  assert.ok(errors.some((error) => error.path === 'product'));
  assert.ok(errors.some((error) => error.path === 'requiredQuantity'));
  assert.ok(errors.some((error) => error.path === 'message'));
  assert.equal(await Enquiry.countDocuments({}), 0);
});

test('enquiry admin APIs report real counts and broadcast successful status and note updates', async () => {
  const product = await createProduct();
  const enquiry = await Enquiry.create({
    enquiryNumber: 'MB-ENQ-2026-0001',
    customerName: 'Alex Customer',
    companyName: 'ABC Automotive',
    email: 'alex@abc.example',
    phone: '+91 9876543210',
    product: product._id,
    requiredQuantity: 25,
    message: 'Please share a quote.'
  });
  const emitted = [];
  const io = { emit: (name, payload) => emitted.push({ name, payload }) };
  const request = {
    params: { id: String(enquiry._id) },
    query: { search: 'ABC Automotive', status: 'NEW', page: '1', limit: '20' },
    body: { status: 'UNDER_REVIEW', adminNotes: 'Call customer tomorrow.' },
    app: { get: (name) => name === 'io' ? io : undefined }
  };

  const listed = await invokeController(enquiryController.getEnquiries, request);
  const stats = await invokeController(enquiryController.getEnquiryStats, request);
  assert.equal(listed.data.length, 1);
  assert.equal(listed.data[0].companyName, 'ABC Automotive');
  assert.equal(stats.data.total, 1);
  assert.equal(stats.data.new, 1);

  await invokeController(enquiryController.updateEnquiryStatus, request);
  request.body = { adminNotes: 'Call customer tomorrow.' };
  await invokeController(enquiryController.updateEnquiryNotes, request);
  assert.equal((await Enquiry.findById(enquiry._id)).status, 'UNDER_REVIEW');
  assert.equal((await Enquiry.findById(enquiry._id)).adminNotes, 'Call customer tomorrow.');
  assert.ok(emitted.some((event) => event.name === 'enquiry:statusChanged'));
  assert.ok(emitted.some((event) => event.name === 'enquiry:updated'));
});

test('admin can schedule and clear an enquiry follow-up date', async () => {
  const product = await createProduct();
  const enquiry = await Enquiry.create({
    enquiryNumber: 'MB-ENQ-2026-0002',
    customerName: 'Alex Customer',
    companyName: 'ABC Automotive',
    email: 'alex@abc.example',
    phone: '+91 9876543210',
    product: product._id,
    message: 'Please share a quote.'
  });
  const request = {
    params: { id: String(enquiry._id) },
    body: { followUpAt: '2026-12-15' },
    app: { get: () => undefined }
  };

  const scheduled = await invokeController(enquiryController.updateEnquiryFollowUp, request);
  assert.equal(new Date(scheduled.data.followUpAt).toISOString().slice(0, 10), '2026-12-15');

  request.body.followUpAt = null;
  const cleared = await invokeController(enquiryController.updateEnquiryFollowUp, request);
  assert.equal(cleared.data.followUpAt, null);

  const invalidRequest = {
    params: { id: String(enquiry._id) },
    body: { followUpAt: 'not-a-date' }
  };
  await Promise.all(updateEnquiryFollowUpValidators.map((validator) => validator.run(invalidRequest)));
  assert.ok(validationResult(invalidRequest).array().some((error) => error.path === 'followUpAt'));
});

test('enquiry export protects spreadsheet formulas and production admin routes fail closed', async () => {
  const product = await createProduct();
  await Enquiry.create({
    enquiryNumber: 'MB-ENQ-2026-0001',
    customerName: 'Alex Customer',
    companyName: '=2+2',
    email: 'alex@abc.example',
    phone: '+91 9876543210',
    product: product._id,
    message: 'Please share a quote.'
  });

  let exported = '';
  const response = {
    type: () => response,
    attachment: () => response,
    send: (value) => { exported = value; return response; }
  };
  await enquiryController.exportEnquiries({ query: { sort: 'newest' } }, response, (error) => { throw error; });
  assert.ok(exported.includes(`"'=2+2"`));

  const previousEnvironment = process.env.NODE_ENV;
  process.env.NODE_ENV = 'production';
  let statusCode;
  let nextCalled = false;
  const unauthorized = { status: (code) => { statusCode = code; return unauthorized; }, json: () => unauthorized };
  try {
    requireAdmin({}, unauthorized, () => { nextCalled = true; });
    assert.equal(statusCode, 401);
    assert.equal(nextCalled, false);

    let adminPassed = false;
    requireAdmin({ user: { role: 'admin' } }, {}, () => { adminPassed = true; });
    assert.equal(adminPassed, true);
  } finally {
    if (previousEnvironment === undefined) delete process.env.NODE_ENV;
    else process.env.NODE_ENV = previousEnvironment;
  }
});

test('rolls back a cut if its historical transaction cannot be written', async () => {
  const product = await createProduct();
  const vendor = await createVendor('Vendor One');
  const received = await receiveStock({
    product,
    vendor: vendor._id,
    numberOfRolls: 1,
    lengthPerRoll: 100,
    purchaseDate: new Date(),
    invoiceNumber: 'TEST-CUT-ROLLBACK',
    purchasePrice: 2500,
    notes: 'Cut rollback test'
  });
  const roll = received.rolls[0];
  const originalCreate = Transaction.create;
  Transaction.create = async () => {
    throw new Error('Transaction write rejected');
  };

  try {
    await assert.rejects(() => cutRoll({ rollId: roll._id, cutLength: 35 }), /Transaction write rejected/);
  } finally {
    Transaction.create = originalCreate;
  }

  const unchanged = await Roll.findById(roll._id);
  assert.equal(unchanged.remainingLength, 100);
  assert.equal(unchanged.status, 'AVAILABLE');
  assert.equal(await Transaction.countDocuments({ roll: roll._id, type: 'CUT' }), 0);
});

test('cleans up a receipt if its receipt transactions cannot be written', async () => {
  const product = await createProduct();
  const vendor = await createVendor('Vendor One');
  const originalInsertMany = Transaction.insertMany;
  Transaction.insertMany = async () => {
    throw new Error('Receipt transaction write rejected');
  };

  try {
    await assert.rejects(
      () => receiveStock({
        product,
        vendor: vendor._id,
        numberOfRolls: 2,
        lengthPerRoll: 100,
        purchaseDate: new Date(),
        invoiceNumber: 'TEST-RECEIPT-ROLLBACK',
        purchasePrice: 5000,
        notes: 'Receipt rollback test'
      }),
      /Receipt transaction write rejected/
    );
  } finally {
    Transaction.insertMany = originalInsertMany;
  }

  assert.equal(await Purchase.countDocuments({ invoiceNumber: 'TEST-RECEIPT-ROLLBACK' }), 0);
  assert.equal(await Roll.countDocuments({ product: product._id }), 0);
  assert.equal(await Transaction.countDocuments({ product: product._id, type: 'RECEIPT' }), 0);
});

test('records damaged stock and excludes it from available inventory', async () => {
  const product = await createProduct();
  const vendor = await createVendor('Vendor One');
  const received = await receiveStock({
    product,
    vendor: vendor._id,
    numberOfRolls: 1,
    lengthPerRoll: 100,
    purchaseDate: new Date(),
    invoiceNumber: 'TEST-DAMAGE',
    purchasePrice: 2500,
    notes: 'Damage test'
  });
  const roll = received.rolls[0];

  const updated = await damageRoll({ rollId: roll._id, damagedLength: 100, notes: 'Damaged in transit' });
  const availableRollCount = await Roll.countDocuments({
    product: product._id,
    status: 'AVAILABLE',
    remainingLength: { $gt: 0 }
  });
  const availableMetres = await Roll.aggregate([
    { $match: { product: product._id, status: 'AVAILABLE', remainingLength: { $gt: 0 } } },
    { $group: { _id: null, metres: { $sum: '$remainingLength' } } }
  ]);

  assert.equal(updated.status, 'DAMAGED');
  assert.equal(updated.remainingLength, 0);
  assert.equal(availableRollCount, 0);
  assert.equal(availableMetres[0]?.metres || 0, 0);
  assert.equal(await Transaction.countDocuments({ roll: roll._id, type: 'DAMAGE' }), 1);
});

test('low-stock alert and dashboard report a product at 75 metres against a 100 metre minimum', async () => {
  const product = await createProduct({ minStockLevel: 100 });
  const vendor = await createVendor('Vendor One');
  await receiveStock({
    product,
    vendor: vendor._id,
    numberOfRolls: 1,
    lengthPerRoll: 75,
    purchaseDate: new Date(),
    invoiceNumber: 'TEST-LOW-STOCK',
    purchasePrice: 1875,
    notes: 'Low stock test'
  });

  const availableMetres = await Roll.aggregate([
    { $match: { product: product._id, status: 'AVAILABLE', remainingLength: { $gt: 0 } } },
    { $group: { _id: null, metres: { $sum: '$remainingLength' } } }
  ]);
  const current = availableMetres[0]?.metres || 0;

  assert.equal(current, 75);
  assert.equal(current < product.minStockLevel, true);

  const [alerts, summary] = await Promise.all([
    invokeController(dashboardController.getLowStock, { query: { page: '1', limit: '100' } }),
    invokeController(dashboardController.getSummary, { query: {} })
  ]);
  const alert = alerts.data.find((item) => String(item._id) === String(product._id));
  assert.ok(alert);
  assert.equal(alert.availableMetres, 75);
  assert.equal(alert.minStockLevel, 100);
  assert.equal(alert.stockStatus, 'LOW');
  assert.equal(summary.data.lowStockCount, 1);
  assert.equal(summary.data.totalProductCount, 1);
  assert.equal(summary.data.totalVendorCount, 1);
  assert.equal(summary.data.activeProductCount, 1);
});

test('product category list is sourced from active MongoDB products', async () => {
  await createProduct({ category: 'Masking tapes' });
  await createProduct({ category: 'Masking tapes' });
  await createProduct({ category: 'Inactive category', isActive: false });

  const response = await invokeController(productController.getProductCategories, { query: {} });

  assert.deepEqual(response.data, [{ category: 'Masking tapes', productCount: 2 }]);
});

test('product list sorting uses an allowed server-side sort field', async () => {
  await createProduct({ name: 'Alpha Automotive Tape' });
  await createProduct({ name: 'Zulu Automotive Tape' });

  const response = await invokeController(productController.getProducts, {
    query: { page: '1', limit: '10', sortBy: 'name', sortOrder: 'desc' }
  });

  assert.equal(response.data[0].name, 'Zulu Automotive Tape');
  assert.equal(response.data[1].name, 'Alpha Automotive Tape');
});

test('records purchases from two vendors and retains vendor references', async () => {
  const product = await createProduct();
  const vendorOne = await createVendor('Vendor One');
  const vendorTwo = await createVendor('Vendor Two');

  await receiveStock({
    product,
    vendor: vendorOne._id,
    numberOfRolls: 2,
    lengthPerRoll: 100,
    purchaseDate: new Date(),
    invoiceNumber: 'TEST-MULTI-1',
    purchasePrice: 5000,
    notes: 'Vendor one purchase'
  });
  await receiveStock({
    product,
    vendor: vendorTwo._id,
    numberOfRolls: 3,
    lengthPerRoll: 100,
    purchaseDate: new Date(),
    invoiceNumber: 'TEST-MULTI-2',
    purchasePrice: 7500,
    notes: 'Vendor two purchase'
  });

  assert.equal(await Purchase.countDocuments({ product: product._id }), 2);
  assert.equal(await Roll.countDocuments({ product: product._id, vendor: vendorOne._id }), 2);
  assert.equal(await Roll.countDocuments({ product: product._id, vendor: vendorTwo._id }), 3);
  assert.equal(await Purchase.countDocuments({ vendor: vendorOne._id }), 1);
  assert.equal(await Purchase.countDocuments({ vendor: vendorTwo._id }), 1);

  const vendorHistory = await invokeController(vendorController.getVendorPurchases, {
    params: { id: String(vendorTwo._id) },
    query: { page: '1', limit: '10' }
  });
  assert.equal(vendorHistory.pagination.total, 1);
  assert.equal(vendorHistory.data[0].rollCount, 3);
  assert.equal(vendorHistory.data[0].totalMetres, 300);

  const vendorSummary = await invokeController(dashboardController.getVendorSummary, { query: {} });
  assert.equal(vendorSummary.data.length, 2);
  assert.equal(String(vendorSummary.data[0].vendorId), String(vendorTwo._id));
  assert.equal(vendorSummary.data[0].purchaseCount, 1);
  assert.equal(vendorSummary.data[0].rollCount, 3);
  assert.equal(vendorSummary.data[0].totalMetres, 300);
  assert.equal(vendorSummary.data[0].purchaseValue, 7500);
});

test('inventory list returns live stock totals and the most recently received supplier', async () => {
  const product = await createProduct();
  const vendorOne = await createVendor('Vendor One');
  const vendorTwo = await createVendor('Vendor Two');
  await receiveStock({
    product,
    vendor: vendorOne._id,
    numberOfRolls: 1,
    lengthPerRoll: 100,
    purchaseDate: new Date('2026-01-01T00:00:00Z'),
    invoiceNumber: 'INVENTORY-VENDOR-ONE',
    purchasePrice: 2500
  });
  await receiveStock({
    product,
    vendor: vendorTwo._id,
    numberOfRolls: 2,
    lengthPerRoll: 75,
    purchaseDate: new Date('2026-02-01T00:00:00Z'),
    invoiceNumber: 'INVENTORY-VENDOR-TWO',
    purchasePrice: 3750
  });

  const response = await invokeController(inventoryController.getInventory, {
    query: { page: '1', limit: '10' }
  });
  const inventoryProduct = response.data.find((item) => String(item._id) === String(product._id));

  assert.ok(inventoryProduct);
  assert.equal(inventoryProduct.availableRollCount, 3);
  assert.equal(inventoryProduct.availableMetres, 250);
  assert.equal(inventoryProduct.latestVendorName, vendorTwo.name);
  assert.equal(new Date(inventoryProduct.updatedAt).getTime(), product.updatedAt.getTime());
});

test('reserves non-overlapping roll IDs for simultaneous receipts', async () => {
  const product = await createProduct();
  const vendor = await createVendor('Vendor One');
  const receipt = (invoiceNumber) => receiveStock({
    product,
    vendor: vendor._id,
    numberOfRolls: 2,
    lengthPerRoll: 100,
    purchaseDate: new Date(),
    invoiceNumber,
    purchasePrice: 5000,
    notes: 'Concurrent receipt test'
  });

  await Promise.all([receipt('TEST-RECEIPT-A'), receipt('TEST-RECEIPT-B')]);
  const rolls = await Roll.find({ product: product._id }).select('rollId').lean();
  const rollIds = rolls.map((roll) => roll.rollId);

  assert.equal(rollIds.length, 4);
  assert.equal(new Set(rollIds).size, 4);
});

test('allows only valid simultaneous cuts and keeps stock non-negative', async () => {
  const product = await createProduct();
  const vendor = await createVendor('Vendor One');
  const received = await receiveStock({
    product,
    vendor: vendor._id,
    numberOfRolls: 1,
    lengthPerRoll: 100,
    purchaseDate: new Date(),
    invoiceNumber: 'TEST-CONCURRENT',
    purchasePrice: 2500,
    notes: 'Concurrent cut test'
  });
  const roll = received.rolls[0];

  const results = await Promise.allSettled([
    cutRoll({ rollId: roll._id, cutLength: 60, notes: 'Concurrent cut one' }),
    cutRoll({ rollId: roll._id, cutLength: 60, notes: 'Concurrent cut two' })
  ]);

  const successful = results.filter((result) => result.status === 'fulfilled');
  const failed = results.filter((result) => result.status === 'rejected');
  const finalRoll = await Roll.findById(roll._id);
  const cutTransactions = await Transaction.countDocuments({ roll: roll._id, type: 'CUT' });

  assert.equal(successful.length, 1);
  assert.equal(failed.length, 1);
  assert.equal(finalRoll.remainingLength, 40);
  assert.equal(finalRoll.remainingLength >= 0, true);
  assert.equal(cutTransactions, 1);
});
