require('dotenv').config();
const app = require('./app');
const connectDB = require('../config/db');
const http = require('http');
const { Server } = require('socket.io');

const port = process.env.PORT || 5000;
const httpServer = http.createServer(app);
const io = new Server(httpServer, {
  cors: {
    origin: process.env.CLIENT_URL || 'http://localhost:5173',
    credentials: true
  }
});

app.set('io', io);

io.on('connection', (socket) => {
  socket.emit('connection:ready', { connectedAt: new Date().toISOString() });
});

const startServer = async () => {
  try {
    await connectDB();
    httpServer.listen(port, () => {
      console.log(`Motobond Industries API running on port ${port}`);
    });
  } catch (error) {
    console.error('Failed to start server:', error.message);
    io.close();
    process.exit(1);
  }
};

startServer();
