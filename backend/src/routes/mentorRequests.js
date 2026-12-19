import { Router } from 'express';
import { createRequest, getMyRequests, getFacultyRequests, getRequest, withdrawRequest, approveRequest, rejectRequest, getAllRequests } from '../controllers/mentorRequestController.js';
import { authenticate, authorize, coordinatorOnly, facultyOrCoordinator } from '../middleware/auth.js';

const router = Router();

router.post('/',            authenticate, authorize('student'), createRequest);
router.get('/my',           authenticate, authorize('student'), getMyRequests);
router.get('/faculty',      authenticate, facultyOrCoordinator, getFacultyRequests);
router.get('/all',          authenticate, coordinatorOnly, getAllRequests);
router.get('/:id',          authenticate, getRequest);
router.post('/:id/withdraw', authenticate, authorize('student'), withdrawRequest);
router.post('/:id/approve', authenticate, facultyOrCoordinator, approveRequest);
router.post('/:id/reject',  authenticate, facultyOrCoordinator, rejectRequest);

export default router;

