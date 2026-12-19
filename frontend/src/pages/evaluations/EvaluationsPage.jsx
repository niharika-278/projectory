import { useState, useEffect } from 'react';
import toast from 'react-hot-toast';
import { Award, ClipboardCheck } from 'lucide-react';
import api from '../../services/api';
import {
  PageHeader, Card, Button, Badge, Table, Th, Td, Avatar,
  EmptyState, PageLoader, StatCard, Modal, Input, Textarea, Alert,
} from '../../components/ui/index.jsx';

const formatDate = (d) => d ? new Date(d).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' }) : '—';
const formatDT = (d) => d ? new Date(d).toLocaleString('en-IN', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }) : '—';

function SubmitMarksModal({ evalId, projectId, projectSemesterId, stage, onClose, onSuccess }) {
  const [loading, setLoading] = useState(true);
  const [criteria, setCriteria] = useState([]);
  const [scores, setScores] = useState({});
  const [feedbacks, setFeedbacks] = useState({});
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    loadData();
  }, [evalId]);

  const loadData = async () => {
    setLoading(true);
    try {
      // Get project to find semester
      const projRes = await api.get(`/projects/${projectId}`);
      const proj = projRes.data.project;
      const ps = proj.semesters?.find(s => s.id === projectSemesterId || s.id === parseInt(projectSemesterId));
      const semId = ps?.semester_id;

      const [critRes, scoresRes] = await Promise.allSettled([
        semId ? api.get(`/semesters/${semId}/criteria`, { params: { stage } }) : Promise.resolve({ data: { criteria: [] } }),
        api.get(`/evaluations/${evalId}/scores`),
      ]);

      let crit = [];
      if (critRes.status === 'fulfilled') crit = critRes.value.data.criteria ?? [];
      setCriteria(crit);

      if (scoresRes.status === 'fulfilled') {
        const existingScores = scoresRes.value.data.scores ?? [];
        const s = {}, f = {};
        existingScores.forEach(sc => {
          s[sc.criterion_id] = sc.marks_obtained;
          f[sc.criterion_id] = sc.feedback || '';
        });
        setScores(s);
        setFeedbacks(f);
      }
    } catch (err) {
      toast.error('Failed to load evaluation data');
    } finally {
      setLoading(false);
    }
  };

  const handleSubmit = async () => {
    if (criteria.length === 0) {
      toast.error('No criteria found for this evaluation');
      return;
    }
    for (const c of criteria) {
      if (scores[c.id] === undefined || scores[c.id] === '') {
        toast.error(`Please enter marks for "${c.name}"`);
        return;
      }
    }
    setSubmitting(true);
    try {
      await api.post(`/evaluations/${evalId}/scores`, {
        scores: criteria.map(c => ({
          criterion_id: c.id,
          marks_obtained: Number(scores[c.id]),
          feedback: feedbacks[c.id] || '',
        })),
      });
      toast.success('Marks submitted successfully!');
      onSuccess();
      onClose();
    } catch (err) {
      toast.error(err.response?.data?.message ?? 'Failed to submit marks');
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) return <PageLoader />;

  return (
    <div className="space-y-5">
      <div>
        <span className="text-sm font-medium text-slate-500 uppercase tracking-wide">{stage} Evaluation</span>
        {criteria.length === 0 && (
          <Alert type="warning" className="mt-3">
            No evaluation criteria have been defined for this semester's {stage}. Contact the coordinator.
          </Alert>
        )}
      </div>
      {criteria.map(c => (
        <div key={c.id} className="p-4 border border-slate-200 rounded-lg space-y-3">
          <div className="flex justify-between items-start">
            <div>
              <p className="font-medium text-sm text-slate-900">{c.name}</p>
              {c.description && <p className="text-xs text-slate-500 mt-0.5">{c.description}</p>}
            </div>
            <span className="text-xs text-slate-400">Max: {c.max_marks} · Weight: {c.weightage}%</span>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <Input
              label={`Marks (0–${c.max_marks})`}
              type="number"
              min={0}
              max={c.max_marks}
              value={scores[c.id] ?? ''}
              onChange={e => setScores(s => ({ ...s, [c.id]: e.target.value }))}
              required
            />
            <Textarea
              label="Feedback"
              rows={2}
              value={feedbacks[c.id] ?? ''}
              onChange={e => setFeedbacks(f => ({ ...f, [c.id]: e.target.value }))}
              placeholder="Optional feedback..."
            />
          </div>
        </div>
      ))}
      <div className="flex justify-end gap-3">
        <Button variant="secondary" onClick={onClose}>Cancel</Button>
        <Button variant="primary" loading={submitting} onClick={handleSubmit} disabled={criteria.length === 0}>
          Submit Marks
        </Button>
      </div>
    </div>
  );
}

export default function EvaluationsPage() {
  const [assignments, setAssignments] = useState([]);
  const [loading, setLoading] = useState(true);
  const [submitModal, setSubmitModal] = useState(null);

  useEffect(() => {
    fetchAssignments();
  }, []);

  const fetchAssignments = async () => {
    setLoading(true);
    try {
      const { data } = await api.get('/faculty/panels');
      setAssignments(data.assignments ?? []);
    } catch (err) {
      toast.error('Failed to load panel assignments');
    } finally {
      setLoading(false);
    }
  };

  const totalAssigned = assignments.length;
  const pendingSubmissions = assignments.filter(a =>
    ['scheduled', 'in_progress'].includes(a.midterm_status) ||
    ['scheduled', 'in_progress'].includes(a.endterm_status)
  ).length;
  const completed = assignments.filter(a =>
    a.midterm_status === 'published' && a.endterm_status === 'published'
  ).length;

  return (
    <div className="p-6 max-w-7xl mx-auto space-y-6">
      <PageHeader
        title="Evaluations"
        subtitle="Your evaluation panel assignments"
      />

      <div className="grid grid-cols-3 gap-4">
        <StatCard title="Total Assigned" value={totalAssigned} icon={Award} color="blue" />
        <StatCard title="Pending Submissions" value={pendingSubmissions} icon={ClipboardCheck} color="amber" />
        <StatCard title="Completed" value={completed} icon={Award} color="green" />
      </div>

      {loading ? (
        <PageLoader />
      ) : assignments.length === 0 ? (
        <EmptyState
          icon={Award}
          title="No panel assignments"
          description="You have not been assigned to any evaluation panels yet."
        />
      ) : (
        <Card className="p-0">
          <Table>
            <thead className="bg-slate-50 border-b border-slate-200">
              <tr>
                <Th>Project</Th>
                <Th>Semester</Th>
                <Th>Role</Th>
                <Th>Midterm</Th>
                <Th>Endterm</Th>
                <Th>Scheduled</Th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {assignments.map(a => (
                <tr key={a.panel_member_id} className="hover:bg-slate-50">
                  <Td>
                    <p className="font-medium text-sm">{a.project_title}</p>
                  </Td>
                  <Td><span className="text-sm text-slate-500">{a.semester_name}</span></Td>
                  <Td>
                    {a.is_mentor ? (
                      <Badge status="active">Mentor</Badge>
                    ) : (
                      <span className="text-sm text-slate-500">Panel Member</span>
                    )}
                  </Td>
                  <Td>
                    <div className="flex items-center gap-2">
                      <Badge status={a.midterm_status || 'pending'}>{a.midterm_status?.replace(/_/g, ' ') || 'pending'}</Badge>
                      {a.midterm_eval_id && ['scheduled', 'in_progress'].includes(a.midterm_status) && (
                        <Button
                          variant="primary"
                          size="sm"
                          onClick={() => setSubmitModal({
                            evalId: a.midterm_eval_id,
                            projectId: a.project_id,
                            projectSemesterId: a.project_semester_id,
                            stage: 'midterm',
                          })}
                        >
                          Submit
                        </Button>
                      )}
                      {a.midterm_status === 'published' && a.midterm_score != null && (
                        <span className="text-xs text-green-600 font-medium">Score: {a.midterm_score}</span>
                      )}
                    </div>
                  </Td>
                  <Td>
                    <div className="flex items-center gap-2">
                      <Badge status={a.endterm_status || 'pending'}>{a.endterm_status?.replace(/_/g, ' ') || 'pending'}</Badge>
                      {a.endterm_eval_id && ['scheduled', 'in_progress'].includes(a.endterm_status) && (
                        <Button
                          variant="primary"
                          size="sm"
                          onClick={() => setSubmitModal({
                            evalId: a.endterm_eval_id,
                            projectId: a.project_id,
                            projectSemesterId: a.project_semester_id,
                            stage: 'endterm',
                          })}
                        >
                          Submit
                        </Button>
                      )}
                    </div>
                  </Td>
                  <Td>
                    <div className="text-xs text-slate-500">
                      {a.midterm_scheduled_at && <p>Mid: {formatDT(a.midterm_scheduled_at)}</p>}
                      {a.endterm_scheduled_at && <p>End: {formatDT(a.endterm_scheduled_at)}</p>}
                      {!a.midterm_scheduled_at && !a.endterm_scheduled_at && '—'}
                    </div>
                  </Td>
                </tr>
              ))}
            </tbody>
          </Table>
        </Card>
      )}

      <Modal
        open={!!submitModal}
        onClose={() => setSubmitModal(null)}
        title="Submit Evaluation Marks"
        maxWidth="max-w-2xl"
      >
        {submitModal && (
          <SubmitMarksModal
            evalId={submitModal.evalId}
            projectId={submitModal.projectId}
            projectSemesterId={submitModal.projectSemesterId}
            stage={submitModal.stage}
            onClose={() => setSubmitModal(null)}
            onSuccess={fetchAssignments}
          />
        )}
      </Modal>
    </div>
  );
}

