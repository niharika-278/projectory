import { query, getConnection } from '../config/db.js';

export const projectRepo = {
  async create({ title, description, domain, difficulty_level, mentor_id, team_id }, conn) {
    const db = conn || { execute: (sql, p) => query(sql, p) };
    const [result] = await (conn
      ? conn.execute('INSERT INTO projects (title, description, domain, difficulty_level, mentor_id, team_id, topic_status, overall_status) VALUES (?, ?, ?, ?, ?, ?, ?, ?)',
          [title, description, domain, difficulty_level || null, mentor_id, team_id || null, 'approved', 'active'])
      : query('INSERT INTO projects (title, description, domain, difficulty_level, mentor_id, team_id, topic_status, overall_status) VALUES (?, ?, ?, ?, ?, ?, ?, ?)',
          [title, description, domain, difficulty_level || null, mentor_id, team_id || null, 'approved', 'active']).then(r => [r])
    );
    return result ? result.insertId : db;
  },

  async addMember(projectId, userId, role = 'member', conn) {
    const sql = 'INSERT INTO project_members (project_id, user_id, role) VALUES (?, ?, ?)';
    if (conn) return conn.execute(sql, [projectId, userId, role]);
    return query(sql, [projectId, userId, role]);
  },

  async createSemester(projectId, semesterId, conn) {
    const sql = 'INSERT INTO project_semesters (project_id, semester_id, status, is_carried_forward) VALUES (?, ?, ?, ?)';
    if (conn) return conn.execute(sql, [projectId, semesterId, 'active', 0]);
    return query(sql, [projectId, semesterId, 'active', 0]);
  },

  async findById(id) {
    const rows = await query(
      `SELECT p.*,
              u.first_name as mentor_first, u.last_name as mentor_last, u.email as mentor_email,
              fp.department as mentor_dept, fp.designation as mentor_designation
       FROM projects p
       JOIN users u ON u.id = p.mentor_id
       LEFT JOIN faculty_profiles fp ON fp.user_id = p.mentor_id
       WHERE p.id = ?`,
      [id]
    );
    if (!rows.length) return null;
    const project = rows[0];
    project.members = await query(
      `SELECT u.id, u.first_name, u.last_name, u.email, pm.role, sp.enrollment_no, sp.department
       FROM project_members pm
       JOIN users u ON u.id = pm.user_id
       LEFT JOIN student_profiles sp ON sp.user_id = u.id
       WHERE pm.project_id = ?`,
      [id]
    );
    project.semesters = await query(
      `SELECT ps.*, s.name as semester_name, s.academic_year, s.term
       FROM project_semesters ps
       JOIN semesters s ON s.id = ps.semester_id
       WHERE ps.project_id = ?
       ORDER BY ps.created_at ASC`,
      [id]
    );
    return project;
  },

  async findByUserId(userId) {
    return query(
      `SELECT p.*, u.first_name as mentor_first, u.last_name as mentor_last
       FROM projects p
       JOIN project_members pm ON pm.project_id = p.id
       JOIN users u ON u.id = p.mentor_id
       WHERE pm.user_id = ?
       ORDER BY p.created_at DESC`,
      [userId]
    );
  },

  async findByMentorId(mentorId) {
    return query(
      `SELECT p.*, t.name as team_name
       FROM projects p
       LEFT JOIN teams t ON t.id = p.team_id
       WHERE p.mentor_id = ? AND p.overall_status != 'archived'
       ORDER BY p.created_at DESC`,
      [mentorId]
    );
  },

  async getActiveProjectForUser(userId) {
    const rows = await query(
      `SELECT p.id FROM projects p
       JOIN project_members pm ON pm.project_id = p.id
       WHERE pm.user_id = ? AND p.overall_status = 'active'
       LIMIT 1`,
      [userId]
    );
    return rows[0] || null;
  },

  async isProjectMember(projectId, userId) {
    const rows = await query(
      'SELECT 1 FROM project_members WHERE project_id = ? AND user_id = ?',
      [projectId, userId]
    );
    return rows.length > 0;
  },

  async updateStatus(id, status) {
    await query('UPDATE projects SET overall_status = ? WHERE id = ?', [status, id]);
  },

  async updateTopic(id, { title, description, domain, difficulty_level, topic_status }) {
    await query(
      'UPDATE projects SET title = ?, description = ?, domain = ?, difficulty_level = ?, topic_status = ? WHERE id = ?',
      [title, description, domain, difficulty_level || null, topic_status, id]
    );
  },

  async addTopicHistory(projectId, { title, description, domain, difficulty_level, status, mentor_note, submitted_by }) {
    const result = await query(
      'INSERT INTO project_topic_history (project_id, title, description, domain, difficulty_level, status, mentor_note, submitted_by) VALUES (?, ?, ?, ?, ?, ?, ?, ?)',
      [projectId, title, description, domain, difficulty_level || null, status, mentor_note || null, submitted_by]
    );
    return result.insertId;
  },

  async getTopicHistory(projectId) {
    return query(
      `SELECT pth.*, u.first_name, u.last_name FROM project_topic_history pth
       JOIN users u ON u.id = pth.submitted_by
       WHERE pth.project_id = ? ORDER BY pth.created_at ASC`,
      [projectId]
    );
  },

  async getProjectSemester(projectId, semesterId) {
    const rows = await query(
      'SELECT * FROM project_semesters WHERE project_id = ? AND semester_id = ?',
      [projectId, semesterId]
    );
    return rows[0] || null;
  },

  async getProjectSemesterById(id) {
    const rows = await query('SELECT * FROM project_semesters WHERE id = ?', [id]);
    return rows[0] || null;
  },

  async carryForward(projectId, newSemesterId) {
    const result = await query(
      'INSERT INTO project_semesters (project_id, semester_id, status, is_carried_forward) VALUES (?, ?, ?, ?)',
      [projectId, newSemesterId, 'active', 1]
    );
    return result.insertId;
  },

  async all({ page = 1, limit = 20, search = '', status = '' } = {}) {
    const offset = (page - 1) * limit;
    const like = `%${search}%`;
    let where = `(p.title LIKE ? OR u.first_name LIKE ? OR u.last_name LIKE ?)`;
    const params = [like, like, like];
    if (status) { where += ` AND p.overall_status = ?`; params.push(status); }
    const rows = await query(
      `SELECT p.id, p.title, p.domain, p.overall_status, p.topic_status, p.created_at,
              u.first_name as mentor_first, u.last_name as mentor_last
       FROM projects p JOIN users u ON u.id = p.mentor_id
       WHERE ${where} ORDER BY p.created_at DESC LIMIT ? OFFSET ?`,
      [...params, limit, offset]
    );
    const [{ total }] = await query(
      `SELECT COUNT(*) as total FROM projects p JOIN users u ON u.id = p.mentor_id WHERE ${where}`,
      params
    );
    return { rows, total };
  }
};

