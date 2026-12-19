import { Router } from 'express';
import { listFaculty, getFacultyProfile, updateFacultyProfile, getMyLoad } from '../controllers/facultyController.js';
import { authenticate, authorize, facultyOrCoordinator } from '../middleware/auth.js';

const router = Router();

router.get('/',           authenticate, listFaculty);
router.get('/my-load',    authenticate, facultyOrCoordinator, getMyLoad);
router.put('/profile',    authenticate, facultyOrCoordinator, updateFacultyProfile);
router.get('/:userId',    authenticate, getFacultyProfile);

export default router;

