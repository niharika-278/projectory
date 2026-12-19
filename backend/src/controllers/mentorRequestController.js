import { mentorRequestRepo } from '../repositories/mentorRequestRepo.js';
import { teamRepo } from '../repositories/teamRepo.js';
import { semesterRepo } from '../repositories/evaluationRepo.js';
import { notificationRepo } from '../repositories/notificationRepo.js';
import { asyncHandler, AppError } from '../middleware/errorHandler.js';
import { query } from '../config/db.js';

// POST /api/mentor-requests
export const createRequest = asyncHandler(async (req, res) => {
  const { faculty_id, proposed_title, proposed_desc, proposed_domain, difficulty_level, semester_id } = req.body;
  if (!faculty_id || !proposed_title || !proposed_desc || !proposed_domain) {
    throw new AppError('faculty_id, proposed_title, proposed_desc, proposed_domain required.', 400);
  }

  // Check student has no active project
  if (await teamRepo.hasActiveProject(req.user.id)) throw new AppError('You already have an active project.', 409);

  // Check no pending request
  if (await mentorRequestRepo.hasActivePendingRequest(req.user.id)) throw new AppError('You already have a pending mentorship request.', 409);

  // Get active semester if not provided
  let semId = semester_id;
  if (!semId) {
    const active = await semesterRepo.getActive();
    if (!active) throw new AppError('No active semester found.', 400);
    semId = active.id;
  }

  // Verify faculty exists and is available
  const faculty = await query("SELECT u.id FROM users u WHERE u.id = ? AND u.role = 'faculty' AND u.status = 'active'", [faculty_id]);
  if (!faculty.length) throw new AppError('Faculty not found or not available.', 404);

  // Get team if user has one
  const myTeam = await teamRepo.findByUserId(req.user.id);
  const teamId = myTeam ? myTeam.id : null;

  const reqId = await mentorRequestRepo.create({
    requester_id: req.user.id,
    team_id: teamId,
    faculty_id,
    semester_id: semId,
    proposed_title,
    proposed_desc,
    proposed_domain,
    difficulty_level
  });

  // Notify faculty
  await notificationRepo.create({
    user_id: faculty_id,
    type: 'mentor_request_received',
    title: 'New Mentorship Request',
    message: `${req.user.first_name} ${req.user.last_name}${myTeam ? ' (team)' : ''} has sent you a mentorship request.`,
    link: `/mentor-requests/${reqId}`,
    reference_type: 'mentor_request',
    reference_id: reqId
  });

  res.status(201).json({ success: true, message: 'Mentorship request submitted.', requestId: reqId });
});

// GET /api/mentor-requests/my — student sees their own requests
export const getMyRequests = asyncHandler(async (req, res) => {
  const requests = await mentorRequestRepo.getForUser(req.user.id);
  res.json({ success: true, requests });
});

// GET /api/mentor-requests/faculty — faculty sees requests addressed to them
export const getFacultyRequests = asyncHandler(async (req, res) => {
  const { status } = req.query;
  const requests = await mentorRequestRepo.getForFaculty(req.user.id, { status });
  res.json({ success: true, requests });
});

// GET /api/mentor-requests/:id
export const getRequest = asyncHandler(async (req, res) => {
  const req_data = await mentorRequestRepo.findById(req.params.id);
  if (!req_data) throw new AppError('Request not found.', 404);

  // Authorization
  if (req.user.role === 'student' && req_data.requester_id !== req.user.id) {
    // Check if user is in the team
    if (req_data.team_id) {
      const teamMembers = await query('SELECT user_id FROM team_members WHERE team_id = ?', [req_data.team_id]);
      if (!teamMembers.some(m => m.user_id === req.user.id)) throw new AppError('Access denied.', 403);
    } else {
      throw new AppError('Access denied.', 403);
    }
  }
  if (req.user.role === 'faculty' && req_data.faculty_id !== req.user.id) throw new AppError('Access denied.', 403);

  res.json({ success: true, request: req_data });
});

// POST /api/mentor-requests/:id/withdraw
export const withdrawRequest = asyncHandler(async (req, res) => {
  const req_data = await mentorRequestRepo.findById(req.params.id);
  if (!req_data) throw new AppError('Request not found.', 404);

  // Check ownership (requester or team member)
  let authorized = req_data.requester_id === req.user.id;
  if (!authorized && req_data.team_id) {
    const members = await query('SELECT user_id FROM team_members WHERE team_id = ?', [req_data.team_id]);
    authorized = members.some(m => m.user_id === req.user.id);
  }
  if (!authorized) throw new AppError('Access denied.', 403);
  if (req_data.status !== 'pending') throw new AppError('Request is not pending.', 409);

  await mentorRequestRepo.withdraw(req.params.id);
  res.json({ success: true, message: 'Request withdrawn.' });
});

// POST /api/mentor-requests/:id/approve — faculty
export const approveRequest = asyncHandler(async (req, res) => {
  const req_data = await mentorRequestRepo.findById(req.params.id);
  if (!req_data) throw new AppError('Request not found.', 404);
  if (req_data.faculty_id !== req.user.id) throw new AppError('Access denied.', 403);
  if (req_data.status !== 'pending') throw new AppError('Request is not pending.', 409);

  const result = await mentorRequestRepo.approve(req.params.id, {
    faculty_id: req.user.id,
    semester_id: req_data.semester_id
  });

  if (!result.success) return res.status(409).json({ success: false, message: result.message });

  // Notify students
  const studentsToNotify = [];
  if (req_data.team_id) {
    const members = await query('SELECT user_id FROM team_members WHERE team_id = ?', [req_data.team_id]);
    members.forEach(m => studentsToNotify.push(m.user_id));
  } else {
    studentsToNotify.push(req_data.requester_id);
  }

  await notificationRepo.createMany(studentsToNotify.map(uid => ({
    user_id: uid,
    type: 'mentor_request_approved',
    title: 'Mentorship Request Approved',
    message: `Dr. ${req.user.last_name} approved your mentorship request. Your project has been created!`,
    link: `/projects/${result.projectId}`,
    reference_type: 'project',
    reference_id: result.projectId
  })));

  res.json({ success: true, message: 'Request approved. Project created.', projectId: result.projectId });
});

// POST /api/mentor-requests/:id/reject — faculty
export const rejectRequest = asyncHandler(async (req, res) => {
  const { note } = req.body;
  const req_data = await mentorRequestRepo.findById(req.params.id);
  if (!req_data) throw new AppError('Request not found.', 404);
  if (req_data.faculty_id !== req.user.id) throw new AppError('Access denied.', 403);
  if (req_data.status !== 'pending') throw new AppError('Request is not pending.', 409);

  await mentorRequestRepo.reject(req.params.id, note);

  const studentsToNotify = [];
  if (req_data.team_id) {
    const members = await query('SELECT user_id FROM team_members WHERE team_id = ?', [req_data.team_id]);
    members.forEach(m => studentsToNotify.push(m.user_id));
  } else {
    studentsToNotify.push(req_data.requester_id);
  }

  await notificationRepo.createMany(studentsToNotify.map(uid => ({
    user_id: uid,
    type: 'mentor_request_rejected',
    title: 'Mentorship Request Rejected',
    message: `Dr. ${req.user.last_name} has rejected your mentorship request${note ? ': ' + note.substring(0, 100) : '.'}`,
    link: '/mentor-requests',
    reference_type: 'mentor_request',
    reference_id: parseInt(req.params.id)
  })));

  res.json({ success: true, message: 'Request rejected.' });
});

// GET /api/mentor-requests — coordinator view all
export const getAllRequests = asyncHandler(async (req, res) => {
  const { page = 1, limit = 20, status = '' } = req.query;
  const result = await mentorRequestRepo.getAll({ page: parseInt(page), limit: parseInt(limit), status });
  res.json({ success: true, ...result });
});

