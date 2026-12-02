const Roll = require('../models/Roll');
const Purchase = require('../models/Purchase');
const Transaction = require('../models/Transaction');
const Counter = require('../models/Counter');

const createError = (message, statusCode = 400) => {
  const error = new Error(message);
  error.statusCode = statusCode;
  return error;
};

const reserveRollNumbers = async (sku, quantity) => {
  const prefix = `MB-${sku}-`;
  const latest = await Roll.findOne({ rollId: { $regex: `^${prefix}` } })
    .sort({ rollId: -1 })
    .lean();
  const match = latest?.rollId.match(/(\d+)$/);
  const latestNumber = match ? Number.parseInt(match[1], 10) : 0;
  const counterId = `roll:${sku}`;

  try {
    await Counter.updateOne(
      { _id: counterId },
      { $setOnInsert: { value: latestNumber } },
      { upsert: true }
    );
  } catch (error) {
    if (error.code !== 11000) throw error;
  }

  const counter = await Counter.findOneAndUpdate(
    { _id: counterId },
    { $inc: { value: quantity } },
    { new: true }
  );
  if (!counter) throw new Error(`Unable to reserve roll IDs for product SKU ${sku}`);
  return counter.value - quantity + 1;
};

const restoreRollAfterTransactionFailure = async (roll, previousLength, previousStatus, transactionError) => {
  const result = await Roll.updateOne(
    {
      _id: roll._id,
      __v: roll.__v,
      remainingLength: roll.remainingLength,
      status: roll.status
    },
    {
      $set: { remainingLength: previousLength, status: previousStatus },
      $inc: { __v: 1 }
    }
  );

  if (result.matchedCount !== 1) {
    const error = createError(
      'Transaction logging failed and the roll changed again before rollback. Manual inventory reconciliation is required.',
      500
    );
    error.cause = transactionError;
    throw error;
  }

  throw transactionError;
};

const receiveStock = async ({ product, vendor, numberOfRolls, lengthPerRoll, purchaseDate, invoiceNumber, purchasePrice, notes }) => {
  const totalMetres = numberOfRolls * lengthPerRoll;
  const purchasePricePerMetre = totalMetres > 0
    ? Number((purchasePrice / totalMetres).toFixed(6))
    : 0;
  const startingNumber = await reserveRollNumbers(product.sku, numberOfRolls);
  const purchase = await Purchase.create({
    product,
    vendor,
    quantity: numberOfRolls,
    lengthPerRoll,
    purchaseDate,
    invoiceNumber,
    purchasePrice,
    purchasePricePerMetre,
    notes: notes || ''
  });

  const rollDocuments = [];
  for (let index = 0; index < numberOfRolls; index += 1) {
    rollDocuments.push({
      rollId: `MB-${product.sku}-${String(startingNumber + index).padStart(4, '0')}`,
      product: product._id,
      vendor,
      purchase: purchase._id,
      originalLength: lengthPerRoll,
      remainingLength: lengthPerRoll,
      status: 'AVAILABLE',
      purchaseDate,
      purchasePricePerMetre
    });
  }

  try {
    const rolls = await Roll.insertMany(rollDocuments, { ordered: true });
    await Transaction.insertMany(
      rolls.map((roll) => ({
        type: 'RECEIPT',
        product: product._id,
        roll: roll._id,
        vendor,
        lengthChanged: lengthPerRoll,
        remainingAfter: lengthPerRoll,
        notes: notes || '',
        invoiceNumber,
        purchaseDate
      }))
    );
    return { purchase, rolls };
  } catch (error) {
    try {
      const partialRolls = await Roll.find({ purchase: purchase._id }).select('_id').lean();
      const rollIds = partialRolls.map((roll) => roll._id);
      if (rollIds.length) {
        await Transaction.deleteMany({ roll: { $in: rollIds }, type: 'RECEIPT' });
        await Roll.deleteMany({ _id: { $in: rollIds } });
      }
      await Purchase.deleteOne({ _id: purchase._id });
    } catch (rollbackError) {
      const rollbackFailure = createError(
        'Stock receipt failed and automatic cleanup was incomplete. Manual inventory reconciliation is required.',
        500
      );
      rollbackFailure.cause = new AggregateError([error, rollbackError], 'Receipt operation and cleanup failed');
      throw rollbackFailure;
    }
    throw error;
  }
};

const cutRoll = async ({ rollId, cutLength, notes = '' }) => {
  const newLength = Number(cutLength);
  if (!Number.isFinite(newLength) || newLength <= 0) {
    throw createError('Cut length must be greater than zero');
  }

  const previous = await Roll.findById(rollId).select('remainingLength status');
  const roll = await Roll.findOneAndUpdate(
    {
      _id: rollId,
      status: 'AVAILABLE',
      remainingLength: { $gte: newLength }
    },
    [
      {
        $set: {
          remainingLength: { $subtract: ['$remainingLength', newLength] },
          status: { $cond: [{ $lte: [{ $subtract: ['$remainingLength', newLength] }, 0] }, 'EMPTY', 'AVAILABLE'] },
          __v: { $add: [{ $ifNull: ['$__v', 0] }, 1] }
        }
      }
    ],
    { new: true, runValidators: true }
  );

  if (!roll) {
    const existing = await Roll.findById(rollId);
    if (!existing) throw createError('Roll not found', 404);
    if (existing.status !== 'AVAILABLE') throw createError('Roll is not available for cutting');
    throw createError(`Requested cut exceeds remaining length of ${existing.remainingLength} metres`);
  }

  try {
    await Transaction.create({
      type: 'CUT',
      product: roll.product,
      roll: roll._id,
      vendor: roll.vendor,
      lengthChanged: -newLength,
      remainingAfter: roll.remainingLength,
      notes
    });
  } catch (error) {
    await restoreRollAfterTransactionFailure(roll, previous.remainingLength, previous.status, error);
  }

  return roll;
};

const damageRoll = async ({ rollId, damagedLength, notes = '' }) => {
  const damageAmount = Number(damagedLength);
  if (!Number.isFinite(damageAmount) || damageAmount <= 0) {
    throw createError('Damaged length must be greater than zero');
  }

  const previous = await Roll.findById(rollId).select('remainingLength status');
  const roll = await Roll.findOneAndUpdate(
    {
      _id: rollId,
      status: { $in: ['AVAILABLE', 'DAMAGED'] },
      remainingLength: { $gte: damageAmount }
    },
    [
      {
        $set: {
          remainingLength: { $subtract: ['$remainingLength', damageAmount] },
          status: { $cond: [{ $lte: [{ $subtract: ['$remainingLength', damageAmount] }, 0] }, 'DAMAGED', 'AVAILABLE'] },
          __v: { $add: [{ $ifNull: ['$__v', 0] }, 1] }
        }
      }
    ],
    { new: true, runValidators: true }
  );

  if (!roll) {
    const existing = await Roll.findById(rollId);
    if (!existing) throw createError('Roll not found', 404);
    throw createError(`Damaged length exceeds remaining usable length of ${existing.remainingLength} metres`);
  }

  try {
    await Transaction.create({
      type: 'DAMAGE',
      product: roll.product,
      roll: roll._id,
      vendor: roll.vendor,
      lengthChanged: -damageAmount,
      remainingAfter: roll.remainingLength,
      notes
    });
  } catch (error) {
    await restoreRollAfterTransactionFailure(roll, previous.remainingLength, previous.status, error);
  }

  return roll;
};

const adjustRoll = async ({ rollId, newRemainingLength, reason }) => {
  const correctedLength = Number(newRemainingLength);
  if (!Number.isFinite(correctedLength) || correctedLength < 0) {
    throw createError('New remaining length must be zero or greater');
  }

  const existing = await Roll.findById(rollId);
  if (!existing) throw createError('Roll not found', 404);
  if (correctedLength > existing.originalLength) {
    throw createError('Adjusted length cannot exceed the original roll length');
  }

  const status = correctedLength === 0 ? 'EMPTY' : 'AVAILABLE';
  const difference = correctedLength - existing.remainingLength;
  const updated = await Roll.findOneAndUpdate(
    { _id: existing._id, __v: existing.__v },
    { $set: { remainingLength: correctedLength, status }, $inc: { __v: 1 } },
    { new: true, runValidators: true }
  );
  if (!updated) throw createError('Roll changed during adjustment. Reload and retry.', 409);

  try {
    await Transaction.create({
      type: 'ADJUSTMENT',
      product: updated.product,
      roll: updated._id,
      vendor: updated.vendor,
      lengthChanged: difference,
      remainingAfter: correctedLength,
      notes: reason
    });
  } catch (error) {
    await restoreRollAfterTransactionFailure(updated, existing.remainingLength, existing.status, error);
  }

  return updated;
};

module.exports = { receiveStock, cutRoll, damageRoll, adjustRoll };
