require('dotenv').config();
const connectDB = require('../config/db');
const Product = require('../models/Product');
const Vendor = require('../models/Vendor');
const Purchase = require('../models/Purchase');
const Roll = require('../models/Roll');
const Transaction = require('../models/Transaction');
const Enquiry = require('../models/Enquiry');
const Counter = require('../models/Counter');
const Notification = require('../models/Notification');

const categories = [
  'Double-sided foam tapes',
  'VHB acrylic tapes',
  'Masking tapes',
  'PET tapes',
  'Vinyl tapes',
  'Reflective tapes',
  'Automotive protection tapes',
  'Cloth tapes',
  'Transfer tapes',
  'Other industrial adhesive tapes'
];

const brands = ['3M', 'Tesa', 'Nitto', 'Saint-Gobain', 'Shurtape', 'Intertape', 'Scapa', 'Avery Dennison'];

const widths = [6, 9, 12, 19, 24, 38, 50, 75];
const lengths = [25, 50, 100, 150, 200];

const vendorNames = [
  'Adhesive Solutions India',
  'Automotive Materials Supply',
  'Industrial Tapes Trading',
  'Precision Bonding Systems',
  'Surface Protection Partners',
  'National Adhesives Distributors',
  'Polymer Industrial Supply',
  'Bharat Tape Corporation',
  'Motobond Industrial Materials',
  'APAC Tape Distribution'
];

const assertSafeSeedTarget = () => {
  if (process.env.NODE_ENV !== 'development') {
    throw new Error('Seeding is allowed only when NODE_ENV=development');
  }

  if (!process.env.MONGODB_URI) {
    throw new Error('MONGODB_URI is required');
  }

  let databaseName;
  try {
    databaseName = new URL(process.env.MONGODB_URI).pathname.replace(/^\/+/, '').split('/')[0];
  } catch (error) {
    throw new Error('MONGODB_URI must be a valid MongoDB connection URI');
  }

  if (!databaseName.endsWith('_dev')) {
    throw new Error('Seed target database name must end with _dev; refusing to clear any other database');
  }
};

const seed = async () => {
  assertSafeSeedTarget();
  await connectDB();
  const seedRunAt = new Date();

  await Promise.all([
    Transaction.deleteMany({}),
    Counter.deleteMany({}),
    Roll.deleteMany({}),
    Purchase.deleteMany({}),
    Enquiry.deleteMany({}),
    Notification.deleteMany({}),
    Product.deleteMany({}),
    Vendor.deleteMany({})
  ]);

  const vendors = await Vendor.insertMany(
    vendorNames.map((name, index) => ({
      name,
      contactPerson: `Sales Representative ${index + 1}`,
      email: `sales${index + 1}@${name.toLowerCase().replace(/[^a-z]+/g, '')}.example`,
      phone: `+91 98${String(index).padStart(8, '0')}`,
      address: `Industrial Area ${index + 1}, Pune, Maharashtra, India`,
      isActive: true
    }))
  );

  const products = [];
  for (let index = 1; index <= 200; index += 1) {
    const category = categories[(index - 1) % categories.length];
    const brand = brands[(index - 1) % brands.length];
    const width = widths[(index - 1) % widths.length];
    const standardLength = lengths[(index - 1) % lengths.length];
    const purchasePrice = Number((12 + (index % 38) + width * 0.08).toFixed(2));
    const sellingPrice = Number((purchasePrice * 1.35).toFixed(2));

    products.push({
      name: `${brand} ${category.replace(/(^|\s)\S/g, (value) => value.toUpperCase())} ${width}mm`,
      sku: `MB-${String(index).padStart(4, '0')}`,
      category,
      width,
      thickness: 40 + ((index * 17) % 260),
      brand,
      standardRollLength: standardLength,
      purchasePrice,
      sellingPrice,
      minStockLevel: index % 17 === 0 ? 200 : 100,
      isActive: true
    });
  }

  const createdProducts = await Product.insertMany(products);
  const allRolls = [];
  const purchases = [];
  const transactions = [];

  for (let productIndex = 0; productIndex < createdProducts.length; productIndex += 1) {
    const product = createdProducts[productIndex];
    const rollCount = 2 + (productIndex % 4);

    for (let rollIndex = 0; rollIndex < rollCount; rollIndex += 1) {
      const vendor = vendors[(productIndex + rollIndex) % vendors.length];
      const lengthVariation = lengths[(productIndex + rollIndex) % lengths.length];
      const originalLength = productIndex % 5 === 0 ? lengthVariation : product.standardRollLength;
      const purchaseDate = new Date(seedRunAt);
      purchaseDate.setDate(purchaseDate.getDate() - ((productIndex * 3 + rollIndex * 11) % 180));

      const purchase = await Purchase.create({
        product: product._id,
        vendor: vendor._id,
        quantity: 1,
        lengthPerRoll: originalLength,
        purchaseDate,
        invoiceNumber: `INV-${String(productIndex + 1).padStart(4, '0')}-${rollIndex + 1}`,
        purchasePrice: Number((originalLength * product.purchasePrice).toFixed(2)),
        purchasePricePerMetre: product.purchasePrice,
        notes: 'Repeatable development seed purchase'
      });
      purchases.push(purchase);

      let remainingLength = originalLength;
      let status = 'AVAILABLE';
      if (productIndex % 23 === 0) {
        remainingLength = 10;
      } else if (rollIndex === rollCount - 1 && productIndex % 13 === 0) {
        remainingLength = 0;
        status = 'EMPTY';
      } else if (rollIndex === rollCount - 1 && productIndex % 11 === 0) {
        remainingLength = Number((originalLength * 0.35).toFixed(2));
      } else if (productIndex % 7 === 0) {
        remainingLength = Number((originalLength * 0.55).toFixed(2));
      } else if (rollIndex === rollCount - 1 && productIndex % 5 === 0) {
        remainingLength = Number((originalLength * 0.8).toFixed(2));
        status = 'DAMAGED';
      }

      allRolls.push({
        rollId: `MB-${product.sku}-${String(rollIndex + 1).padStart(3, '0')}`,
        product: product._id,
        vendor: vendor._id,
        purchase: purchase._id,
        originalLength,
        remainingLength,
        status,
        purchaseDate,
        purchasePricePerMetre: product.purchasePrice
      });
    }
  }

  const createdRolls = await Roll.insertMany(allRolls);

  for (const roll of createdRolls) {
    const product = createdProducts.find((item) => item._id.equals(roll.product));

    transactions.push({
      type: 'RECEIPT',
      product: roll.product,
      roll: roll._id,
      vendor: roll.vendor,
      lengthChanged: roll.originalLength,
      remainingAfter: roll.originalLength,
      notes: 'Opening stock receipt',
      invoiceNumber: `INV-${String(createdRolls.indexOf(roll) + 1).padStart(6, '0')}`,
      purchaseDate: roll.purchaseDate,
      createdAt: roll.purchaseDate
    });

    if (roll.remainingLength < roll.originalLength && roll.status !== 'DAMAGED') {
      const cutLength = Number((roll.originalLength - roll.remainingLength).toFixed(2));
      transactions.push({
        type: 'CUT',
        product: roll.product,
        roll: roll._id,
        vendor: roll.vendor,
        lengthChanged: -cutLength,
        remainingAfter: roll.remainingLength,
        notes: 'Seed cutting transaction',
        createdAt: new Date(Math.min(roll.purchaseDate.getTime() + 86400000, seedRunAt.getTime()))
      });
    } else if (roll.status === 'DAMAGED') {
      const damagedLength = Number((roll.originalLength - roll.remainingLength).toFixed(2));
      transactions.push({
        type: 'DAMAGE',
        product: roll.product,
        roll: roll._id,
        vendor: roll.vendor,
        lengthChanged: -damagedLength,
        remainingAfter: roll.remainingLength,
        notes: 'Seed damage transaction',
        createdAt: new Date(Math.min(roll.purchaseDate.getTime() + 86400000, seedRunAt.getTime()))
      });
    }

    if (product && product._id && createdRolls.indexOf(roll) % 37 === 0) {
      transactions.push({
        type: 'ADJUSTMENT',
        product: roll.product,
        roll: roll._id,
        vendor: roll.vendor,
        lengthChanged: 0,
        remainingAfter: roll.remainingLength,
        notes: 'Seed stock count verification',
        createdAt: new Date(Math.min(roll.purchaseDate.getTime() + 172800000, seedRunAt.getTime()))
      });
    }
  }

  await Transaction.insertMany(transactions);

  await Enquiry.insertMany([
    {
      customerName: 'Rajesh Kumar',
      companyName: 'TierOne Automotive Components',
      email: 'rajesh.kumar@automotive.example',
      phone: '+91 98765 43210',
      product: createdProducts[0]._id,
      requiredQuantity: 50,
      message: 'Please share specifications for automotive bonding tape rolls.'
    }
  ]);

  console.log(`Seed complete: ${createdProducts.length} products, ${vendors.length} vendors, ${createdRolls.length} rolls, ${transactions.length} transactions.`);
  process.exit(0);
};

seed().catch((error) => {
  console.error('Seed failed:', error);
  process.exit(1);
});
