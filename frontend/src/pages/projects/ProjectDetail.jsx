import { useState, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import toast from 'react-hot-toast';
import { GitBranch, ChevronLeft, Upload, MessageSquare, Eye, ExternalLink, Check, X, RotateCcw, FileText } from 'lucide-react';
import api from '../../services/api';
import { useAuth } from '../../context/AuthContext';
import {
  PageHeader, Card, Button, Badge, EmptyState, PageLoader, Tabs, Avatar,
  InfoRow, Modal, Textarea, Input, Alert, ConfirmDialog,
} from '../../components/ui/index.jsx';

const formatDate = (d) => d ? new Date(d).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' }) : '—';

export default function ProjectDetail() {
  const { id } = useParams();
  const { user } = useAuth();
  const navigate = useNavigate();
  const [project, setProject] = useState(null);
  const [loading, setLoading] = useState(true);
  const [tab, setTab] = useState('overview');
  const [progress, setProgress] = useState([]);
  const [progressLoading, setProgressLoading] = useState(false);
  const [evaluations, setEvaluations] = useState([]);

  // Topic actions
  const [topicModal, setTopicModal] = useState(null); // 'review' or 'revise'
  const [topicForm, setTopicForm] = useState({ title: '', description: '', domain: '', difficulty_level: '', mentor_note: '', action: '' });
  const [topicSubmitting, setTopicSubmitting] = useState(false);

  // Progress submission
  const [progressModal, setProgressModal] = useState(false);
  const [progressForm, setProgressForm] = useState({ summary: '', work_done: '', blockers: '', next_steps: '', week_number: '' });
  const [progressFiles, setProgressFiles] = useState([]);
  const [progressSubmitting, setProgressSubmitting] = useState(false);

  // Progress review (faculty)
  const [reviewModal, setReviewModal] = useState(null);
  const [reviewForm, setReviewForm] = useState({ status: 'reviewed', feedback: '' });
  const [reviewing, setReviewing] = useState(false);

  // GitHub
  const [githubModal, setGithubModal] = useState(false);
  const [githubUrl, setGithubUrl] = useState('');
  const [githubSaving, setGithubSaving] = useState(false);

  // Complete project
  const [completeConfirm, setCompleteConfirm] = useState(false);
  const [completing, setCompleting] = useState(false);

  useEffect(() => {
    fetchProject();
  }, [id]);

  useEffect(() => {
    if (tab === 'progress') fetchProgress();
    if (tab === 'evaluations') fetchEvaluations();
  }, [tab]);

  const fetchProject = async () => {
    setLoading(true);
    try {
      const { data } = await api.get(`/projects/${id}`);
      setProject(data.project);
      setGithubUrl(data.project.github_url || '');
    } catch (err) {
      toast.error('Failed to load project');
      navigate('/projects');
    } finally {
      setLoading(false);
    }
  };

  const fetchProgress = async () => {
    setProgressLoading(true);
    try {
      const { data } = await api.get(`/projects/${id}/progress`);
      setProgress(data.updates ?? data.progress ?? []);
    } catch {}
    setProgressLoading(false);
  };

  const fetchEvaluations = async () => {
    try {
      const { data } = await api.get(`/projects/${id}/evaluations`);
      setEvaluations(data.evaluations ?? []);
    } catch {}
  };

  const submitProgress = async (e) => {
    e.preventDefault();
    if (!progressForm.summary.trim()) { toast.error('Summary is required'); return; }
    setProgressSubmitting(true);
    try {
      const fd = new FormData();
      Object.entries(progressForm).forEach(([k, v]) => v && fd.append(k, v));
      progressFiles.forEach(f => fd.append('files', f));
      await api.post(`/projects/${id}/progress`, fd, { headers: { 'Content-Type': 'multipart/form-data' } });
      toast.success('Progress update submitted!');
      setProgressModal(false);
      setProgressForm({ summary: '', work_done: '', blockers: '', next_steps: '', week_number: '' });
      setProgressFiles([]);
      fetchProgress();
    } catch (err) {
      toast.error(err.response?.data?.message ?? 'Failed to submit progress');
    } finally {
      setProgressSubmitting(false);
    }
  };

  const reviewProgress = async () => {
    if (!reviewModal) return;
    setReviewing(true);
    try {
      await api.patch(`/projects/${id}/progress/${reviewModal.id}/review`, reviewForm);
      toast.success('Review saved!');
      setReviewModal(null);
      fetchProgress();
    } catch (err) {
      toast.error(err.response?.data?.message ?? 'Failed to save review');
    } finally {
      setReviewing(false);
    }
  };

  const handleTopicAction = async (e) => {
    e.preventDefault();
    setTopicSubmitting(true);
    try {
      if (topicModal === 'review') {
        await api.patch(`/projects/${id}/topic`, {
          action: topicForm.action,
          mentor_note: topicForm.mentor_note,
        });
        toast.success(`Topic ${topicForm.action === 'approved' ? 'approved' : topicForm.action === 'rejected' ? 'rejected' : 'modification requested'}`);
      } else if (topicModal === 'revise') {
        await api.patch(`/projects/${id}/topic`, {
          title: topicForm.title,
          description: topicForm.description,
          domain: topicForm.domain,
          difficulty_level: topicForm.difficulty_level,
        });
        toast.success('Revised topic submitted!');
      }
      setTopicModal(null);
      fetchProject();
    } catch (err) {
      toast.error(err.response?.data?.message ?? 'Failed');
    } finally {
      setTopicSubmitting(false);
    }
  };

  const saveGithub = async () => {
    setGithubSaving(true);
    try {
      await api.patch(`/projects/${id}/github`, { github_url: githubUrl });
      toast.success('GitHub URL saved!');
      setGithubModal(false);
      fetchProject();
    } catch (err) {
      toast.error('Failed to save GitHub URL');
    } finally {
      setGithubSaving(false);
    }
  };

  const completeProject = async () => {
    setCompleting(true);
    try {
      await api.patch(`/projects/${id}/status`, { status: 'completed' });
      toast.success('Project marked as completed!');
      setCompleteConfirm(false);
      fetchProject();
    } catch (err) {
      toast.error(err.response?.data?.message ?? 'Failed');
    } finally {
      setCompleting(false);
    }
  };

  if (loading) return <PageLoader />;
  if (!project) return null;

  const isMentor = user.role === 'faculty' && project.mentor_id === user.id;
  const isStudent = user.role === 'student';
  const isCoordinator = user.role === 'coordinator';

  const activeSem = (project.semesters ?? []).find(s => s.status === 'active');

  const tabs = [
    { id: 'overview', label: 'Overview' },
    { id: 'progress', label: 'Progress' },
    { id: 'evaluations', label: 'Evaluations' },
  ];

  const getStatusActionBadgeColor = (s) => {
    if (s === 'proposed') return 'bg-amber-50 border-amber-200 text-amber-800';
    if (s === 'approved') return 'bg-green-50 border-green-200 text-green-800';
    if (s === 'modification_requested') return 'bg-orange-50 border-orange-200 text-orange-800';
    return 'bg-slate-50 border-slate-200 text-slate-700';
  };

  return (
    <div className="p-6 max-w-5xl mx-auto space-y-6">
      <div className="flex items-center gap-3">
        <button onClick={() => navigate('/projects')} className="p-1.5 hover:bg-slate-100 rounded-lg text-slate-500">
          <ChevronLeft size={18} />
        </button>
        <div className="flex-1">
          <h1 className="text-xl font-semibold text-slate-900">{project.title}</h1>
          <div className="flex items-center gap-3 mt-1">
            <Badge status={project.overall_status || 'active'}>{project.overall_status || 'active'}</Badge>
            <Badge status={project.topic_status || 'pending'}>{(project.topic_status || 'pending').replace(/_/g, ' ')}</Badge>
            {project.domain && <span className="text-sm text-slate-500">{project.domain}</span>}
          </div>
        </div>
        <div className="flex gap-2">
          {project.github_url ? (
            <a href={project.github_url} target="_blank" rel="noopener noreferrer">
              <Button variant="secondary" size="sm"><GitBranch size={15} /> GitHub</Button>
            </a>
          ) : (isStudent || isMentor) && (
            <Button variant="secondary" size="sm" onClick={() => setGithubModal(true)}>
              <GitBranch size={15} /> Set GitHub
            </Button>
          )}
          {isCoordinator && project.overall_status === 'active' && (
            <Button variant="danger" size="sm" onClick={() => setCompleteConfirm(true)}>Mark Complete</Button>
          )}
        </div>
      </div>

      {/* Topic Review Bar (faculty) */}
      {isMentor && project.topic_status === 'proposed' && (
        <div className={`flex items-center justify-between p-4 border rounded-lg ${getStatusActionBadgeColor('proposed')}`}>
          <div>
            <p className="text-sm font-medium">Topic Pending Review</p>
            <p className="text-xs mt-0.5">Students submitted a project topic for your review.</p>
          </div>
          <div className="flex gap-2">
            <Button variant="success" size="sm" onClick={() => setTopicModal('review') || setTopicForm(f => ({ ...f, action: 'approved', mentor_note: '' }))}>
              <Check size={14} /> Approve
            </Button>
            <Button variant="secondary" size="sm" onClick={() => { setTopicModal('review'); setTopicForm(f => ({ ...f, action: 'modification_requested', mentor_note: '' })); }}>
              <RotateCcw size={14} /> Request Changes
            </Button>
            <Button variant="danger" size="sm" onClick={() => { setTopicModal('review'); setTopicForm(f => ({ ...f, action: 'rejected', mentor_note: '' })); }}>
              <X size={14} /> Reject
            </Button>
          </div>
        </div>
      )}

      {/* Revision needed bar (student) */}
      {isStudent && project.topic_status === 'modification_requested' && (
        <Alert type="warning">
          <div className="flex items-center justify-between">
            <span>Your mentor requested modifications to the project topic.</span>
            <Button variant="primary" size="sm" onClick={() => { setTopicModal('revise'); setTopicForm({ title: project.title, description: project.description, domain: project.domain, difficulty_level: project.difficulty_level || 'intermediate', mentor_note: '', action: '' }); }}>
              Revise Topic
            </Button>
          </div>
        </Alert>
      )}

      <Tabs tabs={tabs} active={tab} onChange={setTab} />

      {/* OVERVIEW TAB */}
      {tab === 'overview' && (
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          <Card className="md:col-span-2 space-y-4">
            <h2 className="font-semibold text-slate-900">Project Details</h2>
            <InfoRow label="Title" value={project.title} />
            <InfoRow label="Domain" value={project.domain} />
            <InfoRow label="Difficulty" value={<span className="capitalize">{project.difficulty_level || '—'}</span>} />
            <InfoRow label="Topic Status" value={<Badge status={project.topic_status}>{project.topic_status?.replace(/_/g, ' ')}</Badge>} />
            <InfoRow label="Overall Status" value={<Badge status={project.overall_status}>{project.overall_status}</Badge>} />
            {project.completed_at && <InfoRow label="Completed" value={formatDate(project.completed_at)} />}
            {project.github_url && (
              <InfoRow label="GitHub" value={
                <a href={project.github_url} target="_blank" rel="noopener" className="text-orange-600 hover:underline flex items-center gap-1 text-sm">
                  {project.github_url} <ExternalLink size={12} />
                </a>
              } />
            )}
            <div>
              <p className="text-sm font-medium text-slate-500 mb-2">Description</p>
              <p className="text-sm text-slate-700 leading-relaxed">{project.description || '—'}</p>
            </div>
          </Card>

          <div className="space-y-4">
            {/* Mentor */}
            <Card>
              <h3 className="text-sm font-semibold text-slate-700 mb-3">Mentor</h3>
              {project.mentor_id ? (
                <div className="flex items-center gap-3">
                  <Avatar name={`${project.mentor_first} ${project.mentor_last}`} />
                  <div>
                    <p className="text-sm font-medium">{project.mentor_first} {project.mentor_last}</p>
                    <p className="text-xs text-slate-400">{project.mentor_dept}</p>
                    <p className="text-xs text-slate-400">{project.mentor_email}</p>
                  </div>
                </div>
              ) : <p className="text-sm text-slate-400">No mentor assigned</p>}
            </Card>

            {/* Team */}
            <Card>
              <h3 className="text-sm font-semibold text-slate-700 mb-3">Team Members ({project.members?.length ?? 0})</h3>
              <div className="space-y-2">
                {(project.members ?? []).map(m => (
                  <div key={m.id} className="flex items-center gap-2">
                    <Avatar name={`${m.first_name} ${m.last_name}`} size="sm" />
                    <div>
                      <p className="text-sm font-medium">{m.first_name} {m.last_name}</p>
                      <p className="text-xs text-slate-400">{m.email}</p>
                    </div>
                  </div>
                ))}
              </div>
            </Card>

            {/* Semesters */}
            {(project.semesters ?? []).length > 0 && (
              <Card>
                <h3 className="text-sm font-semibold text-slate-700 mb-3">Semesters</h3>
                <div className="space-y-2">
                  {project.semesters.map(s => (
                    <div key={s.id} className="flex items-center justify-between">
                      <span className="text-sm">{s.semester_name}</span>
                      <Badge status={s.status}>{s.status}</Badge>
                    </div>
                  ))}
                </div>
              </Card>
            )}
          </div>
        </div>
      )}

      {/* PROGRESS TAB */}
      {tab === 'progress' && (
        <div className="space-y-4">
          {isStudent && project.overall_status === 'active' && (
            <div className="flex justify-end">
              <Button variant="primary" onClick={() => { setProgressModal(true); setProgressForm({ summary: '', work_done: '', blockers: '', next_steps: '', week_number: '' }); }}>
                <Upload size={15} /> Submit Progress Update
              </Button>
            </div>
          )}

          {progressLoading ? (
            <PageLoader />
          ) : progress.length === 0 ? (
            <EmptyState icon={FileText} title="No progress updates" description="Submit weekly progress updates to keep your mentor informed." />
          ) : (
            <div className="space-y-4">
              {progress.map(u => (
                <Card key={u.id}>
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex-1">
                      <div className="flex items-center gap-2 mb-2">
                        {u.week_number && <span className="text-xs font-medium bg-orange-50 text-orange-700 border border-orange-100 px-2 py-0.5 rounded-full">Week {u.week_number}</span>}
                        <Badge status={u.status || 'pending'}>{u.status || 'pending'}</Badge>
                        <span className="text-xs text-slate-400">{formatDate(u.created_at)}</span>
                      </div>
                      <p className="text-sm font-medium text-slate-900 mb-1">{u.summary}</p>
                      {u.work_done && <p className="text-sm text-slate-600 mt-2"><strong>Work done:</strong> {u.work_done}</p>}
                      {u.blockers && <p className="text-sm text-orange-600 mt-1"><strong>Blockers:</strong> {u.blockers}</p>}
                      {u.next_steps && <p className="text-sm text-slate-600 mt-1"><strong>Next steps:</strong> {u.next_steps}</p>}
                      {u.feedback && (
                        <div className="mt-3 p-3 bg-green-50 border border-green-200 rounded-lg">
                          <p className="text-xs font-medium text-green-700">Mentor Feedback</p>
                          <p className="text-sm text-green-900 mt-1">{u.feedback}</p>
                        </div>
                      )}
                      {(u.files ?? []).length > 0 && (
                        <div className="mt-3 flex flex-wrap gap-2">
                          {u.files.map((f, i) => (
                            <a
                              key={i}
                              href={`/api/files/${f.filename || f}`}
                              target="_blank"
                              rel="noopener"
                              className="flex items-center gap-1 text-xs text-orange-600 hover:underline bg-orange-50 px-2 py-1 rounded"
                            >
                              <FileText size={12} /> {f.original_name || f.filename || `File ${i + 1}`}
                            </a>
                          ))}
                        </div>
                      )}
                    </div>
                    {isMentor && u.status === 'pending' && (
                      <Button
                        variant="secondary"
                        size="sm"
                        onClick={() => { setReviewModal(u); setReviewForm({ status: 'reviewed', feedback: '' }); }}
                      >
                        <MessageSquare size={14} /> Review
                      </Button>
                    )}
                  </div>
                </Card>
              ))}
            </div>
          )}
        </div>
      )}

      {/* EVALUATIONS TAB */}
      {tab === 'evaluations' && (
        <div className="space-y-4">
          {evaluations.length === 0 ? (
            <EmptyState icon={Eye} title="No evaluations" description="Evaluation results will appear here when published." />
          ) : (
            evaluations.map(ev => (
              <Card key={ev.id}>
                <div className="flex items-center justify-between">
                  <div>
                    <h3 className="font-medium text-sm capitalize">{ev.stage} Evaluation — {ev.semester_name}</h3>
                    <div className="flex items-center gap-3 mt-1">
                      <Badge status={ev.status}>{ev.status?.replace(/_/g, ' ')}</Badge>
                      {ev.consolidated_score != null && (
                        <span className="text-sm font-semibold text-green-700">Score: {ev.consolidated_score}</span>
                      )}
                    </div>
                    {ev.published_at && <p className="text-xs text-slate-400 mt-1">Published: {formatDate(ev.published_at)}</p>}
                  </div>
                  <div className="text-right text-xs text-slate-400">
                    {ev.midterm_scheduled_at && ev.stage === 'midterm' && <p>Scheduled: {formatDate(ev.midterm_scheduled_at)}</p>}
                    {ev.endterm_scheduled_at && ev.stage === 'endterm' && <p>Scheduled: {formatDate(ev.endterm_scheduled_at)}</p>}
                    {ev.midterm_venue && ev.stage === 'midterm' && <p>Venue: {ev.midterm_venue}</p>}
                    {ev.endterm_venue && ev.stage === 'endterm' && <p>Venue: {ev.endterm_venue}</p>}
                  </div>
                </div>
              </Card>
            ))
          )}
        </div>
      )}

      {/* Submit Progress Modal */}
      <Modal open={progressModal} onClose={() => setProgressModal(false)} title="Submit Progress Update" maxWidth="max-w-xl">
        <form onSubmit={submitProgress} className="space-y-4">
          <div className="grid grid-cols-2 gap-3">
            <Input
              label="Week Number"
              type="number"
              min={1}
              value={progressForm.week_number}
              onChange={e => setProgressForm(f => ({ ...f, week_number: e.target.value }))}
              placeholder="e.g. 3"
            />
          </div>
          <Textarea
            label="Summary"
            required
            rows={3}
            value={progressForm.summary}
            onChange={e => setProgressForm(f => ({ ...f, summary: e.target.value }))}
            placeholder="Brief summary of this week's progress..."
          />
          <Textarea
            label="Work Done"
            rows={3}
            value={progressForm.work_done}
            onChange={e => setProgressForm(f => ({ ...f, work_done: e.target.value }))}
            placeholder="Detailed description of what was accomplished..."
          />
          <Textarea
            label="Blockers / Challenges"
            rows={2}
            value={progressForm.blockers}
            onChange={e => setProgressForm(f => ({ ...f, blockers: e.target.value }))}
            placeholder="Any issues or blockers faced..."
          />
          <Textarea
            label="Next Steps"
            rows={2}
            value={progressForm.next_steps}
            onChange={e => setProgressForm(f => ({ ...f, next_steps: e.target.value }))}
            placeholder="Plans for the next week..."
          />
          <div className="space-y-1">
            <label className="block text-sm font-medium text-slate-700">Attachments (max 5 files)</label>
            <input
              type="file"
              multiple
              accept=".pdf,.doc,.docx,.ppt,.pptx,.xls,.xlsx,.txt,.zip,.png,.jpg,.jpeg"
              onChange={e => setProgressFiles(Array.from(e.target.files))}
              className="block w-full text-sm text-slate-500 file:mr-3 file:py-1.5 file:px-3 file:rounded-lg file:border file:border-slate-200 file:text-sm file:font-medium file:bg-slate-50 file:text-slate-700 hover:file:bg-slate-100"
            />
          </div>
          <div className="flex justify-end gap-3">
            <Button variant="secondary" type="button" onClick={() => setProgressModal(false)}>Cancel</Button>
            <Button variant="primary" type="submit" loading={progressSubmitting}>Submit Update</Button>
          </div>
        </form>
      </Modal>

      {/* Review Modal (faculty) */}
      <Modal open={!!reviewModal} onClose={() => setReviewModal(null)} title="Review Progress Update">
        <div className="space-y-4">
          {reviewModal && (
            <div className="p-3 bg-slate-50 rounded-lg text-sm">
              <p className="font-medium mb-1">{reviewModal.summary}</p>
              {reviewModal.work_done && <p className="text-slate-600">{reviewModal.work_done}</p>}
            </div>
          )}
          <div className="space-y-1">
            <label className="block text-sm font-medium text-slate-700">Status</label>
            <select
              className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-orange-500"
              value={reviewForm.status}
              onChange={e => setReviewForm(f => ({ ...f, status: e.target.value }))}
            >
              <option value="reviewed">Reviewed — Approved</option>
              <option value="revision_requested">Revision Requested</option>
            </select>
          </div>
          <Textarea
            label="Feedback"
            rows={3}
            value={reviewForm.feedback}
            onChange={e => setReviewForm(f => ({ ...f, feedback: e.target.value }))}
            placeholder="Provide feedback for the students..."
          />
          <div className="flex justify-end gap-3">
            <Button variant="secondary" onClick={() => setReviewModal(null)}>Cancel</Button>
            <Button variant="primary" loading={reviewing} onClick={reviewProgress}>Save Review</Button>
          </div>
        </div>
      </Modal>

      {/* Topic Review Modal (faculty) */}
      <Modal open={topicModal === 'review'} onClose={() => setTopicModal(null)} title="Review Project Topic">
        <form onSubmit={handleTopicAction} className="space-y-4">
          <div className="p-3 bg-slate-50 rounded-lg text-sm space-y-1">
            <p className="font-medium">{project.title}</p>
            <p className="text-slate-600">{project.description}</p>
            <p className="text-slate-400">Domain: {project.domain}</p>
          </div>
          <div className="space-y-1">
            <label className="block text-sm font-medium text-slate-700">Decision</label>
            <div className="flex gap-3">
              {['approved', 'modification_requested', 'rejected'].map(a => (
                <label key={a} className={`flex-1 flex items-center justify-center gap-2 p-3 border rounded-lg cursor-pointer text-sm font-medium transition-colors ${topicForm.action === a ? 'border-orange-500 bg-orange-50 text-orange-700' : 'border-slate-200 hover:bg-slate-50'}`}>
                  <input type="radio" className="hidden" value={a} checked={topicForm.action === a} onChange={() => setTopicForm(f => ({ ...f, action: a }))} />
                  {a === 'approved' && <Check size={15} />}
                  {a === 'modification_requested' && <RotateCcw size={15} />}
                  {a === 'rejected' && <X size={15} />}
                  {a === 'approved' ? 'Approve' : a === 'modification_requested' ? 'Request Changes' : 'Reject'}
                </label>
              ))}
            </div>
          </div>
          <Textarea
            label="Note to students"
            rows={3}
            value={topicForm.mentor_note}
            onChange={e => setTopicForm(f => ({ ...f, mentor_note: e.target.value }))}
            placeholder="Provide feedback or reason..."
          />
          <div className="flex justify-end gap-3">
            <Button variant="secondary" type="button" onClick={() => setTopicModal(null)}>Cancel</Button>
            <Button variant="primary" type="submit" loading={topicSubmitting} disabled={!topicForm.action}>Submit Review</Button>
          </div>
        </form>
      </Modal>

      {/* Topic Revise Modal (student) */}
      <Modal open={topicModal === 'revise'} onClose={() => setTopicModal(null)} title="Revise Project Topic" maxWidth="max-w-xl">
        <form onSubmit={handleTopicAction} className="space-y-4">
          <Input label="Project Title" required value={topicForm.title} onChange={e => setTopicForm(f => ({ ...f, title: e.target.value }))} />
          <Textarea label="Description" required rows={4} value={topicForm.description} onChange={e => setTopicForm(f => ({ ...f, description: e.target.value }))} />
          <div className="grid grid-cols-2 gap-4">
            <Input label="Domain" required value={topicForm.domain} onChange={e => setTopicForm(f => ({ ...f, domain: e.target.value }))} />
            <div className="space-y-1">
              <label className="block text-sm font-medium text-slate-700">Difficulty</label>
              <select className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-orange-500" value={topicForm.difficulty_level} onChange={e => setTopicForm(f => ({ ...f, difficulty_level: e.target.value }))}>
                <option value="beginner">Beginner</option>
                <option value="intermediate">Intermediate</option>
                <option value="advanced">Advanced</option>
              </select>
            </div>
          </div>
          <div className="flex justify-end gap-3">
            <Button variant="secondary" type="button" onClick={() => setTopicModal(null)}>Cancel</Button>
            <Button variant="primary" type="submit" loading={topicSubmitting}>Submit Revised Topic</Button>
          </div>
        </form>
      </Modal>

      {/* GitHub Modal */}
      <Modal open={githubModal} onClose={() => setGithubModal(false)} title="Set GitHub Repository URL">
        <div className="space-y-4">
          <Input
            label="GitHub URL"
            value={githubUrl}
            onChange={e => setGithubUrl(e.target.value)}
            placeholder="https://github.com/org/repo"
            type="url"
          />
          <div className="flex justify-end gap-3">
            <Button variant="secondary" onClick={() => setGithubModal(false)}>Cancel</Button>
            <Button variant="primary" loading={githubSaving} onClick={saveGithub}>Save</Button>
          </div>
        </div>
      </Modal>

      {/* Complete Confirm */}
      <ConfirmDialog
        open={completeConfirm}
        onClose={() => setCompleteConfirm(false)}
        onConfirm={completeProject}
        title="Mark Project as Completed"
        message="Are you sure you want to mark this project as completed? This will update the project status to completed."
        confirmText="Mark Complete"
        variant="primary"
        loading={completing}
      />
    </div>
  );
}

