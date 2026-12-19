import { projectRepo } from '../repositories/projectRepo.js';
import { notificationRepo } from '../repositories/notificationRepo.js';
import { semesterRepo } from '../repositories/evaluationRepo.js';
import { asyncHandler, AppError } from '../middleware/errorHandler.js';
import { query } from '../config/db.js';

// Helper: verify project access
async function ensureProjectAccess(projectId, user) {
  const project = await projectRepo.findById(projectId);
  if (!project) throw new AppError('Project not found.', 404);

  if (user.role === 'student') {
    const isMember = await projectRepo.isProjectMember(projectId, user.id);
    if (!isMember) throw new AppError('Access denied.', 403);
  } else if (user.role === 'faculty' && !user.isCoordinator) {
    // Faculty can access if they're the mentor or a panel member
    if (project.mentor_id !== user.id) {
      const panelRows = await query(
        `SELECT epm.id FROM evaluation_panel_members epm
         JOIN evaluation_panels ep ON ep.id = epm.panel_id
         JOIN project_semesters ps ON ps.id = ep.project_semester_id
         WHERE ps.project_id = ? AND epm.faculty_id = ?`, [projectId, user.id]);
      if (!panelRows.length) throw new AppError('Access denied.', 403);
    }
  }
  // Coordinator has full access
  return project;
}

// GET /api/projects
export const listProjects = asyncHandler(async (req, res) => {
  const { page = 1, limit = 20, search = '', status = '' } = req.query;

  if (req.user.role === 'student') {
    const projects = await projectRepo.findByUserId(req.user.id);
    return res.json({ success: true, projects });
  }
  if (req.user.role === 'faculty' && !req.user.isCoordinator) {
    const projects = await projectRepo.findByMentorId(req.user.id);
    return res.json({ success: true, projects });
  }
  // Coordinator
  const result = await projectRepo.all({ page: parseInt(page), limit: parseInt(limit), search, status });
  res.json({ success: true, ...result });
});

// GET /api/projects/:id
export const getProject = asyncHandler(async (req, res) => {
  const project = await ensureProjectAccess(parseInt(req.params.id), req.user);
  res.json({ success: true, project });
});

// PATCH /api/projects/:id/topic — faculty mentor requests modification or student proposes new topic
export const updateTopic = asyncHandler(async (req, res) => {
  const projectId = parseInt(req.params.id);
  const project = await ensureProjectAccess(projectId, req.user);

  const { title, description, domain, difficulty_level, mentor_note, action } = req.body;

  if (req.user.role === 'faculty') {
    // Mentor can approve, reject, or request modification
    if (!['approved', 'rejected', 'modification_requested'].includes(action)) {
      throw new AppError("action must be 'approved', 'rejected', or 'modification_requested'", 400);
    }
    if (project.mentor_id !== req.user.id) throw new AppError('Only the assigned mentor can review topics.', 403);

    await projectRepo.updateTopic(projectId, {
      title: project.title, description: project.description,
      domain: project.domain, difficulty_level: project.difficulty_level,
      topic_status: action
    });
    await projectRepo.addTopicHistory(projectId, {
      title: project.title, description: project.description,
      domain: project.domain, difficulty_level: project.difficulty_level,
      status: action, mentor_note, submitted_by: req.user.id
    });

    // Notify students
    const members = project.members;
    if (action === 'modification_requested') {
      await notificationRepo.createMany(members.map(m => ({
        user_id: m.id,
        type: 'topic_modification_requested',
        title: 'Topic Modification Requested',
        message: `Your mentor has requested modifications to your project topic${mentor_note ? ': ' + mentor_note.substring(0, 100) : '.'}`,
        link: `/projects/${projectId}`,
        reference_type: 'project',
        reference_id: projectId
      })));
    } else if (action === 'approved') {
      await notificationRepo.createMany(members.map(m => ({
        user_id: m.id,
        type: 'topic_approved',
        title: 'Project Topic Approved',
        message: 'Your project topic has been approved by your mentor.',
        link: `/projects/${projectId}`,
        reference_type: 'project',
        reference_id: projectId
      })));
    }
  } else if (req.user.role === 'student') {
    // Student submits revised topic
    if (!['modification_requested'].includes(project.topic_status)) {
      throw new AppError('Topic can only be revised when modification is requested.', 409);
    }
    if (!title || !description || !domain) throw new AppError('title, description, domain required.', 400);
    await projectRepo.updateTopic(projectId, { title, description, domain, difficulty_level, topic_status: 'proposed' });
    await projectRepo.addTopicHistory(projectId, { title, description, domain, difficulty_level, status: 'proposed', submitted_by: req.user.id });

    // Notify mentor
    await notificationRepo.create({
      user_id: project.mentor_id,
      type: 'topic_revised',
      title: 'Revised Topic Submitted',
      message: `Students have submitted a revised project topic for "${project.title}".`,
      link: `/projects/${projectId}`,
      reference_type: 'project',
      reference_id: projectId
    });
  }

  res.json({ success: true, message: 'Topic updated.' });
});

// GET /api/projects/:id/topic-history
export const getTopicHistory = asyncHandler(async (req, res) => {
  const projectId = parseInt(req.params.id);
  await ensureProjectAccess(projectId, req.user);
  const history = await projectRepo.getTopicHistory(projectId);
  res.json({ success: true, history });
});

// POST /api/projects/:id/carry-forward — coordinator
export const carryForward = asyncHandler(async (req, res) => {
  const projectId = parseInt(req.params.id);
  const { semester_id } = req.body;
  if (!semester_id) throw new AppError('semester_id required.', 400);

  const project = await projectRepo.findById(projectId);
  if (!project) throw new AppError('Project not found.', 404);
  if (project.overall_status !== 'active') throw new AppError('Only active projects can be carried forward.', 409);

  // Check not already in that semester
  const existing = await projectRepo.getProjectSemester(projectId, semester_id);
  if (existing) throw new AppError('Project already has a record for that semester.', 409);

  const psId = await projectRepo.carryForward(projectId, semester_id);

  // Notify students
  const members = project.members;
  const semester = await semesterRepo.findById(semester_id);
  await notificationRepo.createMany(members.map(m => ({
    user_id: m.id,
    type: 'project_carried_forward',
    title: 'Project Carried Forward',
    message: `Your project has been carried forward to ${semester?.name || 'the next semester'}.`,
    link: `/projects/${projectId}`,
    reference_type: 'project',
    reference_id: projectId
  })));

  res.json({ success: true, message: 'Project carried forward.', project_semester_id: psId });
});

// PATCH /api/projects/:id/status — coordinator
export const updateProjectStatus = asyncHandler(async (req, res) => {
  const projectId = parseInt(req.params.id);
  const { status } = req.body;
  if (!['active', 'completed', 'archived', 'on_hold'].includes(status)) throw new AppError('Invalid status.', 400);
  await projectRepo.updateStatus(projectId, status);
  if (status === 'completed') {
    await query('UPDATE projects SET completed_at = NOW() WHERE id = ?', [projectId]);
  }
  res.json({ success: true, message: 'Project status updated.' });
});

// GET /api/projects/:id/github — update github url
export const updateGithub = asyncHandler(async (req, res) => {
  const projectId = parseInt(req.params.id);
  await ensureProjectAccess(projectId, req.user);
  const { github_url } = req.body;
  await query('UPDATE projects SET github_url = ? WHERE id = ?', [github_url || null, projectId]);
  res.json({ success: true, message: 'GitHub URL updated.' });
});

