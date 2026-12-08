/// <reference path="./types/express.d.ts" />
import express, { Application } from 'express';
import cors from 'cors';
import helmet from 'helmet';
import cookieParser from 'cookie-parser';
import morgan from 'morgan';
import { ENV } from './config/env.js';
import { generalApiLimiter } from './middleware/rateLimiter.js';
import { errorHandler } from './middleware/errorHandler.js';
import { uploadDir } from './middleware/upload.js';
import { connectDB } from './config/db.js';
import path from 'path';
import { authRoutes } from './modules/auth/auth.routes.js';
import { superAdminRoutes } from './modules/superAdmin/superAdmin.routes.js';
import { instituteRoutes } from './modules/institute/institute.routes.js';
import { teacherRoutes } from './modules/teacher/teacher.routes.js';
import { studentRoutes } from './modules/student/student.routes.js';
import { examRoutes } from './modules/exam/exam.routes.js';
import { assignmentRoutes } from './modules/assignment/assignment.routes.js';
import { certificateRoutes } from './modules/certificate/certificate.routes.js';
import { paymentRoutes } from './modules/payment/payment.routes.js';
import { communicationRoutes } from './modules/communication/communication.routes.js';
import { reportsRoutes } from './modules/reports/reports.routes.js';
import { courseRoutes } from './modules/course/course.routes.js';
import { batchRoutes } from './modules/batch/batch.routes.js';
import { attendanceRoutes } from './modules/attendance/attendance.routes.js';
import { enrollmentRoutes } from './modules/enrollment/enrollment.routes.js';
import { feeRoutes } from './modules/fee/fee.routes.js';
import { liveClassRoutes } from './modules/liveClass/liveClass.routes.js';
import { roleRoutes } from './modules/role/role.routes.js';
import { uploadRoutes } from './modules/upload/upload.routes.js';



export const createApp = (): Application => {
  const app = express();

  // Security Headers (Allow cross-origin resource loading for static uploads)
  app.use(
    helmet({
      crossOriginResourcePolicy: { policy: 'cross-origin' },
    })
  );

  // CORS Configuration
  app.use(
    cors({
      origin: [ENV.CLIENT_URL, 'http://localhost:3000', 'http://localhost:5173'],
      credentials: true,
      methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
      allowedHeaders: ['Content-Type', 'Authorization', 'X-Requested-With', 'X-Tenant-ID'],
    })
  );

  // Body and Cookie Parsers
  app.use(express.json({ limit: '10mb' }));
  app.use(express.urlencoded({ extended: true, limit: '10mb' }));
  app.use(cookieParser());

  // HTTP Request Logging
  if (ENV.NODE_ENV !== 'test') {
    app.use(morgan(ENV.NODE_ENV === 'production' ? 'combined' : 'dev'));
  }

  // General API Rate Limiting
  app.use('/api', generalApiLimiter);

  // Health Check Endpoint
  app.get('/api/health', (_req, res) => {
    res.status(200).json({
      status: 'UP',
      timestamp: new Date().toISOString(),
      service: 'LMS Multi-Tenant SaaS Backend',
    });
  });

  // Static Files (Uploaded lecture notes, PDFs, videos)
  app.use('/uploads', express.static(uploadDir));

  // Ensure DB is connected before handling API v1 requests (essential for serverless)
  app.use('/api/v1', async (_req, _res, next) => {
    try {
      await connectDB();
      next();
    } catch (error) {
      next(error);
    }
  });

  // API Routes
  app.use('/api/v1/auth', authRoutes);
  app.use('/api/v1/super-admin', superAdminRoutes);
  app.use('/api/v1/institute', instituteRoutes);
  app.use('/api/v1/teacher', teacherRoutes);
  app.use('/api/v1/student', studentRoutes);
  app.use('/api/v1/exams', examRoutes);
  app.use('/api/v1/assignments', assignmentRoutes);
  app.use('/api/v1/certificates', certificateRoutes);
  app.use('/api/v1/payments', paymentRoutes);
  app.use('/api/v1/communication', communicationRoutes);
  app.use('/api/v1/reports', reportsRoutes);
  app.use('/api/v1/courses', courseRoutes);
  app.use('/api/v1/batches', batchRoutes);
  app.use('/api/v1/attendance', attendanceRoutes);
  app.use('/api/v1/enrollments', enrollmentRoutes);
  app.use('/api/v1/fees', feeRoutes);
  app.use('/api/v1/live-classes', liveClassRoutes);
  app.use('/api/v1/roles', roleRoutes);
  app.use('/api/v1/upload', uploadRoutes);


  // 404 Handler for undefined routes
  app.use((req, res) => {
    res.status(404).json({
      success: false,
      message: `Endpoint ${req.originalUrl} not found on this server.`,
    });
  });

  // Centralized Error Handler
  app.use(errorHandler);

  return app;
};

const app = createApp();
export default app;
