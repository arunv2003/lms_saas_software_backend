/// <reference path="./types/express.d.ts" />
import http from 'http';
import app, { createApp } from './app.js';
import { connectDB } from './config/db.js';
import { ENV } from './config/env.js';
import { seedSuperAdmin } from './config/seedSuperAdmin.js';
import { socketService } from './modules/communication/socket.service.js';
import { reminderScheduler } from './modules/communication/reminder.scheduler.js';

const startServer = async () => {
  await connectDB();
  await seedSuperAdmin();


  const app = createApp();
  const server = http.createServer(app);

  // Initialize Real-time Socket.IO Engine
  socketService.init(server);

  // Start Scheduled Reminder Worker (live classes, assignments, exams)
  reminderScheduler.start();

  server.listen(ENV.PORT, () => {
    console.log(`[Server] LMS SaaS Backend running on http://localhost:${ENV.PORT}`);
    console.log(`[Server] Socket.IO real-time engine active.`);
    console.log(`[Server] Environment: ${ENV.NODE_ENV}`);
    console.log(`[Server] Health check: http://localhost:${ENV.PORT}/api/health`);
  });

  // Graceful shutdown
  const shutdown = () => {
    console.log('\n[Server] Shutting down gracefully...');
    reminderScheduler.stop();
    server.close(() => {
      console.log('[Server] HTTP and Socket server closed.');
      process.exit(0);
    });
  };

  process.on('SIGINT', shutdown);
  process.on('SIGTERM', shutdown);
};

if (!process.env.VERCEL) {
  startServer().catch((err) => {
    console.error('[Server] Fatal startup error:', err);
    process.exit(1);
  });
}

export default app;
