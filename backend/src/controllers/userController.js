import bcrypt from 'bcrypt';
import { userRepo } from '../repositories/userRepo.js';
import { facultyRepo } from '../repositories/facultyRepo.js';
import { asyncHandler, AppError } from '../middleware/errorHandler.js';
import { query } from '../config/db.js';

const SALT_ROUNDS = 12;

// GET /api/users — coordinator only, list by role
export const listUsers = asyncHandler(async (req, res) => {
  const { role, page = 1, limit = 20, search = '' } = req.query;
  if (!role) throw new AppError('role query param required', 400);
  const result = await userRepo.listByRole(role, { page: parseInt(page), limit: parseInt(limit), search });
  res.json({ success: true, ...result });
});

// POST /api/users — coordinator creates user
export const createUser = asyncHandler(async (req, res) => {
  const { email, first_name, last_name, role, ...profileData } = req.body;
  if (!email || !first_name || !last_name || !role) throw new AppError('email, first_name, last_name, role required.', 400);
  if (!['student', 'faculty', 'coordinator'].includes(role)) throw new AppError('Invalid role.', 400);

  const existing = await userRepo.findByEmail(email.toLowerCase().trim());
  if (existing) throw new AppError('Email already in use.', 409);

  const userId = await userRepo.create({ email: email.toLowerCase().trim(), first_name, last_name, role });

  // Create profile based on role
  if (role === 'student') {
    const { enrollment_no, department, program, year_of_study, batch } = profileData;
    if (!enrollment_no || !department || !program || !year_of_study || !batch) {
      throw new AppError('Student profile fields required: enrollment_no, department, program, year_of_study, batch', 400);
    }
    await query(
      'INSERT INTO student_profiles (user_id, enrollment_no, department, program, year_of_study, batch) VALUES (?, ?, ?, ?, ?, ?)',
      [userId, enrollment_no, department, program, year_of_study, batch]
    );
  } else if (role === 'faculty') {
    const { employee_id, department, designation } = profileData;
    if (!employee_id || !department || !designation) throw new AppError('Faculty fields required: employee_id, department, designation', 400);
    await facultyRepo.upsertProfile(userId, { employee_id, department, designation, ...profileData });
  }

  res.status(201).json({ success: true, message: 'User created. They can now activate their account.', userId });
});

// GET /api/users/:id — get user details
export const getUser = asyncHandler(async (req, res) => {
  const userId = parseInt(req.params.id);
  // Authorization: users can view their own, coordinators can view anyone
  if (req.user.id !== userId && req.user.role !== 'coordinator' && !req.user.isCoordinator) {
    throw new AppError('Access denied.', 403);
  }
  const user = await userRepo.findById(userId);
  if (!user) throw new AppError('User not found.', 404);

  // Fetch profile
  let profile = null;
  if (user.role === 'student') {
    const rows = await query('SELECT * FROM student_profiles WHERE user_id = ?', [userId]);
    profile = rows[0] || null;
  } else if (user.role === 'faculty') {
    profile = await facultyRepo.getProfile(userId);
  }

  res.json({ success: true, user, profile });
});

// PATCH /api/users/:id — update profile
export const updateUser = asyncHandler(async (req, res) => {
  const userId = parseInt(req.params.id);
  if (req.user.id !== userId && req.user.role !== 'coordinator' && !req.user.isCoordinator) {
    throw new AppError('Access denied.', 403);
  }

  const { first_name, last_name, ...profileData } = req.body;
  if (first_name || last_name) await userRepo.update(userId, { first_name, last_name });

  const user = await userRepo.findById(userId);
  if (user.role === 'student') {
    const allowed = ['department', 'program', 'year_of_study', 'batch', 'bio', 'phone'];
    const sets = [], vals = [];
    for (const [k, v] of Object.entries(profileData)) {
      if (allowed.includes(k)) { sets.push(`${k} = ?`); vals.push(v); }
    }
    if (sets.length) {
      vals.push(userId);
      await query(`UPDATE student_profiles SET ${sets.join(', ')} WHERE user_id = ?`, vals);
    }
  } else if (user.role === 'faculty') {
    await facultyRepo.upsertProfile(userId, profileData);
    if (profileData.expertise && Array.isArray(profileData.expertise)) {
      const fp = await query('SELECT id FROM faculty_profiles WHERE user_id = ?', [userId]);
      if (fp.length) await facultyRepo.setExpertise(fp[0].id, profileData.expertise);
    }
  }

  res.json({ success: true, message: 'Profile updated.' });
});

// PATCH /api/users/:id/status — coordinator only
export const updateStatus = asyncHandler(async (req, res) => {
  const userId = parseInt(req.params.id);
  const { status } = req.body;
  if (!['active', 'inactive'].includes(status)) throw new AppError('Invalid status.', 400);
  await userRepo.updateStatus(userId, status);
  res.json({ success: true, message: 'User status updated.' });
});

// GET /api/users/search/students — student search
export const searchStudents = asyncHandler(async (req, res) => {
  const { q = '', search = '', exclude } = req.query;
  const searchTerm = search || q || '';
  const excludeIds = exclude ? exclude.split(',').map(Number) : [];
  if (!excludeIds.includes(req.user.id)) excludeIds.push(req.user.id);
  const results = await userRepo.searchStudents(searchTerm, excludeIds);
  res.json({ success: true, users: results, results });
});

// GET /api/dashboard — role-specific dashboard
export const getDashboard = asyncHandler(async (req, res) => {
  const userId = req.user.id;
  const role = req.user.role;

  if (role === 'coordinator' || req.user.isCoordinator) {
    const [students] = await query("SELECT COUNT(*) as c FROM users WHERE role = 'student' AND status = 'active'");
    const [faculty] = await query("SELECT COUNT(*) as c FROM users WHERE role = 'faculty' AND status = 'active'");
    const [activeSem] = await query("SELECT COUNT(*) as c FROM semesters WHERE status = 'active'");
    const [activeProjects] = await query("SELECT COUNT(*) as c FROM projects WHERE overall_status = 'active'");
    const [pendingRequests] = await query("SELECT COUNT(*) as c FROM mentor_requests WHERE status = 'pending'");
    const [pendingReviews] = await query("SELECT COUNT(*) as c FROM project_updates WHERE review_status IN ('submitted','under_review')");
    const [pendingEvals] = await query("SELECT COUNT(*) as c FROM evaluations WHERE status IN ('scheduled','in_progress','marks_pending')");
    const [publishedResults] = await query("SELECT COUNT(*) as c FROM evaluations WHERE status = 'published'");
    const [completedProjects] = await query("SELECT COUNT(*) as c FROM projects WHERE overall_status = 'completed'");
    return res.json({ success: true, dashboard: {
      students: students.c, faculty: faculty.c, active_semesters: activeSem.c,
      active_projects: activeProjects.c, pending_requests: pendingRequests.c,
      pending_reviews: pendingReviews.c, pending_evaluations: pendingEvals.c,
      published_results: publishedResults.c, completed_projects: completedProjects.c
    }});
  }

  if (role === 'faculty') {
    const projects = await query(
      `SELECT p.id, p.title, p.overall_status, COUNT(pm.user_id) as member_count
       FROM projects p JOIN project_members pm ON pm.project_id = p.id
       WHERE p.mentor_id = ? AND p.overall_status = 'active'
       GROUP BY p.id ORDER BY p.created_at DESC LIMIT 5`, [userId]);
    const pendingRequests = await query(
      "SELECT COUNT(*) as c FROM mentor_requests WHERE faculty_id = ? AND status = 'pending'", [userId]);
    const pendingReviews = await query(
      `SELECT COUNT(*) as c FROM project_updates pu JOIN projects p ON p.id = pu.project_id
       WHERE p.mentor_id = ? AND pu.review_status IN ('submitted','under_review')`, [userId]);
    const load = await query(
      `SELECT fp.max_supervision_slots,
              (SELECT COUNT(pm2.user_id) FROM projects p2 JOIN project_members pm2 ON pm2.project_id = p2.id
               WHERE p2.mentor_id = ? AND p2.overall_status = 'active') as current_load
       FROM faculty_profiles fp WHERE fp.user_id = ?`, [userId, userId]);
    return res.json({ success: true, dashboard: {
      active_projects: projects,
      pending_requests: pendingRequests[0].c,
      pending_reviews: pendingReviews[0].c,
      supervision: load[0] || { max_supervision_slots: 10, current_load: 0 }
    }});
  }

  if (role === 'student') {
    const projects = await query(
      `SELECT p.id, p.title, p.overall_status, p.topic_status,
              u.first_name as mentor_first, u.last_name as mentor_last
       FROM projects p JOIN project_members pm ON pm.project_id = p.id
       JOIN users u ON u.id = p.mentor_id
       WHERE pm.user_id = ? ORDER BY p.created_at DESC LIMIT 1`, [userId]);
    const pendingFeedback = await query(
      `SELECT COUNT(*) as c FROM project_updates pu JOIN projects p ON p.id = pu.project_id
       JOIN project_members pm ON pm.project_id = p.id
       WHERE pm.user_id = ? AND pu.review_status = 'revision_requested'`, [userId]);
    const activeSem = await query("SELECT * FROM semesters WHERE status = 'active' LIMIT 1");
    return res.json({ success: true, dashboard: {
      active_project: projects[0] || null,
      pending_feedback: pendingFeedback[0].c,
      current_semester: activeSem[0] || null
    }});
  }

  res.json({ success: true, dashboard: {} });
});

