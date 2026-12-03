const express = require('express');
const helmet = require('helmet');
const compression = require('compression');
const cors = require('cors');
const morgan = require('morgan');

const productRoutes = require('../routes/productRoutes');
const vendorRoutes = require('../routes/vendorRoutes');
const inventoryRoutes = require('../routes/inventoryRoutes');
const transactionRoutes = require('../routes/transactionRoutes');
const dashboardRoutes = require('../routes/dashboardRoutes');
const enquiryRoutes = require('../routes/enquiryRoutes');
const notificationRoutes = require('../routes/notificationRoutes');
const { notFound, errorHandler } = require('../middleware/errorMiddleware');

const app = express();

const allowedOrigins = [
  'http://localhost:5173',
  'https://motobond-industries-inventory-chi.vercel.app'
];

app.use(helmet());
app.use(compression());

app.use(cors({
  origin: allowedOrigins,
  credentials: true,
  methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS', 'HEAD'],
  allowedHeaders: ['Content-Type', 'Authorization', 'x-client-id', 'x-request-id']
}));

app.use(express.json({ limit: '1mb' }));
app.use(express.urlencoded({ extended: true }));

if (process.env.NODE_ENV !== 'test') {
  app.use(morgan(process.env.NODE_ENV === 'production' ? 'combined' : 'dev'));
}

app.get('/api/health', (req, res) => {
  res.json({ success: true, data: { status: 'ok' } });
});

app.use('/api/products', productRoutes);
app.use('/api/vendors', vendorRoutes);
app.use('/api/inventory', inventoryRoutes);
app.use('/api/transactions', transactionRoutes);
app.use('/api/dashboard', dashboardRoutes);
app.use('/api/enquiries', enquiryRoutes);
app.use('/api/notifications', notificationRoutes);

app.use(notFound);
app.use(errorHandler);

module.exports = app;