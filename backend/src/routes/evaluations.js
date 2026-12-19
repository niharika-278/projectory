import { Router } from 'express';
import {
  getCriteria, createCriterion, deleteCriterion,
  createPanel, getPanel, scheduleEval,
  submitScores, getScores, publishResult, getEvalStatus,
  getProjectEvaluations, getFacultyPanels,
  getSemesters, createSemester, updateSemester
} from '../controllers/evaluationController.js';
import { authenticate, coordinatorOnly, facultyOrCoordinator } from '../middleware/auth.js';

const router = Router();

// Semesters
router.get('/semesters',              authenticate, getSemesters);
router.post('/semesters',             authenticate, coordinatorOnly, createSemester);
router.patch('/semesters/:id',        authenticate, coordinatorOnly, updateSemester);

// Criteria
router.get('/semesters/:semId/criteria',  authenticate, getCriteria);
router.post('/semesters/:semId/criteria', authenticate, coordinatorOnly, createCriterion);
router.delete('/criteria/:id',            authenticate, coordinatorOnly, deleteCriterion);

// Panels
router.post('/project-semesters/:psId/panel',  authenticate, coordinatorOnly, createPanel);
router.get('/project-semesters/:psId/panel',   authenticate, getPanel);
router.patch('/panels/:panelId/schedule',       authenticate, coordinatorOnly, scheduleEval);

// Faculty panels
router.get('/faculty/panels',         authenticate, facultyOrCoordinator, getFacultyPanels);

// Evaluations
router.post('/evaluations/:evalId/scores',   authenticate, facultyOrCoordinator, submitScores);
router.get('/evaluations/:evalId/scores',    authenticate, getScores);
router.get('/evaluations/:evalId/status',    authenticate, getEvalStatus);
router.post('/evaluations/:evalId/publish',  authenticate, coordinatorOnly, publishResult);

// Project evaluations
router.get('/projects/:id/evaluations', authenticate, getProjectEvaluations);

export default router;

