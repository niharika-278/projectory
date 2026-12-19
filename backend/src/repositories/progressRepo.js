import { query } from '../config/db.js';

export const progressRepo = {
  async createUpdate({ project_id, project_semester_id, submitted_by, week_number }) {
    const result = await query(
      `INSERT INTO project_updates (project_id, project_semester_id, submitted_by, week_number, review_status)
       VALUES (?, ?, ?, ?, 'submitted')`,
      [project_id, project_semester_id, submitted_by, week_number]
    );
    return result.insertId;
  },

  async createVersion({ update_id, version_number, work_completed, work_in_progress, challenges, planned_next, github_url, submitted_by }) {
    const result = await query(
      `INSERT INTO project_update_versions (update_id, version_number, work_completed, work_in_progress, challenges, planned_next, github_url, submitted_by)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
      [update_id, version_number, work_completed, work_in_progress, challenges || null, planned_next || null, github_url || null, submitted_by]
    );
    return result.insertId;
  },

  async setCurrentVersion(updateId, versionId) {
    await query('UPDATE project_updates SET current_version_id = ? WHERE id = ?', [versionId, updateId]);
  },

  async setReviewStatus(updateId, status, mentor_feedback, reviewer_id) {
    await query(
      'UPDATE project_updates SET review_status = ?, mentor_feedback = ?, reviewed_by = ?, reviewed_at = NOW() WHERE id = ?',
      [status, mentor_feedback || null, reviewer_id, updateId]
    );
  },

  async getNextVersionNumber(updateId) {
    const rows = await query('SELECT MAX(version_number) as max_ver FROM project_update_versions WHERE update_id = ?', [updateId]);
    return (rows[0].max_ver || 0) + 1;
  },

  async getNextWeekNumber(projectSemesterId) {
    const rows = await query('SELECT MAX(week_number) as max_week FROM project_updates WHERE project_semester_id = ?', [projectSemesterId]);
    return (rows[0].max_week || 0) + 1;
  },

  async getUpdatesByProjectSemester(projectSemesterId) {
    return query(
      `SELECT pu.*, puv.work_completed, puv.work_in_progress, puv.challenges, puv.planned_next, puv.github_url,
              u.first_name as reviewer_first, u.last_name as reviewer_last
       FROM project_updates pu
       LEFT JOIN project_update_versions puv ON puv.id = pu.current_version_id
       LEFT JOIN users u ON u.id = pu.reviewed_by
       WHERE pu.project_semester_id = ?
       ORDER BY pu.week_number DESC`,
      [projectSemesterId]
    );
  },

  async getUpdateById(id) {
    const rows = await query(
      `SELECT pu.*, puv.work_completed, puv.work_in_progress, puv.challenges, puv.planned_next, puv.github_url,
              u_sub.first_name as submitter_first, u_sub.last_name as submitter_last,
              u_rev.first_name as reviewer_first, u_rev.last_name as reviewer_last
       FROM project_updates pu
       LEFT JOIN project_update_versions puv ON puv.id = pu.current_version_id
       LEFT JOIN users u_sub ON u_sub.id = pu.submitted_by
       LEFT JOIN users u_rev ON u_rev.id = pu.reviewed_by
       WHERE pu.id = ?`,
      [id]
    );
    if (!rows.length) return null;
    const update = rows[0];
    update.versions = await query(
      `SELECT puv.*, u.first_name, u.last_name FROM project_update_versions puv
       JOIN users u ON u.id = puv.submitted_by WHERE puv.update_id = ? ORDER BY puv.version_number ASC`,
      [id]
    );
    update.attachments = await query(
      `SELECT pua.* FROM project_update_attachments pua
       JOIN project_update_versions puv ON puv.id = pua.version_id
       WHERE puv.update_id = ? ORDER BY pua.created_at ASC`,
      [id]
    );
    return update;
  },

  async addAttachment(versionId, { original_name, stored_name, mime_type, file_size }) {
    const result = await query(
      'INSERT INTO project_update_attachments (version_id, original_name, stored_name, mime_type, file_size) VALUES (?, ?, ?, ?, ?)',
      [versionId, original_name, stored_name, mime_type, file_size]
    );
    return result.insertId;
  },

  async getAttachment(storedName) {
    const rows = await query(
      'SELECT * FROM project_update_attachments WHERE stored_name = ?',
      [storedName]
    );
    return rows[0] || null;
  },

  async getPendingForMentor(mentorId) {
    return query(
      `SELECT pu.id, pu.week_number, pu.review_status, pu.created_at,
              p.id as project_id, p.title as project_title,
              u.first_name, u.last_name
       FROM project_updates pu
       JOIN projects p ON p.id = pu.project_id
       JOIN users u ON u.id = pu.submitted_by
       WHERE p.mentor_id = ? AND pu.review_status IN ('submitted','under_review')
       ORDER BY pu.created_at ASC`,
      [mentorId]
    );
  }
};

