import { query, getConnection } from '../config/db.js';

export const teamRepo = {
  async findByUserId(userId) {
    const rows = await query(
      `SELECT t.*, tm.user_id as member_user_id
       FROM teams t
       JOIN team_members tm ON tm.team_id = t.id
       WHERE tm.user_id = ? AND t.status IN ('forming','active','locked')`,
      [userId]
    );
    return rows[0] || null;
  },

  async findById(id) {
    const team = await query('SELECT * FROM teams WHERE id = ?', [id]);
    if (!team.length) return null;
    const members = await query(
      `SELECT u.id, u.first_name, u.last_name, u.email, sp.enrollment_no, sp.department
       FROM team_members tm
       JOIN users u ON u.id = tm.user_id
       LEFT JOIN student_profiles sp ON sp.user_id = u.id
       WHERE tm.team_id = ?`,
      [id]
    );
    return { ...team[0], members };
  },

  async create(name) {
    const result = await query('INSERT INTO teams (name, status) VALUES (?, ?)', [name, 'forming']);
    return result.insertId;
  },

  async addMember(teamId, userId) {
    await query('INSERT INTO team_members (team_id, user_id) VALUES (?, ?)', [teamId, userId]);
  },

  async memberCount(teamId) {
    const [{ count }] = await query('SELECT COUNT(*) as count FROM team_members WHERE team_id = ?', [teamId]);
    return count;
  },

  async lock(teamId) {
    await query("UPDATE teams SET status = 'locked' WHERE id = ?", [teamId]);
  },

  async updateStatus(teamId, status) {
    await query('UPDATE teams SET status = ? WHERE id = ?', [status, teamId]);
  },

  // Check if student already belongs to an active team
  async hasActiveTeam(userId) {
    const rows = await query(
      `SELECT t.id FROM teams t JOIN team_members tm ON tm.team_id = t.id
       WHERE tm.user_id = ? AND t.status IN ('forming','active','locked')`,
      [userId]
    );
    return rows.length > 0;
  },

  // Check if student has an active project (which would prevent new team/project)
  async hasActiveProject(userId) {
    const rows = await query(
      `SELECT p.id FROM projects p JOIN project_members pm ON pm.project_id = p.id
       WHERE pm.user_id = ? AND p.overall_status = 'active'`,
      [userId]
    );
    return rows.length > 0;
  }
};

export const invitationRepo = {
  async create({ inviter_id, invitee_id, team_id, message }) {
    const expires_at = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000); // 7 days
    const result = await query(
      'INSERT INTO team_invitations (inviter_id, invitee_id, team_id, message, expires_at) VALUES (?, ?, ?, ?, ?)',
      [inviter_id, invitee_id, team_id, message || null, expires_at]
    );
    return result.insertId;
  },

  async findPendingBetween(inviterId, inviteeId) {
    const rows = await query(
      `SELECT * FROM team_invitations WHERE inviter_id = ? AND invitee_id = ? AND status = 'pending'`,
      [inviterId, inviteeId]
    );
    return rows[0] || null;
  },

  async findById(id) {
    const rows = await query('SELECT * FROM team_invitations WHERE id = ?', [id]);
    return rows[0] || null;
  },

  async updateStatus(id, status) {
    await query('UPDATE team_invitations SET status = ?, responded_at = NOW() WHERE id = ?', [status, id]);
  },

  async getPendingForUser(userId) {
    return query(
      `SELECT ti.*, u.first_name as inviter_first, u.last_name as inviter_last, u.email as inviter_email,
              sp.enrollment_no, sp.department
       FROM team_invitations ti
       JOIN users u ON u.id = ti.inviter_id
       LEFT JOIN student_profiles sp ON sp.user_id = ti.inviter_id
       WHERE ti.invitee_id = ? AND ti.status = 'pending' AND ti.expires_at > NOW()`,
      [userId]
    );
  },

  async getSentByUser(userId) {
    return query(
      `SELECT ti.*, u.first_name as invitee_first, u.last_name as invitee_last, u.email as invitee_email
       FROM team_invitations ti
       JOIN users u ON u.id = ti.invitee_id
       WHERE ti.inviter_id = ?
       ORDER BY ti.created_at DESC`,
      [userId]
    );
  }
};

