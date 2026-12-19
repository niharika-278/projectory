import { Router } from 'express';
import { listUsers, createUser, getUser, updateUser, updateStatus, searchStudents, getDashboard } from '../controllers/userController.js';
import { authenticate, coordinatorOnly } from '../middleware/auth.js';

const router = Router();

router.get('/dashboard', authenticate, getDashboard);
router.get('/search/students', authenticate, searchStudents);
router.get('/', authenticate, coordinatorOnly, listUsers);
router.post('/', authenticate, coordinatorOnly, createUser);
router.get('/:id', authenticate, getUser);
router.patch('/:id', authenticate, updateUser);
router.patch('/:id/status', authenticate, coordinatorOnly, updateStatus);

export default router;

