import { discussionRepo, completionRepo, notificationRepo } from '../repositories/notificationRepo.js';
import { projectRepo } from '../repositories/projectRepo.js';
import { asyncHandler, AppError } from '../middleware/errorHandler.js';
import { query } from '../config/db.js';

// ===================== DISCUSSIONS =====================
export const getDiscussions = asyncHandler(async (req, res) => {
  const projectId = parseInt(req.params.id);
  const project = await projectRepo.findById(projectId);
  if (!project) throw new AppError('Project not found.', 404);

  const isMember = await projectRepo.isProjectMember(projectId, req.user.id);
  const isMentor = project.mentor_id === req.user.id;
  if (!isMember && !isMentor && !req.user.isCoordinator) throw new AppError('Access denied.', 403);

  const messages = await discussionRepo.getForProject(projectId);
  res.json({ success: true, messages });
});

export const postDiscussion = asyncHandler(async (req, res) => {
  const projectId = parseInt(req.params.id);
  const { message, parent_id } = req.body;
  if (!message || !message.trim()) throw new AppError('message is required.', 400);

  const project = await projectRepo.findById(projectId);
  if (!project) throw new AppError('Project not found.', 404);

  const isMember = await projectRepo.isProjectMember(projectId, req.user.id);
  const isMentor = project.mentor_id === req.user.id;
  if (!isMember && !isMentor) throw new AppError('Access denied.', 403);

  const id = await discussionRepo.create({ project_id: projectId, author_id: req.user.id, message: message.trim(), parent_id: parent_id || null });
  res.status(201).json({ success: true, id });
});

// ===================== COMPLETION =====================
export const confirmCompletion = asyncHandler(async (req, res) => {
  const projectId = parseInt(req.params.id);
  const { note } = req.body;

  const project = await projectRepo.findById(projectId);
  if (!project) throw new AppError('Project not found.', 404);
  if (project.overall_status !== 'active') throw new AppError('Project is not active.', 409);

  const isMember = await projectRepo.isProjectMember(projectId, req.user.id);
  const isMentor = project.mentor_id === req.user.id;
  if (!isMember && !isMentor) throw new AppError('Access denied.', 403);

  const role = isMentor && !isMember ? 'mentor' : (isMember ? 'student' : 'mentor');
  if (await completionRepo.hasConfirmed(projectId, req.user.id)) {
    return res.json({ success: true, message: 'You have already confirmed completion.' });
  }
  await completionRepo.confirm({ project_id: projectId, user_id: req.user.id, role, note });

  const confirmations = await completionRepo.getConfirmations(projectId);
  const mentorConfirmed = confirmations.some(c => c.role === 'mentor');
  const memberIds = project.members.map(m => m.id);
  const studentConfirmed = memberIds.length > 0 && memberIds.every(mid => confirmations.some(c => c.user_id === mid && c.role === 'student'));

  if (mentorConfirmed && studentConfirmed) {
    await query("UPDATE projects SET overall_status = 'completed', completed_at = NOW() WHERE id = ?", [projectId]);
    const allUserIds = [...new Set([...memberIds, project.mentor_id])];
    await notificationRepo.createMany(allUserIds.map(uid => ({
      user_id: uid, type: 'project_completed',
      title: 'Project Completed',
      message: `Project "${project.title}" has been marked as complete. Congratulations!`,
      link: `/projects/${projectId}`, reference_type: 'project', reference_id: projectId
    })));
    return res.json({ success: true, completed: true, message: 'All parties confirmed. Project marked complete!' });
  }

  const othersToNotify = isMentor && !isMember
    ? memberIds
    : [project.mentor_id, ...memberIds.filter(mid => mid !== req.user.id)];
  await notificationRepo.createMany([...new Set(othersToNotify)].map(uid => ({
    user_id: uid, type: 'completion_confirmation',
    title: 'Completion Confirmation Received',
    message: `${req.user.first_name} ${req.user.last_name} confirmed completion of "${project.title}". Waiting for remaining confirmations.`,
    link: `/projects/${projectId}`, reference_type: 'project', reference_id: projectId
  })));

  res.json({ success: true, completed: false, message: 'Completion confirmed. Waiting for other parties.' });
});

export const getCompletionStatus = asyncHandler(async (req, res) => {
  const projectId = parseInt(req.params.id);
  const project = await projectRepo.findById(projectId);
  if (!project) throw new AppError('Project not found.', 404);

  const isMember = await projectRepo.isProjectMember(projectId, req.user.id);
  const isMentor = project.mentor_id === req.user.id;
  if (!isMember && !isMentor && !req.user.isCoordinator) throw new AppError('Access denied.', 403);

  const confirmations = await completionRepo.getConfirmations(projectId);
  const memberIds = project.members.map(m => m.id);
  res.json({ success: true, confirmations, totalRequired: memberIds.length + 1, totalConfirmed: confirmations.length });
});

// ===================== NOTIFICATIONS =====================
export const getNotifications = asyncHandler(async (req, res) => {
  const { page = 1, limit = 20 } = req.query;
  const result = await notificationRepo.getForUser(req.user.id, { page: parseInt(page), limit: parseInt(limit) });
  res.json({ success: true, ...result });
});

export const markNotificationRead = asyncHandler(async (req, res) => {
  await notificationRepo.markRead(parseInt(req.params.id), req.user.id);
  res.json({ success: true });
});

export const markAllNotificationsRead = asyncHandler(async (req, res) => {
  await notificationRepo.markAllRead(req.user.id);
  res.json({ success: true });
});

export const getUnreadCount = asyncHandler(async (req, res) => {
  const count = await notificationRepo.getUnreadCount(req.user.id);
  res.json({ success: true, count });
});
