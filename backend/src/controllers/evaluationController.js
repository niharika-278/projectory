import { evaluationRepo, semesterRepo } from '../repositories/evaluationRepo.js';
import { projectRepo } from '../repositories/projectRepo.js';
import { notificationRepo } from '../repositories/notificationRepo.js';
import { asyncHandler, AppError } from '../middleware/errorHandler.js';
import { query } from '../config/db.js';

// ===================== CRITERIA =====================
// GET /api/semesters/:semId/criteria
export const getCriteria = asyncHandler(async (req, res) => {
  const criteria = await evaluationRepo.getCriteria(req.params.semId, req.query.stage);
  res.json({ success: true, criteria });
});

// POST /api/semesters/:semId/criteria — coordinator
export const createCriterion = asyncHandler(async (req, res) => {
  const { stage, name, description, max_marks, weightage } = req.body;
  if (!stage || !name || !max_marks || !weightage) throw new AppError('stage, name, max_marks, weightage required.', 400);
  if (!['midterm', 'endterm'].includes(stage)) throw new AppError("stage must be 'midterm' or 'endterm'", 400);
  const id = await evaluationRepo.createCriterion({ semester_id: req.params.semId, stage, name, description, max_marks, weightage });
  res.status(201).json({ success: true, id });
});

// DELETE /api/criteria/:id — coordinator
export const deleteCriterion = asyncHandler(async (req, res) => {
  await evaluationRepo.deleteCriterion(req.params.id);
  res.json({ success: true, message: 'Criterion deleted.' });
});

// ===================== PANELS =====================
// POST /api/project-semesters/:psId/panel — coordinator
export const createPanel = asyncHandler(async (req, res) => {
  const psId = parseInt(req.params.psId);
  const { faculty_ids } = req.body; // array of faculty user ids to include

  if (!faculty_ids || !Array.isArray(faculty_ids) || faculty_ids.length < 3 || faculty_ids.length > 4) {
    throw new AppError('Panel must have 3-4 faculty members.', 400);
  }

  // Get project to find mentor
  const ps = await projectRepo.getProjectSemesterById(psId);
  if (!ps) throw new AppError('Project semester not found.', 404);
  const project = await projectRepo.findById(ps.project_id);
  if (!project.mentor_id || !faculty_ids.includes(project.mentor_id)) {
    throw new AppError('The assigned project mentor must be included in the panel.', 400);
  }

  // Check no existing panel
  const existing = await evaluationRepo.getPanelByProjectSemester(psId);
  if (existing) throw new AppError('Panel already exists for this project semester.', 409);

  const panelId = await evaluationRepo.createPanel({ project_semester_id: psId, created_by: req.user.id });
  for (const fid of faculty_ids) {
    const isMentor = fid === project.mentor_id;
    await evaluationRepo.addPanelMember(panelId, fid, isMentor);
  }

  // Create midterm and endterm evaluation records
  const semId = ps.semester_id;
  await evaluationRepo.createEvaluation({ project_semester_id: psId, panel_id: panelId, stage: 'midterm' });
  await evaluationRepo.createEvaluation({ project_semester_id: psId, panel_id: panelId, stage: 'endterm' });

  // Notify panel members
  await notificationRepo.createMany(faculty_ids.map(fid => ({
    user_id: fid,
    type: 'panel_assigned',
    title: 'Evaluation Panel Assignment',
    message: `You have been assigned to the evaluation panel for project "${project.title}".`,
    link: `/evaluations/panel/${panelId}`,
    reference_type: 'evaluation_panel',
    reference_id: panelId
  })));

  res.status(201).json({ success: true, panelId });
});

// GET /api/project-semesters/:psId/panel
export const getPanel = asyncHandler(async (req, res) => {
  const panel = await evaluationRepo.getPanelByProjectSemester(parseInt(req.params.psId));
  if (!panel) return res.json({ success: true, panel: null });
  res.json({ success: true, panel });
});

// PATCH /api/panels/:panelId/schedule — coordinator
export const scheduleEval = asyncHandler(async (req, res) => {
  const { midterm_scheduled_at, endterm_scheduled_at, midterm_venue, endterm_venue } = req.body;
  await evaluationRepo.schedulePanelEval(req.params.panelId, { midterm_scheduled_at, endterm_scheduled_at, midterm_venue, endterm_venue });

  // Notify panel members and project members
  const panel = await query('SELECT ep.*, ps.project_id FROM evaluation_panels ep JOIN project_semesters ps ON ps.id = ep.project_semester_id WHERE ep.id = ?', [req.params.panelId]);
  if (panel.length) {
    const members = await query('SELECT faculty_id FROM evaluation_panel_members WHERE panel_id = ?', [req.params.panelId]);
    const projectMembers = await query('SELECT user_id FROM project_members WHERE project_id = ?', [panel[0].project_id]);
    const allUsers = [...members.map(m => m.faculty_id), ...projectMembers.map(m => m.user_id)];
    const unique = [...new Set(allUsers)];
    await notificationRepo.createMany(unique.map(uid => ({
      user_id: uid,
      type: 'evaluation_scheduled',
      title: 'Evaluation Schedule Updated',
      message: `Evaluation schedule has been updated. Check upcoming evaluations.`,
      link: `/projects/${panel[0].project_id}/evaluations`,
      reference_type: 'evaluation_panel',
      reference_id: parseInt(req.params.panelId)
    })));
  }

  res.json({ success: true, message: 'Schedule updated.' });
});

// ===================== MARK SUBMISSION =====================
// POST /api/evaluations/:evalId/scores — panel member submits scores
export const submitScores = asyncHandler(async (req, res) => {
  const evalId = parseInt(req.params.evalId);
  const { scores } = req.body; // array of { criterion_id, marks_obtained, feedback }

  if (!scores || !Array.isArray(scores) || !scores.length) throw new AppError('scores array required.', 400);

  const evaluation = await evaluationRepo.getEvaluationById(evalId);
  if (!evaluation) throw new AppError('Evaluation not found.', 404);

  // Find panel member record
  const panelMember = await evaluationRepo.getPanelMemberForUser(evaluation.panel_id, req.user.id);
  if (!panelMember) throw new AppError('You are not assigned to this evaluation panel.', 403);

  // Validate marks against criteria
  const criteria = await query(
    `SELECT ec.* FROM evaluation_criteria ec
     JOIN project_semesters ps ON ps.id = ? AND ec.semester_id = ps.semester_id AND ec.stage = ?
     WHERE ps.id = ?`,
    [evaluation.project_semester_id, evaluation.stage, evaluation.project_semester_id]
  );

  for (const s of scores) {
    if (!s.criterion_id || s.marks_obtained === undefined) throw new AppError('criterion_id and marks_obtained required in each score.', 400);
    const criterion = criteria.find(c => c.id === s.criterion_id);
    if (!criterion) throw new AppError(`Criterion ${s.criterion_id} not found for this evaluation.`, 400);
    if (s.marks_obtained < 0 || s.marks_obtained > criterion.max_marks) {
      throw new AppError(`Marks for "${criterion.name}" must be between 0 and ${criterion.max_marks}.`, 400);
    }
    await evaluationRepo.submitScore({
      evaluation_id: evalId,
      panel_member_id: panelMember.id,
      criterion_id: s.criterion_id,
      marks_obtained: s.marks_obtained,
      feedback: s.feedback
    });
  }

  // Update evaluation status to in_progress
  await query("UPDATE evaluations SET status = 'in_progress' WHERE id = ? AND status = 'scheduled'", [evalId]);

  res.json({ success: true, message: 'Scores submitted successfully.' });
});

// GET /api/evaluations/:evalId/scores — get scores (panel members see own, coordinator sees all)
export const getScores = asyncHandler(async (req, res) => {
  const evalId = parseInt(req.params.evalId);
  const evaluation = await evaluationRepo.getEvaluationById(evalId);
  if (!evaluation) throw new AppError('Evaluation not found.', 404);

  if (req.user.role === 'coordinator' || req.user.isCoordinator) {
    const scores = await evaluationRepo.getAllScores(evalId);
    return res.json({ success: true, scores, evaluation });
  }

  // Panel member sees only their own scores
  const panelMember = await evaluationRepo.getPanelMemberForUser(evaluation.panel_id, req.user.id);
  if (!panelMember) {
    // Students can see published consolidated results only
    if (evaluation.status === 'published') {
      return res.json({ success: true, evaluation: { id: evaluation.id, stage: evaluation.stage, status: evaluation.status, consolidated_score: evaluation.consolidated_score, published_at: evaluation.published_at }, scores: [] });
    }
    throw new AppError('Access denied.', 403);
  }

  const scores = await evaluationRepo.getScoresByMember(evalId, panelMember.id);
  res.json({ success: true, scores, evaluation });
});

// POST /api/evaluations/:evalId/publish — coordinator
export const publishResult = asyncHandler(async (req, res) => {
  const evalId = parseInt(req.params.evalId);
  const evaluation = await evaluationRepo.getEvaluationById(evalId);
  if (!evaluation) throw new AppError('Evaluation not found.', 404);

  // Check all members submitted
  const { allSubmitted, member_count, submitted_count } = await evaluationRepo.hasAllMembersSubmitted(evalId, evaluation.panel_id);
  if (!allSubmitted) {
    throw new AppError(`Cannot publish: ${submitted_count}/${member_count} panel members have submitted all scores.`, 409);
  }

  // Calculate consolidated
  await evaluationRepo.calculateAndSave(evalId);
  await evaluationRepo.publish(evalId, req.user.id);

  // Notify students and faculty
  const psRow = await query('SELECT * FROM project_semesters WHERE id = ?', [evaluation.project_semester_id]);
  if (psRow.length) {
    const projectMembers = await query('SELECT user_id FROM project_members WHERE project_id = ?', [psRow[0].project_id]);
    await notificationRepo.createMany(projectMembers.map(m => ({
      user_id: m.user_id,
      type: 'evaluation_result_published',
      title: `${evaluation.stage === 'midterm' ? 'Mid-term' : 'End-term'} Results Published`,
      message: `Evaluation results for your project have been published.`,
      link: `/projects/${psRow[0].project_id}/evaluations`,
      reference_type: 'evaluation',
      reference_id: evalId
    })));
  }

  const updated = await evaluationRepo.getEvaluationById(evalId);
  res.json({ success: true, message: 'Results published.', consolidated_score: updated.consolidated_score });
});

// GET /api/evaluations/:evalId/status — check submission status
export const getEvalStatus = asyncHandler(async (req, res) => {
  const evalId = parseInt(req.params.evalId);
  const evaluation = await evaluationRepo.getEvaluationById(evalId);
  if (!evaluation) throw new AppError('Evaluation not found.', 404);
  const { allSubmitted, member_count, submitted_count } = await evaluationRepo.hasAllMembersSubmitted(evalId, evaluation.panel_id);
  res.json({ success: true, evaluation, allSubmitted, member_count, submitted_count });
});

// GET /api/projects/:id/evaluations
export const getProjectEvaluations = asyncHandler(async (req, res) => {
  const projectId = parseInt(req.params.id);
  const project = await projectRepo.findById(projectId);
  if (!project) throw new AppError('Project not found.', 404);

  const isMember = await projectRepo.isProjectMember(projectId, req.user.id);
  const isMentor = project.mentor_id === req.user.id;

  // Students only see published
  const rows = await query(
    `SELECT e.*, s.name as semester_name, ep.midterm_scheduled_at, ep.endterm_scheduled_at,
            ep.midterm_venue, ep.endterm_venue
     FROM evaluations e
     JOIN project_semesters ps ON ps.id = e.project_semester_id
     JOIN semesters s ON s.id = ps.semester_id
     JOIN evaluation_panels ep ON ep.id = e.panel_id
     WHERE ps.project_id = ?
     ORDER BY ps.created_at, e.stage`,
    [projectId]
  );

  const filtered = req.user.role === 'student'
    ? rows.filter(r => r.status === 'published')
    : rows;

  res.json({ success: true, evaluations: filtered });
});

// GET /api/faculty/panels — faculty sees their panel assignments
export const getFacultyPanels = asyncHandler(async (req, res) => {
  const assignments = await evaluationRepo.getPanelAssignmentsForFaculty(req.user.id);
  res.json({ success: true, assignments });
});

// GET /api/semesters management
export const getSemesters = asyncHandler(async (req, res) => {
  const semesters = await semesterRepo.getAll();
  res.json({ success: true, semesters });
});

export const createSemester = asyncHandler(async (req, res) => {
  const { name, academic_year, term, start_date, end_date, mentor_request_deadline } = req.body;
  if (!name || !academic_year || !term || !start_date || !end_date) throw new AppError('name, academic_year, term, start_date, end_date required.', 400);
  const id = await semesterRepo.create({ name, academic_year, term, start_date, end_date, mentor_request_deadline });
  res.status(201).json({ success: true, id });
});

export const updateSemester = asyncHandler(async (req, res) => {
  await semesterRepo.update(req.params.id, req.body);
  res.json({ success: true, message: 'Semester updated.' });
});

