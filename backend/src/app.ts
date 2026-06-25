import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import morgan from 'morgan';
import path from 'path';
import { fileURLToPath } from 'url';

import { config } from './config/index.js';
import { errorHandler } from './middlewares/errorHandler.js';
import { sendSuccess } from './utils/apiResponse.js';

import authRoutes from './modules/auth/auth.routes.js';
import userRoutes from './modules/user/user.routes.js';
import courseRoutes from './modules/course/course.routes.js';
import enrollmentRoutes from './modules/enrollment/enrollment.routes.js';
import progressRoutes from './modules/progress/progress.routes.js';
import submissionRoutes from './modules/submission/submission.routes.js';
import certificateRoutes from './modules/certificate/certificate.routes.js';
import contactRoutes from './modules/contact/contact.routes.js';
import forumRoutes from './modules/forum/forum.routes.js';
import reviewerRoutes from './modules/reviewer/reviewer.routes.js';
import notificationRoutes from './modules/notification/notification.routes.js';
import programRoutes from './modules/program/program.routes.js';
import otpRoutes from './modules/otp/otp.routes.js';
import messageRoutes from './modules/message/message.routes.js';
import statsRoutes from './modules/stats/stats.routes.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();

// ── Global middlewares ──
app.use(helmet());
app.use(cors({ origin: config.frontendUrl, credentials: true }));
app.use(morgan('dev'));
app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true, limit: '10mb' }));

// File statis untuk upload (gambar/lampiran). Header CORP dilonggarkan
// supaya frontend di origin lain bisa load resource via tag <img>.
app.use(
  '/uploads',
  (_req, res, next) => {
    res.setHeader('Cross-Origin-Resource-Policy', 'cross-origin');
    next();
  },
  express.static(path.resolve(__dirname, '../uploads')),
);

// ── Health check ──
app.get('/api/health', (_req, res) => {
  sendSuccess({
    res,
    message: 'Server berjalan',
    data: {
      status: 'ok',
      environment: config.nodeEnv,
      timestamp: new Date().toISOString(),
    },
  });
});

// ── Routes ──
app.use('/api/auth', authRoutes);
app.use('/api/users', userRoutes);
app.use('/api/courses', courseRoutes);
app.use('/api/enrollments', enrollmentRoutes);
app.use('/api/progress', progressRoutes);
app.use('/api/submissions', submissionRoutes);
app.use('/api/certificates', certificateRoutes);
app.use('/api/contact', contactRoutes);
app.use('/api/forum', forumRoutes);
app.use('/api/reviewers', reviewerRoutes);
app.use('/api/notifications', notificationRoutes);
app.use('/api/programs', programRoutes);
app.use('/api/otp', otpRoutes);
app.use('/api/messages', messageRoutes);
app.use('/api/stats', statsRoutes);

// 404 fallback
app.use((_req, res) => {
  res.status(404).json({ success: false, message: 'Endpoint tidak ditemukan' });
});

// Error handler (harus paling akhir)
app.use(errorHandler);

export default app;
