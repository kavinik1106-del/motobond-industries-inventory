const mongoose = require('mongoose');

const connectDB = async () => {
  const mongoUri = process.env.MONGODB_URI;

  if (!mongoUri) {
    throw new Error('MONGODB_URI is required');
  }

  await mongoose.connect(mongoUri, {
  dbName: 'motobond_inventory_dev'
});
  const connection = mongoose.connection;
  console.log(
    `MongoDB connected: database=${connection.name} host=${connection.host} port=${connection.port} readyState=${connection.readyState}`
  );

  connection.on('error', (error) => {
    console.error('MongoDB connection error:', error);
  });

  connection.on('disconnected', () => {
    console.warn('MongoDB disconnected');
  });
};

module.exports = connectDB;
