import { Router } from 'express';
import { sendInvitation, getReceivedInvitations, getSentInvitations, acceptInvitation, rejectInvitation, withdrawInvitation, getMyTeam, getTeam } from '../controllers/teamController.js';
import { authenticate, authorize } from '../middleware/auth.js';

const router = Router();

router.get('/my',                  authenticate, authorize('student'), getMyTeam);
router.post('/invite',             authenticate, authorize('student'), sendInvitation);
router.get('/invitations/received', authenticate, authorize('student'), getReceivedInvitations);
router.get('/invitations/sent',     authenticate, authorize('student'), getSentInvitations);
router.post('/invitations/:id/accept',   authenticate, authorize('student'), acceptInvitation);
router.post('/invitations/:id/reject',   authenticate, authorize('student'), rejectInvitation);
router.post('/invitations/:id/withdraw', authenticate, authorize('student'), withdrawInvitation);
router.get('/:id',                 authenticate, getTeam);

export default router;

