import { Router } from 'express';
import { listProjects, getProject, updateTopic, getTopicHistory, carryForward, updateProjectStatus, updateGithub } from '../controllers/projectController.js';
import { authenticate, coordinatorOnly, authorize } from '../middleware/auth.js';

const router = Router();

router.get('/',              authenticate, listProjects);
router.get('/:id',           authenticate, getProject);
router.patch('/:id/topic',   authenticate, updateTopic);
router.get('/:id/topic-history', authenticate, getTopicHistory);
router.patch('/:id/github',  authenticate, updateGithub);
router.post('/:id/carry-forward', authenticate, coordinatorOnly, carryForward);
router.patch('/:id/status',  authenticate, coordinatorOnly, updateProjectStatus);

export default router;

