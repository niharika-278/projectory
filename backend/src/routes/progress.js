import { Router } from 'express';
import multer from 'multer';
import path from 'path';
import { v4 as uuidv4 } from 'uuid';
import { submitProgress, reviseProgress, getProgress, getUpdateDetail, reviewProgress, serveFile } from '../controllers/progressController.js';
import { authenticate, authorize, facultyOrCoordinator } from '../middleware/auth.js';

const storage = multer.diskStorage({
  destination: (req, file, cb) => cb(null, process.env.UPLOAD_DIR || 'uploads'),
  filename: (req, file, cb) => {
    const ext = path.extname(file.originalname).toLowerCase();
    cb(null, `${uuidv4()}${ext}`);
  }
});

const allowedMimeTypes = [
  'application/pdf', 'image/jpeg', 'image/png', 'image/gif', 'image/webp',
  'application/msword', 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  'application/vnd.ms-excel', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  'application/vnd.ms-powerpoint', 'application/vnd.openxmlformats-officedocument.presentationml.presentation',
  'text/plain', 'application/zip'
];

const upload = multer({
  storage,
  limits: { fileSize: (parseInt(process.env.MAX_FILE_SIZE_MB || '10')) * 1024 * 1024 },
  fileFilter: (req, file, cb) => {
    if (allowedMimeTypes.includes(file.mimetype)) cb(null, true);
    else cb(new Error(`File type not allowed: ${file.mimetype}`));
  }
});

const router = Router();

// Progress submission
router.post('/:id/progress',         authenticate, authorize('student'), upload.array('files', 5), submitProgress);
router.post('/:projectId/progress/:updateId/revise', authenticate, authorize('student'), upload.array('files', 5), reviseProgress);
router.get('/:id/progress',          authenticate, getProgress);
router.get('/:projectId/progress/:updateId', authenticate, getUpdateDetail);
router.patch('/:projectId/progress/:updateId/review', authenticate, facultyOrCoordinator, reviewProgress);

export default router;

