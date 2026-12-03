const path = require('path');
require('dotenv').config({ path: path.resolve(__dirname, '../.env') });

const app = require('./app');
const connectDB = require('../config/db');
const mongoose = require('mongoose');
const http = require('http');
const { Server } = require('socket.io');

const port = process.env.PORT || 5000;

const allowedOrigins = [
  'http://localhost:5173',
  'https://motobond-industries-inventory-chi.vercel.app'
];

const httpServer = http.createServer(app);

const io = new Server(httpServer, {
  cors: {
    origin: allowedOrigins,
    credentials: true,
    methods: ['GET', 'POST']
  }
});

app.set('io', io);

io.on('connection', (socket) => {
  socket.emit('connection:ready', {
    connectedAt: new Date().toISOString()
  });
});

const startServer = async () => {
  try {
    await connectDB();
  } catch (error) {
    console.error('Failed to start server:', error.message);
    io.close();
    process.exit(1);
  }

  const handleListenError = (error) => {
    if (error.code === 'EADDRINUSE') {
      console.error(
        `Port ${port} is already in use. Stop the existing Motobond backend instance before starting another.`
      );
    } else {
      console.error('Failed to start server:', error.message);
    }

    mongoose.disconnect()
      .catch((disconnectError) => {
        console.error(
          'Failed to disconnect MongoDB after server startup error:',
          disconnectError.message
        );
      })
      .finally(() => {
        process.exitCode = 1;
      });
  };

  httpServer.once('error', handleListenError);

  httpServer.listen(port, () => {
    httpServer.off('error', handleListenError);
    console.log(`Motobond Industries API running on port ${port}`);
  });
};

startServer();