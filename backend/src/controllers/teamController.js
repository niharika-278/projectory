import { teamRepo, invitationRepo } from '../repositories/teamRepo.js';
import { notificationRepo } from '../repositories/notificationRepo.js';
import { asyncHandler, AppError } from '../middleware/errorHandler.js';

// POST /api/teams/invite
export const sendInvitation = asyncHandler(async (req, res) => {
  const { invitee_id, message } = req.body;
  const inviterId = req.user.id;

  if (!invitee_id) throw new AppError('invitee_id is required.', 400);
  if (invitee_id === inviterId) throw new AppError('You cannot invite yourself.', 400);

  // Inviter must not already have an active project
  if (await teamRepo.hasActiveProject(inviterId)) throw new AppError('You already have an active project. Complete it first.', 409);

  // Check invitee has no active project
  if (await teamRepo.hasActiveProject(invitee_id)) throw new AppError('That student already has an active project.', 409);

  // Check no pending invitation already exists between them
  const existing = await invitationRepo.findPendingBetween(inviterId, invitee_id);
  if (existing) throw new AppError('A pending invitation already exists for this student.', 409);

  // Check if inviter has a forming team
  let teamId = null;
  const existingTeam = await teamRepo.findByUserId(inviterId);
  if (existingTeam) {
    if (existingTeam.status === 'locked') throw new AppError('Your team is locked.', 409);
    const count = await teamRepo.memberCount(existingTeam.id);
    if (count >= 2) throw new AppError('Your team already has 2 members.', 409);
    teamId = existingTeam.id;
  }

  const invId = await invitationRepo.create({ inviter_id: inviterId, invitee_id, team_id: teamId, message });

  // Notification
  await notificationRepo.create({
    user_id: invitee_id,
    type: 'team_invitation',
    title: 'New Team Invitation',
    message: `${req.user.first_name} ${req.user.last_name} has invited you to form a team.`,
    link: '/teams/invitations',
    reference_type: 'team_invitation',
    reference_id: invId
  });

  res.status(201).json({ success: true, message: 'Invitation sent.', invitationId: invId });
});

// GET /api/teams/invitations/received
export const getReceivedInvitations = asyncHandler(async (req, res) => {
  const invitations = await invitationRepo.getPendingForUser(req.user.id);
  res.json({ success: true, invitations });
});

// GET /api/teams/invitations/sent
export const getSentInvitations = asyncHandler(async (req, res) => {
  const invitations = await invitationRepo.getSentByUser(req.user.id);
  res.json({ success: true, invitations });
});

// POST /api/teams/invitations/:id/accept
export const acceptInvitation = asyncHandler(async (req, res) => {
  const inv = await invitationRepo.findById(req.params.id);
  if (!inv) throw new AppError('Invitation not found.', 404);
  if (inv.invitee_id !== req.user.id) throw new AppError('Access denied.', 403);
  if (inv.status !== 'pending') throw new AppError('Invitation is no longer pending.', 409);
  if (new Date(inv.expires_at) < new Date()) throw new AppError('Invitation has expired.', 410);

  // Acceptee must not have an active project
  if (await teamRepo.hasActiveProject(req.user.id)) throw new AppError('You already have an active project.', 409);

  // Create or join team
  let teamId = inv.team_id;
  if (!teamId) {
    // Create new team, add inviter
    teamId = await teamRepo.create(`Team of ${req.user.first_name} & inviter`);
    await teamRepo.addMember(teamId, inv.inviter_id);
  }
  await teamRepo.addMember(teamId, req.user.id);
  await teamRepo.updateStatus(teamId, 'active');
  await invitationRepo.updateStatus(inv.id, 'accepted');

  // Notify inviter
  await notificationRepo.create({
    user_id: inv.inviter_id,
    type: 'team_invitation_accepted',
    title: 'Team Invitation Accepted',
    message: `${req.user.first_name} ${req.user.last_name} accepted your team invitation.`,
    link: '/teams',
    reference_type: 'team_invitation',
    reference_id: inv.id
  });

  res.json({ success: true, message: 'Invitation accepted. Team formed!', teamId });
});

// POST /api/teams/invitations/:id/reject
export const rejectInvitation = asyncHandler(async (req, res) => {
  const inv = await invitationRepo.findById(req.params.id);
  if (!inv) throw new AppError('Invitation not found.', 404);
  if (inv.invitee_id !== req.user.id) throw new AppError('Access denied.', 403);
  if (inv.status !== 'pending') throw new AppError('Invitation is no longer pending.', 409);

  await invitationRepo.updateStatus(inv.id, 'rejected');

  await notificationRepo.create({
    user_id: inv.inviter_id,
    type: 'team_invitation_rejected',
    title: 'Team Invitation Rejected',
    message: `${req.user.first_name} ${req.user.last_name} declined your team invitation.`,
    link: '/teams/invitations',
    reference_type: 'team_invitation',
    reference_id: inv.id
  });

  res.json({ success: true, message: 'Invitation rejected.' });
});

// POST /api/teams/invitations/:id/withdraw
export const withdrawInvitation = asyncHandler(async (req, res) => {
  const inv = await invitationRepo.findById(req.params.id);
  if (!inv) throw new AppError('Invitation not found.', 404);
  if (inv.inviter_id !== req.user.id) throw new AppError('Access denied.', 403);
  if (inv.status !== 'pending') throw new AppError('Invitation is no longer pending.', 409);
  await invitationRepo.updateStatus(inv.id, 'withdrawn');
  res.json({ success: true, message: 'Invitation withdrawn.' });
});

// GET /api/teams/my
export const getMyTeam = asyncHandler(async (req, res) => {
  const team = await teamRepo.findByUserId(req.user.id);
  if (!team) return res.json({ success: true, team: null });
  const full = await teamRepo.findById(team.id);
  res.json({ success: true, team: full });
});

// GET /api/teams/:id
export const getTeam = asyncHandler(async (req, res) => {
  const team = await teamRepo.findById(req.params.id);
  if (!team) throw new AppError('Team not found.', 404);
  res.json({ success: true, team });
});

