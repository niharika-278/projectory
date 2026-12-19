import { query } from '../config/db.js';

export const notificationRepo = {
  async create({ user_id, type, title, message, link, reference_type, reference_id }) {
    await query(
      'INSERT INTO notifications (user_id, type, title, message, link, reference_type, reference_id) VALUES (?, ?, ?, ?, ?, ?, ?)',
      [user_id, type, title, message, link || null, reference_type || null, reference_id || null]
    );
  },

  async createMany(notifications) {
    for (const n of notifications) {
      await this.create(n);
    }
  },

  async getForUser(userId, { page = 1, limit = 20 } = {}) {
    const offset = (page - 1) * limit;
    const rows = await query(
      'SELECT * FROM notifications WHERE user_id = ? ORDER BY created_at DESC LIMIT ? OFFSET ?',
      [userId, limit, offset]
    );
    const [{ total }] = await query('SELECT COUNT(*) as total FROM notifications WHERE user_id = ?', [userId]);
    const [{ unread }] = await query('SELECT COUNT(*) as unread FROM notifications WHERE user_id = ? AND is_read = 0', [userId]);
    return { rows, total, unread };
  },

  async markRead(id, userId) {
    await query('UPDATE notifications SET is_read = 1 WHERE id = ? AND user_id = ?', [id, userId]);
  },

  async markAllRead(userId) {
    await query('UPDATE notifications SET is_read = 1 WHERE user_id = ?', [userId]);
  },

  async getUnreadCount(userId) {
    const [{ count }] = await query('SELECT COUNT(*) as count FROM notifications WHERE user_id = ? AND is_read = 0', [userId]);
    return count;
  }
};

export const discussionRepo = {
  async create({ project_id, author_id, message, parent_id }) {
    const result = await query(
      'INSERT INTO project_discussions (project_id, author_id, message, parent_id) VALUES (?, ?, ?, ?)',
      [project_id, author_id, message, parent_id || null]
    );
    return result.insertId;
  },

  async getForProject(projectId) {
    return query(
      `SELECT pd.*, u.first_name, u.last_name, u.role
       FROM project_discussions pd
       JOIN users u ON u.id = pd.author_id
       WHERE pd.project_id = ?
       ORDER BY pd.created_at ASC`,
      [projectId]
    );
  }
};

export const completionRepo = {
  async confirm({ project_id, user_id, role, note }) {
    await query(
      'INSERT INTO completion_confirmations (project_id, user_id, role, note) VALUES (?, ?, ?, ?) ON DUPLICATE KEY UPDATE note = VALUES(note), confirmed_at = NOW()',
      [project_id, user_id, role, note || null]
    );
  },

  async getConfirmations(projectId) {
    return query(
      `SELECT cc.*, u.first_name, u.last_name, u.role as user_role
       FROM completion_confirmations cc
       JOIN users u ON u.id = cc.user_id
       WHERE cc.project_id = ?`,
      [projectId]
    );
  },

  async hasConfirmed(projectId, userId) {
    const rows = await query(
      'SELECT 1 FROM completion_confirmations WHERE project_id = ? AND user_id = ?',
      [projectId, userId]
    );
    return rows.length > 0;
  }
};

