import express from 'express';
import cors from 'cors';
import path from 'path';
import { fileURLToPath } from 'url';
import dotenv from 'dotenv';
import { errorHandler } from './middleware/errorHandler.js';

dotenv.config();

// Route imports
import authRoutes        from './routes/auth.js';
import userRoutes        from './routes/users.js';
import teamRoutes        from './routes/teams.js';
import mentorRequestRoutes from './routes/mentorRequests.js';
import projectRoutes     from './routes/projects.js';
import progressRoutes    from './routes/progress.js';
import facultyRoutes     from './routes/faculty.js';
import evaluationRoutes  from './routes/evaluations.js';
import communicationRoutes from './routes/communication.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname  = path.dirname(__filename);

const app = express();

// CORS
app.use(cors({
  origin: process.env.CORS_ORIGIN || 'http://localhost:5173',
  credentials: true,
}));

// Body parsing
app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true, limit: '10mb' }));

// Static file serving for uploads (access controlled in controller)
const uploadsDir = path.resolve(process.env.UPLOAD_DIR || 'uploads');
app.use('/uploads', express.static(uploadsDir));

// API Routes
app.use('/api/auth',           authRoutes);
app.use('/api/users',          userRoutes);
app.use('/api/teams',          teamRoutes);
app.use('/api/mentor-requests', mentorRequestRoutes);
app.use('/api/projects',       projectRoutes);
app.use('/api/projects',       progressRoutes);
app.use('/api/faculty',        facultyRoutes);
app.use('/api',                evaluationRoutes);
app.use('/api',                communicationRoutes);

// File serve route
app.get('/api/files/:filename', async (req, res, next) => {
  const { serveFile } = await import('./controllers/progressController.js');
  serveFile(req, res, next);
});

// Health check
app.get('/api/health', (req, res) => {
  res.json({ success: true, message: 'Projectory API is running', timestamp: new Date().toISOString() });
});

// 404 handler
app.use((req, res) => {
  res.status(404).json({ success: false, message: `Route ${req.method} ${req.url} not found.` });
});

// Error handler
app.use(errorHandler);

export default app;

