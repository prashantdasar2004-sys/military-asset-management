import express from 'express';
import cors from 'cors';
import authRoutes from './routes/authRoutes.js';
import baseRoutes from './routes/baseRoutes.js';
import userRoutes from './routes/userRoutes.js';
import assetRoutes from './routes/assetRoutes.js';
import purchaseRoutes from './routes/purchaseRoutes.js';
import transferRoutes from './routes/transferRoutes.js';
import assignmentRoutes from './routes/assignmentRoutes.js';
import historyRoutes from './routes/historyRoutes.js';
import dashboardRoutes from './routes/dashboardRoutes.js';

export function createApp() {
  const app = express();

  app.use(cors());
  app.use(express.json());

  app.get('/api/health', (req, res) => {
    res.json({ status: 'ok', message: 'MAMS API is running' });
  });

  app.use('/api/auth', authRoutes);
  app.use('/api/bases', baseRoutes);
  app.use('/api/users', userRoutes);
  app.use('/api/assets', assetRoutes);
  app.use('/api/purchases', purchaseRoutes);
  app.use('/api/transfers', transferRoutes);
  app.use('/api/assignments', assignmentRoutes);
  app.use('/api/history', historyRoutes);
  app.use('/api/dashboard', dashboardRoutes);

  // Clean 404 handler for unknown API routes
  app.use((req, res) => {
    res.status(404).json({ message: `Route not found: ${req.method} ${req.originalUrl}` });
  });

  return app;
}
