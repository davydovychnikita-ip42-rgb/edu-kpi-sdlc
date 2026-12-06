require('dotenv').config();
const http = require('http');
const app = require('./app');
const db = require('./config/db');
const initDatabase = require('./database/initDb');
const { initSocketServer } = require('./modules/chat/chat.socket');

const PORT = process.env.PORT || 5000;

initDatabase().then(() => {
  const server = http.createServer(app);
  const socketServer = initSocketServer(server);

  server.listen(PORT, () => {
    console.log(`HTTP & WebSocket server is running on port ${PORT}`);
  });

  let isShuttingDown = false;
  async function gracefulShutdown(signal) {
    if (isShuttingDown) return;
    isShuttingDown = true;

    console.log(`Received ${signal}. Shutting down server gracefully...`);
    await socketServer.close();
    server.close(async () => {
      await db.pool.end();
      process.exit(0);
    });
  }

  process.on('SIGINT', () => gracefulShutdown('SIGINT'));
  process.on('SIGTERM', () => gracefulShutdown('SIGTERM'));
});