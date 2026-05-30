import app from './app.js';
import { initDB } from './db.js';
import { initWebSocket } from './wsHandler.js';

const PORT = process.env.PORT || 3001;

async function startServer() {
  try {
    await initDB();
    console.log('[DB] SQLite initialized');

    const server = app.listen(PORT, () => {
      console.log(`[Server] ready on port ${PORT}`);
      console.log(`[WS] WebSocket available at ws://localhost:${PORT}/ws`);
    });

    initWebSocket(server);

    const handleShutdown = (signal: string) => {
      console.log(`${signal} signal received`);
      server.close(() => {
        console.log('Server closed');
        process.exit(0);
      });
    };

    process.on('SIGTERM', () => handleShutdown('SIGTERM'));
    process.on('SIGINT', () => handleShutdown('SIGINT'));
  } catch (err) {
    console.error('Failed to start server:', err);
    process.exit(1);
  }
}

startServer();

export default app;
