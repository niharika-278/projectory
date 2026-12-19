import { query } from '../config/db.js';

export const facultyRepo = {
  async getProfile(userId) {
    const rows = await query(
      `SELECT fp.*, u.first_name, u.last_name, u.email, u.status,
              GROUP_CONCAT(DISTINCT fe.expertise ORDER BY fe.expertise SEPARATOR '||') as expertise_list
       FROM faculty_profiles fp
       JOIN users u ON u.id = fp.user_id
       LEFT JOIN faculty_expertise fe ON fe.faculty_id = fp.id
       WHERE fp.user_id = ?
       GROUP BY fp.id`,
      [userId]
    );
    if (!rows.length) return null;
    const fp = rows[0];
    fp.expertise = fp.expertise_list ? fp.expertise_list.split('||') : [];
    delete fp.expertise_list;
    return fp;
  },

  async getFacultyList({ page = 1, limit = 20, search = '', domain = '' } = {}) {
    const offset = (page - 1) * limit;
    const like = `%${search}%`;
    let where = `u.role = 'faculty' AND u.status = 'active'`;
    const params = [];
    if (search) {
      where += ` AND (u.first_name LIKE ? OR u.last_name LIKE ? OR fp.department LIKE ? OR fp.supervision_domains LIKE ?)`;
      params.push(like, like, like, like);
    }
    if (domain) {
      where += ` AND fp.supervision_domains LIKE ?`;
      params.push(`%${domain}%`);
    }
    const rows = await query(
      `SELECT fp.id, fp.user_id, fp.department, fp.designation, fp.supervision_domains,
              fp.max_supervision_slots, fp.is_available, fp.office_location,
              u.first_name, u.last_name, u.email,
              GROUP_CONCAT(DISTINCT fe.expertise ORDER BY fe.expertise SEPARATOR '||') as expertise_list,
              (SELECT COUNT(pm.user_id) FROM projects p JOIN project_members pm ON pm.project_id = p.id
               WHERE p.mentor_id = u.id AND p.overall_status = 'active') as current_load
       FROM faculty_profiles fp
       JOIN users u ON u.id = fp.user_id
       LEFT JOIN faculty_expertise fe ON fe.faculty_id = fp.id
       WHERE ${where}
       GROUP BY fp.id
       ORDER BY u.last_name, u.first_name
       LIMIT ? OFFSET ?`,
      [...params, limit, offset]
    );
    rows.forEach(r => {
      r.expertise = r.expertise_list ? r.expertise_list.split('||') : [];
      r.available_slots = Math.max(0, r.max_supervision_slots - r.current_load);
      delete r.expertise_list;
    });
    const [{ total }] = await query(
      `SELECT COUNT(DISTINCT fp.id) as total FROM faculty_profiles fp JOIN users u ON u.id = fp.user_id
       LEFT JOIN faculty_expertise fe ON fe.faculty_id = fp.id
       WHERE ${where}`,
      params
    );
    return { rows, total };
  },

  async upsertProfile(userId, { department, designation, research_interests, supervision_domains, max_supervision_slots, is_available, bio, phone, office_location, employee_id }) {
    const existing = await query('SELECT id FROM faculty_profiles WHERE user_id = ?', [userId]);
    if (existing.length) {
      await query(
        `UPDATE faculty_profiles SET department=?, designation=?, research_interests=?, supervision_domains=?,
         max_supervision_slots=?, is_available=?, bio=?, phone=?, office_location=? WHERE user_id=?`,
        [department, designation, research_interests, supervision_domains,
         max_supervision_slots || 10, is_available !== undefined ? is_available : 1,
         bio, phone, office_location, userId]
      );
      return existing[0].id;
    } else {
      const result = await query(
        `INSERT INTO faculty_profiles (user_id, employee_id, department, designation, research_interests, supervision_domains, max_supervision_slots, is_available, bio, phone, office_location)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [userId, employee_id, department, designation, research_interests, supervision_domains,
         max_supervision_slots || 10, is_available !== undefined ? is_available : 1,
         bio, phone, office_location]
      );
      return result.insertId;
    }
  },

  async setExpertise(facultyProfileId, expertiseList) {
    await query('DELETE FROM faculty_expertise WHERE faculty_id = ?', [facultyProfileId]);
    for (const exp of expertiseList) {
      if (exp.trim()) {
        await query('INSERT IGNORE INTO faculty_expertise (faculty_id, expertise) VALUES (?, ?)', [facultyProfileId, exp.trim()]);
      }
    }
  },

  async getSupervisionLoad(userId) {
    const rows = await query(
      `SELECT fp.max_supervision_slots,
              (SELECT COUNT(pm.user_id) FROM projects p JOIN project_members pm ON pm.project_id = p.id
               WHERE p.mentor_id = ? AND p.overall_status = 'active') as current_load
       FROM faculty_profiles fp WHERE fp.user_id = ?`,
      [userId, userId]
    );
    return rows[0] || { max_supervision_slots: 10, current_load: 0 };
  }
};

