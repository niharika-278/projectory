import { query, getConnection } from '../config/db.js';

export const userRepo = {
  async findByEmail(email) {
    const rows = await query('SELECT * FROM users WHERE email = ?', [email]);
    return rows[0] || null;
  },

  async findById(id) {
    const rows = await query('SELECT id, email, first_name, last_name, role, status, avatar_url, created_at FROM users WHERE id = ?', [id]);
    return rows[0] || null;
  },

  async create({ email, first_name, last_name, role }) {
    const result = await query(
      'INSERT INTO users (email, first_name, last_name, role, status) VALUES (?, ?, ?, ?, ?)',
      [email, first_name, last_name, role, 'pending']
    );
    return result.insertId;
  },

  async activate(id, password_hash) {
    await query('UPDATE users SET password_hash = ?, status = ? WHERE id = ?', [password_hash, 'active', id]);
  },

  async updateStatus(id, status) {
    await query('UPDATE users SET status = ? WHERE id = ?', [status, id]);
  },

  async update(id, fields) {
    const allowed = ['first_name', 'last_name', 'avatar_url'];
    const sets = [];
    const vals = [];
    for (const [k, v] of Object.entries(fields)) {
      if (allowed.includes(k)) { sets.push(`${k} = ?`); vals.push(v); }
    }
    if (!sets.length) return;
    vals.push(id);
    await query(`UPDATE users SET ${sets.join(', ')} WHERE id = ?`, vals);
  },

  async listByRole(role, { page = 1, limit = 20, search = '' } = {}) {
    const offset = (page - 1) * limit;
    const like = `%${search}%`;
    const rows = await query(
      `SELECT id, email, first_name, last_name, role, status, created_at
       FROM users WHERE role = ? AND (first_name LIKE ? OR last_name LIKE ? OR email LIKE ?)
       ORDER BY last_name, first_name LIMIT ? OFFSET ?`,
      [role, like, like, like, limit, offset]
    );
    const [{ total }] = await query(
      `SELECT COUNT(*) as total FROM users WHERE role = ? AND (first_name LIKE ? OR last_name LIKE ? OR email LIKE ?)`,
      [role, like, like, like]
    );
    return { rows, total };
  },

  async searchStudents(search, excludeIds = []) {
    const like = `%${search}%`;
    let sql = `SELECT u.id, u.first_name, u.last_name, u.email, sp.enrollment_no, sp.department, sp.program
               FROM users u
               LEFT JOIN student_profiles sp ON sp.user_id = u.id
               WHERE u.role = 'student' AND u.status = 'active'
               AND (u.first_name LIKE ? OR u.last_name LIKE ? OR u.email LIKE ? OR sp.enrollment_no LIKE ?)`;
    const params = [like, like, like, like];
    if (excludeIds.length) {
      sql += ` AND u.id NOT IN (${excludeIds.map(() => '?').join(',')})`;
      params.push(...excludeIds);
    }
    sql += ' LIMIT 20';
    return query(sql, params);
  }
};

