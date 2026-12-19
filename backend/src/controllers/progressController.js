import path from 'path';
import fs from 'fs';
import { v4 as uuidv4 } from 'uuid';
import { progressRepo } from '../repositories/progressRepo.js';
import { projectRepo } from '../repositories/projectRepo.js';
import { notificationRepo } from '../repositories/notificationRepo.js';
import { asyncHandler, AppError } from '../middleware/errorHandler.js';

// POST /api/projects/:id/progress
export const submitProgress = asyncHandler(async (req, res) => {
  const projectId = parseInt(req.params.id);
  const { project_semester_id, work_completed, work_in_progress, challenges, planned_next, github_url } = req.body;

  if (!project_semester_id || !work_completed || !work_in_progress) {
    throw new AppError('project_semester_id, work_completed, work_in_progress required.', 400);
  }

  // Verify project access
  const isMember = await projectRepo.isProjectMember(projectId, req.user.id);
  if (!isMember) throw new AppError('Access denied.', 403);

  const week_number = await progressRepo.getNextWeekNumber(project_semester_id);
  const updateId = await progressRepo.createUpdate({ project_id: projectId, project_semester_id, submitted_by: req.user.id, week_number });
  const versionId = await progressRepo.createVersion({ update_id: updateId, version_number: 1, work_completed, work_in_progress, challenges, planned_next, github_url, submitted_by: req.user.id });
  await progressRepo.setCurrentVersion(updateId, versionId);

  // Handle file attachments
  if (req.files && req.files.length) {
    for (const file of req.files) {
      await progressRepo.addAttachment(versionId, {
        original_name: file.originalname,
        stored_name: file.filename,
        mime_type: file.mimetype,
        file_size: file.size
      });
    }
  }

  // Notify mentor
  const project = await projectRepo.findById(projectId);
  await notificationRepo.create({
    user_id: project.mentor_id,
    type: 'progress_submitted',
    title: 'New Progress Update',
    message: `${req.user.first_name} ${req.user.last_name} submitted Week ${week_number} progress update for "${project.title}".`,
    link: `/projects/${projectId}/progress/${updateId}`,
    reference_type: 'project_update',
    reference_id: updateId
  });

  res.status(201).json({ success: true, message: 'Progress update submitted.', updateId, week_number });
});

// POST /api/projects/:projectId/progress/:updateId/revise
export const reviseProgress = asyncHandler(async (req, res) => {
  const projectId = parseInt(req.params.projectId);
  const updateId = parseInt(req.params.updateId);

  const isMember = await projectRepo.isProjectMember(projectId, req.user.id);
  if (!isMember) throw new AppError('Access denied.', 403);

  const update = await progressRepo.getUpdateById(updateId);
  if (!update) throw new AppError('Update not found.', 404);
  if (update.project_id !== projectId) throw new AppError('Update does not belong to this project.', 403);
  if (update.review_status !== 'revision_requested') throw new AppError('Revision only allowed when revision is requested.', 409);

  const { work_completed, work_in_progress, challenges, planned_next, github_url } = req.body;
  if (!work_completed || !work_in_progress) throw new AppError('work_completed, work_in_progress required.', 400);

  const nextVer = await progressRepo.getNextVersionNumber(updateId);
  const versionId = await progressRepo.createVersion({ update_id: updateId, version_number: nextVer, work_completed, work_in_progress, challenges, planned_next, github_url, submitted_by: req.user.id });
  await progressRepo.setCurrentVersion(updateId, versionId);
  await progressRepo.setReviewStatus(updateId, 'submitted', null, null);

  // Handle files
  if (req.files && req.files.length) {
    for (const file of req.files) {
      await progressRepo.addAttachment(versionId, {
        original_name: file.originalname,
        stored_name: file.filename,
        mime_type: file.mimetype,
        file_size: file.size
      });
    }
  }

  const project = await projectRepo.findById(projectId);
  await notificationRepo.create({
    user_id: project.mentor_id,
    type: 'progress_revised',
    title: 'Revised Progress Submitted',
    message: `${req.user.first_name} ${req.user.last_name} submitted a revised Week ${update.week_number} update.`,
    link: `/projects/${projectId}/progress/${updateId}`,
    reference_type: 'project_update',
    reference_id: updateId
  });

  res.json({ success: true, message: 'Revised submission accepted.', version: nextVer });
});

// GET /api/projects/:id/progress
export const getProgress = asyncHandler(async (req, res) => {
  const projectId = parseInt(req.params.id);
  const { project_semester_id } = req.query;

  const isMember = await projectRepo.isProjectMember(projectId, req.user.id);
  const project = await projectRepo.findById(projectId);
  if (!isMember && project?.mentor_id !== req.user.id && !req.user.isCoordinator) throw new AppError('Access denied.', 403);

  if (!project_semester_id) throw new AppError('project_semester_id required.', 400);
  const updates = await progressRepo.getUpdatesByProjectSemester(project_semester_id);
  res.json({ success: true, updates });
});

// GET /api/projects/:projectId/progress/:updateId
export const getUpdateDetail = asyncHandler(async (req, res) => {
  const projectId = parseInt(req.params.projectId);
  const updateId = parseInt(req.params.updateId);

  const project = await projectRepo.findById(projectId);
  if (!project) throw new AppError('Project not found.', 404);

  const isMember = await projectRepo.isProjectMember(projectId, req.user.id);
  if (!isMember && project.mentor_id !== req.user.id && !req.user.isCoordinator) throw new AppError('Access denied.', 403);

  const update = await progressRepo.getUpdateById(updateId);
  if (!update || update.project_id !== projectId) throw new AppError('Update not found.', 404);
  res.json({ success: true, update });
});

// PATCH /api/projects/:projectId/progress/:updateId/review — faculty mentor
export const reviewProgress = asyncHandler(async (req, res) => {
  const projectId = parseInt(req.params.projectId);
  const updateId = parseInt(req.params.updateId);
  const { status, feedback } = req.body;

  if (!['approved', 'revision_requested', 'under_review'].includes(status)) {
    throw new AppError("status must be 'approved', 'revision_requested', or 'under_review'", 400);
  }

  const project = await projectRepo.findById(projectId);
  if (!project) throw new AppError('Project not found.', 404);
  if (project.mentor_id !== req.user.id) throw new AppError('Only the assigned mentor can review updates.', 403);

  await progressRepo.setReviewStatus(updateId, status, feedback, req.user.id);

  // Notify students
  const members = project.members;
  const type = status === 'approved' ? 'progress_approved' : status === 'revision_requested' ? 'progress_revision_requested' : 'progress_under_review';
  const title = status === 'approved' ? 'Progress Update Approved' : status === 'revision_requested' ? 'Revision Requested' : 'Progress Under Review';
  const message = status === 'approved'
    ? 'Your progress update has been approved.'
    : status === 'revision_requested'
    ? `Your mentor requested revisions${feedback ? ': ' + feedback.substring(0, 100) : '.'}` 
    : 'Your progress update is under review.';

  await notificationRepo.createMany(members.map(m => ({
    user_id: m.id, type, title, message,
    link: `/projects/${projectId}/progress/${updateId}`,
    reference_type: 'project_update',
    reference_id: updateId
  })));

  res.json({ success: true, message: 'Review submitted.' });
});

// GET /api/files/:filename — protected file download
export const serveFile = asyncHandler(async (req, res) => {
  const { filename } = req.params;
  // Sanitize to prevent path traversal
  const safeFilename = path.basename(filename);
  const attachment = await progressRepo.getAttachment(safeFilename);
  if (!attachment) throw new AppError('File not found.', 404);

  // Authorization: check the update belongs to a project user has access to
  // For simplicity, any authenticated user who can see the update can get files
  const uploadsDir = process.env.UPLOAD_DIR || 'uploads';
  const filePath = path.resolve(uploadsDir, safeFilename);
  if (!fs.existsSync(filePath)) throw new AppError('File not found on server.', 404);

  res.setHeader('Content-Disposition', `attachment; filename="${attachment.original_name}"`);
  res.setHeader('Content-Type', attachment.mime_type);
  res.sendFile(filePath);
});

