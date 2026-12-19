import { query, getConnection } from '../config/db.js';

export const mentorRequestRepo = {
  async create({ requester_id, team_id, faculty_id, semester_id, proposed_title, proposed_desc, proposed_domain, difficulty_level }) {
    const result = await query(
      `INSERT INTO mentor_requests (requester_id, team_id, faculty_id, semester_id, proposed_title, proposed_desc, proposed_domain, difficulty_level, status)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'pending')`,
      [requester_id, team_id || null, faculty_id, semester_id, proposed_title, proposed_desc, proposed_domain, difficulty_level || null]
    );
    return result.insertId;
  },

  async findById(id) {
    const rows = await query(
      `SELECT mr.*,
              u_req.first_name as requester_first, u_req.last_name as requester_last,
              u_fac.first_name as faculty_first, u_fac.last_name as faculty_last,
              s.name as semester_name
       FROM mentor_requests mr
       JOIN users u_req ON u_req.id = mr.requester_id
       JOIN users u_fac ON u_fac.id = mr.faculty_id
       JOIN semesters s ON s.id = mr.semester_id
       WHERE mr.id = ?`,
      [id]
    );
    return rows[0] || null;
  },

  async hasActivePendingRequest(userId) {
    // Check if the user (or their team) has a pending request
    const rows = await query(
      `SELECT mr.id FROM mentor_requests mr
       LEFT JOIN team_members tm ON tm.team_id = mr.team_id
       WHERE (mr.requester_id = ? OR tm.user_id = ?) AND mr.status = 'pending'
       LIMIT 1`,
      [userId, userId]
    );
    return rows.length > 0;
  },

  async getForUser(userId) {
    return query(
      `SELECT mr.*,
              u_fac.first_name as faculty_first, u_fac.last_name as faculty_last, u_fac.email as faculty_email,
              fp.department as faculty_dept, fp.designation,
              s.name as semester_name
       FROM mentor_requests mr
       LEFT JOIN team_members tm ON tm.team_id = mr.team_id
       JOIN users u_fac ON u_fac.id = mr.faculty_id
       LEFT JOIN faculty_profiles fp ON fp.user_id = mr.faculty_id
       JOIN semesters s ON s.id = mr.semester_id
       WHERE mr.requester_id = ? OR tm.user_id = ?
       GROUP BY mr.id
       ORDER BY mr.created_at DESC`,
      [userId, userId]
    );
  },

  async getForFaculty(facultyId, { status = '' } = {}) {
    let where = 'WHERE mr.faculty_id = ?';
    const params = [facultyId];
    if (status) { where += ' AND mr.status = ?'; params.push(status); }
    return query(
      `SELECT mr.*,
              u_req.first_name as requester_first, u_req.last_name as requester_last, u_req.email as requester_email,
              sp.enrollment_no, sp.department,
              t.name as team_name, s.name as semester_name
       FROM mentor_requests mr
       JOIN users u_req ON u_req.id = mr.requester_id
       LEFT JOIN student_profiles sp ON sp.user_id = mr.requester_id
       LEFT JOIN teams t ON t.id = mr.team_id
       JOIN semesters s ON s.id = mr.semester_id
       ${where} ORDER BY mr.created_at DESC`,
      params
    );
  },

  async withdraw(id) {
    await query("UPDATE mentor_requests SET status = 'withdrawn', responded_at = NOW() WHERE id = ?", [id]);
  },

  // Transactional approval with capacity check
  async approve(id, { title, description, domain, difficulty_level, faculty_id, semester_id }) {
    const conn = await getConnection();
    try {
      await conn.beginTransaction();

      // Lock the faculty_profiles row to prevent concurrent approvals
      const [fpRows] = await conn.execute(
        'SELECT fp.id, fp.max_supervision_slots, fp.user_id FROM faculty_profiles fp WHERE fp.user_id = ? FOR UPDATE',
        [faculty_id]
      );
      if (!fpRows.length) throw new Error('Faculty profile not found.');
      const fp = fpRows[0];

      // Count current active student supervision load
      const [loadRows] = await conn.execute(
        `SELECT COUNT(pm.user_id) as load_count
         FROM projects p
         JOIN project_members pm ON pm.project_id = p.id
         WHERE p.mentor_id = ? AND p.overall_status = 'active'`,
        [faculty_id]
      );
      const currentLoad = loadRows[0].load_count;

      // Get this request's team size (1 for individual, 2 for team)
      const [reqRows] = await conn.execute('SELECT * FROM mentor_requests WHERE id = ?', [id]);
      if (!reqRows.length) throw new Error('Request not found.');
      const req = reqRows[0];

      let slotsCost = 1;
      if (req.team_id) {
        const [memberCount] = await conn.execute(
          'SELECT COUNT(*) as cnt FROM team_members WHERE team_id = ?', [req.team_id]
        );
        slotsCost = memberCount[0].cnt;
      }

      if (currentLoad + slotsCost > fp.max_supervision_slots) {
        await conn.rollback();
        return { success: false, message: `Faculty supervision capacity exceeded. Current: ${currentLoad}/${fp.max_supervision_slots}, needed: ${slotsCost} more slots.` };
      }

      // Create the project
      const [projResult] = await conn.execute(
        `INSERT INTO projects (title, description, domain, difficulty_level, mentor_id, team_id, topic_status, overall_status)
         VALUES (?, ?, ?, ?, ?, ?, 'approved', 'active')`,
        [title || req.proposed_title, description || req.proposed_desc, domain || req.proposed_domain,
         difficulty_level || req.difficulty_level, faculty_id, req.team_id || null]
      );
      const projectId = projResult.insertId;

      // Add project members
      if (req.team_id) {
        const [members] = await conn.execute('SELECT user_id FROM team_members WHERE team_id = ?', [req.team_id]);
        for (let i = 0; i < members.length; i++) {
          await conn.execute(
            'INSERT INTO project_members (project_id, user_id, role) VALUES (?, ?, ?)',
            [projectId, members[i].user_id, i === 0 ? 'lead' : 'member']
          );
        }
        // Lock the team
        await conn.execute("UPDATE teams SET status = 'locked' WHERE id = ?", [req.team_id]);
      } else {
        await conn.execute(
          "INSERT INTO project_members (project_id, user_id, role) VALUES (?, ?, 'lead')",
          [projectId, req.requester_id]
        );
      }

      // Create project semester entry for current active semester
      await conn.execute(
        'INSERT INTO project_semesters (project_id, semester_id, status) VALUES (?, ?, ?)',
        [projectId, semester_id, 'active']
      );

      // Record topic history
      await conn.execute(
        `INSERT INTO project_topic_history (project_id, title, description, domain, difficulty_level, status, submitted_by)
         VALUES (?, ?, ?, ?, ?, 'approved', ?)`,
        [projectId, req.proposed_title, req.proposed_desc, req.proposed_domain, req.difficulty_level, faculty_id]
      );

      // Update request status
      await conn.execute(
        "UPDATE mentor_requests SET status = 'approved', responded_at = NOW() WHERE id = ?",
        [id]
      );

      await conn.commit();
      return { success: true, projectId };
    } catch (err) {
      await conn.rollback();
      throw err;
    } finally {
      conn.release();
    }
  },

  async reject(id, faculty_note) {
    await query(
      "UPDATE mentor_requests SET status = 'rejected', faculty_note = ?, responded_at = NOW() WHERE id = ?",
      [faculty_note || null, id]
    );
  },

  async getAll({ page = 1, limit = 20, status = '' } = {}) {
    const offset = (page - 1) * limit;
    let where = '';
    const params = [];
    if (status) { where = 'WHERE mr.status = ?'; params.push(status); }
    const rows = await query(
      `SELECT mr.id, mr.proposed_title, mr.proposed_domain, mr.status, mr.created_at,
              u_req.first_name as requester_first, u_req.last_name as requester_last,
              u_fac.first_name as faculty_first, u_fac.last_name as faculty_last,
              s.name as semester_name, t.name as team_name
       FROM mentor_requests mr
       JOIN users u_req ON u_req.id = mr.requester_id
       JOIN users u_fac ON u_fac.id = mr.faculty_id
       JOIN semesters s ON s.id = mr.semester_id
       LEFT JOIN teams t ON t.id = mr.team_id
       ${where} ORDER BY mr.created_at DESC LIMIT ? OFFSET ?`,
      [...params, limit, offset]
    );
    const [{ total }] = await query(
      `SELECT COUNT(*) as total FROM mentor_requests mr ${where}`,
      params
    );
    return { rows, total };
  }
};

