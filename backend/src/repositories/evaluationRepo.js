import { query } from '../config/db.js';

export const evaluationRepo = {
  // Criteria
  async getCriteria(semesterId, stage = null) {
    let sql = 'SELECT * FROM evaluation_criteria WHERE semester_id = ?';
    const params = [semesterId];
    if (stage) { sql += ' AND stage = ?'; params.push(stage); }
    sql += ' ORDER BY stage, id';
    return query(sql, params);
  },

  async createCriterion({ semester_id, stage, name, description, max_marks, weightage }) {
    const result = await query(
      'INSERT INTO evaluation_criteria (semester_id, stage, name, description, max_marks, weightage) VALUES (?, ?, ?, ?, ?, ?)',
      [semester_id, stage, name, description || null, max_marks, weightage]
    );
    return result.insertId;
  },

  async deleteCriterion(id) {
    await query('DELETE FROM evaluation_criteria WHERE id = ?', [id]);
  },

  // Panels
  async createPanel({ project_semester_id, created_by }) {
    const result = await query(
      'INSERT INTO evaluation_panels (project_semester_id, created_by) VALUES (?, ?)',
      [project_semester_id, created_by]
    );
    return result.insertId;
  },

  async getPanelByProjectSemester(projectSemesterId) {
    const rows = await query('SELECT * FROM evaluation_panels WHERE project_semester_id = ?', [projectSemesterId]);
    if (!rows.length) return null;
    const panel = rows[0];
    panel.members = await query(
      `SELECT epm.*, u.first_name, u.last_name, u.email, fp.department, fp.designation
       FROM evaluation_panel_members epm
       JOIN users u ON u.id = epm.faculty_id
       LEFT JOIN faculty_profiles fp ON fp.user_id = epm.faculty_id
       WHERE epm.panel_id = ?`,
      [panel.id]
    );
    return panel;
  },

  async addPanelMember(panelId, facultyId, isMentor = false) {
    await query(
      'INSERT INTO evaluation_panel_members (panel_id, faculty_id, is_mentor) VALUES (?, ?, ?)',
      [panelId, facultyId, isMentor ? 1 : 0]
    );
  },

  async removePanelMember(panelId, facultyId) {
    await query('DELETE FROM evaluation_panel_members WHERE panel_id = ? AND faculty_id = ?', [panelId, facultyId]);
  },

  async schedulePanelEval(panelId, { midterm_scheduled_at, endterm_scheduled_at, midterm_venue, endterm_venue }) {
    await query(
      'UPDATE evaluation_panels SET midterm_scheduled_at = ?, endterm_scheduled_at = ?, midterm_venue = ?, endterm_venue = ? WHERE id = ?',
      [midterm_scheduled_at || null, endterm_scheduled_at || null, midterm_venue || null, endterm_venue || null, panelId]
    );
  },

  // Evaluations
  async createEvaluation({ project_semester_id, panel_id, stage }) {
    const result = await query(
      "INSERT INTO evaluations (project_semester_id, panel_id, stage, status) VALUES (?, ?, ?, 'scheduled')",
      [project_semester_id, panel_id, stage]
    );
    return result.insertId;
  },

  async getEvaluation(projectSemesterId, stage) {
    const rows = await query(
      'SELECT * FROM evaluations WHERE project_semester_id = ? AND stage = ?',
      [projectSemesterId, stage]
    );
    return rows[0] || null;
  },

  async getEvaluationById(id) {
    const rows = await query('SELECT * FROM evaluations WHERE id = ?', [id]);
    return rows[0] || null;
  },

  // Scores
  async submitScore({ evaluation_id, panel_member_id, criterion_id, marks_obtained, feedback }) {
    await query(
      `INSERT INTO evaluation_scores (evaluation_id, panel_member_id, criterion_id, marks_obtained, feedback)
       VALUES (?, ?, ?, ?, ?)
       ON DUPLICATE KEY UPDATE marks_obtained = VALUES(marks_obtained), feedback = VALUES(feedback), submitted_at = NOW()`,
      [evaluation_id, panel_member_id, criterion_id, marks_obtained, feedback || null]
    );
  },

  async getScoresByMember(evaluationId, panelMemberId) {
    return query(
      `SELECT es.*, ec.name as criterion_name, ec.max_marks, ec.weightage
       FROM evaluation_scores es
       JOIN evaluation_criteria ec ON ec.id = es.criterion_id
       WHERE es.evaluation_id = ? AND es.panel_member_id = ?`,
      [evaluationId, panelMemberId]
    );
  },

  async getAllScores(evaluationId) {
    return query(
      `SELECT es.*, ec.name as criterion_name, ec.max_marks, ec.weightage,
              u.first_name, u.last_name, epm.is_mentor
       FROM evaluation_scores es
       JOIN evaluation_criteria ec ON ec.id = es.criterion_id
       JOIN evaluation_panel_members epm ON epm.id = es.panel_member_id
       JOIN users u ON u.id = epm.faculty_id
       WHERE es.evaluation_id = ?
       ORDER BY epm.id, ec.id`,
      [evaluationId]
    );
  },

  async getPanelMemberForUser(panelId, userId) {
    const rows = await query(
      'SELECT * FROM evaluation_panel_members WHERE panel_id = ? AND faculty_id = ?',
      [panelId, userId]
    );
    return rows[0] || null;
  },

  async hasAllMembersSubmitted(evaluationId, panelId) {
    // Check if every panel member has submitted scores for every criterion in this evaluation
    const [{ member_count }] = await query(
      'SELECT COUNT(*) as member_count FROM evaluation_panel_members WHERE panel_id = ?', [panelId]
    );
    const [{ criterion_count }] = await query(
      `SELECT COUNT(*) as criterion_count FROM evaluation_criteria ec
       JOIN evaluations e ON e.id = ? AND ec.semester_id = (SELECT semester_id FROM project_semesters ps WHERE ps.id = e.project_semester_id) AND ec.stage = e.stage
       WHERE e.id = ?`,
      [evaluationId, evaluationId]
    );
    const [{ submitted_count }] = await query(
      `SELECT COUNT(DISTINCT panel_member_id) as submitted_count
       FROM evaluation_scores WHERE evaluation_id = ?`,
      [evaluationId]
    );
    // A member has submitted if they have scores for all criteria
    const memberScoreCounts = await query(
      `SELECT panel_member_id, COUNT(*) as score_count FROM evaluation_scores WHERE evaluation_id = ? GROUP BY panel_member_id`,
      [evaluationId]
    );
    const allSubmitted = memberScoreCounts.length === member_count &&
      memberScoreCounts.every(m => m.score_count >= criterion_count);
    return { allSubmitted, member_count, criterion_count, submitted_count: memberScoreCounts.length };
  },

  async calculateAndSave(evaluationId) {
    const scores = await this.getAllScores(evaluationId);
    if (!scores.length) return null;

    // Group by panel_member_id, calculate weighted score per member
    const memberScores = {};
    for (const s of scores) {
      if (!memberScores[s.panel_member_id]) memberScores[s.panel_member_id] = { total: 0, totalWeight: 0 };
      const weighted = (s.marks_obtained / s.max_marks) * s.weightage;
      memberScores[s.panel_member_id].total += weighted;
      memberScores[s.panel_member_id].totalWeight += s.weightage;
    }
    const memberWeightedScores = Object.values(memberScores).map(m => m.total);
    const consolidated = memberWeightedScores.reduce((a, b) => a + b, 0) / memberWeightedScores.length;
    await query('UPDATE evaluations SET consolidated_score = ?, status = ? WHERE id = ?',
      [consolidated.toFixed(2), 'consolidating', evaluationId]);
    return consolidated;
  },

  async publish(evaluationId, publishedBy) {
    await query(
      "UPDATE evaluations SET status = 'published', published_at = NOW(), published_by = ? WHERE id = ?",
      [publishedBy, evaluationId]
    );
  },

  async getPublishedForProject(projectId) {
    return query(
      `SELECT e.*, s.name as semester_name, ep.midterm_scheduled_at, ep.endterm_scheduled_at
       FROM evaluations e
       JOIN project_semesters ps ON ps.id = e.project_semester_id
       JOIN semesters s ON s.id = ps.semester_id
       JOIN evaluation_panels ep ON ep.id = e.panel_id
       WHERE ps.project_id = ? AND e.status = 'published'
       ORDER BY ps.created_at, e.stage`,
      [projectId]
    );
  },

  async getPanelAssignmentsForFaculty(facultyId) {
    return query(
      `SELECT epm.id as panel_member_id, epm.is_mentor, ep.id as panel_id,
              p.id as project_id, p.title as project_title,
              ps.id as project_semester_id, s.name as semester_name,
              e_mid.id as midterm_eval_id, e_mid.status as midterm_status,
              e_end.id as endterm_eval_id, e_end.status as endterm_status,
              ep.midterm_scheduled_at, ep.endterm_scheduled_at
       FROM evaluation_panel_members epm
       JOIN evaluation_panels ep ON ep.id = epm.panel_id
       JOIN project_semesters ps ON ps.id = ep.project_semester_id
       JOIN projects p ON p.id = ps.project_id
       JOIN semesters s ON s.id = ps.semester_id
       LEFT JOIN evaluations e_mid ON e_mid.project_semester_id = ps.id AND e_mid.stage = 'midterm'
       LEFT JOIN evaluations e_end ON e_end.project_semester_id = ps.id AND e_end.stage = 'endterm'
       WHERE epm.faculty_id = ?
       ORDER BY ps.created_at DESC`,
      [facultyId]
    );
  }
};

export const semesterRepo = {
  async getAll() {
    return query('SELECT * FROM semesters ORDER BY start_date DESC');
  },
  async getActive() {
    const rows = await query("SELECT * FROM semesters WHERE status = 'active' LIMIT 1");
    return rows[0] || null;
  },
  async findById(id) {
    const rows = await query('SELECT * FROM semesters WHERE id = ?', [id]);
    return rows[0] || null;
  },
  async create({ name, academic_year, term, start_date, end_date, mentor_request_deadline }) {
    const result = await query(
      'INSERT INTO semesters (name, academic_year, term, start_date, end_date, mentor_request_deadline, status) VALUES (?, ?, ?, ?, ?, ?, ?)',
      [name, academic_year, term, start_date, end_date, mentor_request_deadline || null, 'upcoming']
    );
    return result.insertId;
  },
  async update(id, fields) {
    const allowed = ['name', 'academic_year', 'term', 'start_date', 'end_date', 'mentor_request_deadline', 'status', 'progress_submission_day'];
    const sets = [], vals = [];
    for (const [k, v] of Object.entries(fields)) {
      if (allowed.includes(k)) { sets.push(`${k} = ?`); vals.push(v); }
    }
    if (!sets.length) return;
    vals.push(id);
    await query(`UPDATE semesters SET ${sets.join(', ')} WHERE id = ?`, vals);
  }
};

