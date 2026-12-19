import { useState, useEffect, useCallback } from 'react';
import toast from 'react-hot-toast';
import { Award, Users, AlertTriangle, Check } from 'lucide-react';
import api from '../../services/api';
import {
  PageHeader, Card, Button, Badge, Table, Th, Td, Avatar,
  EmptyState, PageLoader, Pagination, SearchInput, Modal, Input, Alert, ConfirmDialog,
} from '../../components/ui/index.jsx';

const formatDate = (d) => d ? new Date(d).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' }) : '—';
const formatDT = (d) => d ? new Date(d).toLocaleString('en-IN', { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' }) : '';

function ManagePanelModal({ project, onClose, onRefresh }) {
  const [loading, setLoading] = useState(true);
  const [projectDetail, setProjectDetail] = useState(null);
  const [panel, setPanel] = useState(null);
  const [evaluations, setEvaluations] = useState([]);
  const [psId, setPsId] = useState(null);
  const [allFaculty, setAllFaculty] = useState([]);
  const [facultySearch, setFacultySearch] = useState('');
  const [selectedFacultyIds, setSelectedFacultyIds] = useState([]);
  const [creating, setCreating] = useState(false);
  const [schedule, setSchedule] = useState({ midterm_scheduled_at: '', midterm_venue: '', endterm_scheduled_at: '', endterm_venue: '' });
  const [scheduling, setScheduling] = useState(false);
  const [publishConfirm, setPublishConfirm] = useState(null);
  const [publishing, setPublishing] = useState(false);

  useEffect(() => {
    loadAll();
  }, [project.id]);

  const loadAll = async () => {
    setLoading(true);
    try {
      const [projRes, facRes] = await Promise.allSettled([
        api.get(`/projects/${project.id}`),
        api.get('/faculty', { params: { limit: 100 } }),
      ]);

      if (projRes.status === 'fulfilled') {
        const proj = projRes.value.data.project;
        setProjectDetail(proj);
        const activeSem = (proj.semesters ?? []).find(s => s.status === 'active');
        if (activeSem) {
          setPsId(activeSem.id);
          // Load panel and evaluations
          const [panelRes, evalRes] = await Promise.allSettled([
            api.get(`/project-semesters/${activeSem.id}/panel`),
            api.get(`/projects/${project.id}/evaluations`),
          ]);
          if (panelRes.status === 'fulfilled') {
            setPanel(panelRes.value.data.panel);
            if (panelRes.value.data.panel) {
              const p = panelRes.value.data.panel;
              setSchedule({
                midterm_scheduled_at: p.midterm_scheduled_at ? new Date(p.midterm_scheduled_at).toISOString().slice(0, 16) : '',
                midterm_venue: p.midterm_venue || '',
                endterm_scheduled_at: p.endterm_scheduled_at ? new Date(p.endterm_scheduled_at).toISOString().slice(0, 16) : '',
                endterm_venue: p.endterm_venue || '',
              });
            }
          }
          if (evalRes.status === 'fulfilled') setEvaluations(evalRes.value.data.evaluations ?? []);
        }
      }
      if (facRes.status === 'fulfilled') setAllFaculty(facRes.value.data.rows ?? []);
    } catch {}
    setLoading(false);
  };

  const toggleFaculty = (id) => {
    setSelectedFacultyIds(prev =>
      prev.includes(id) ? prev.filter(x => x !== id) : [...prev, id]
    );
  };

  const createPanel = async () => {
    if (selectedFacultyIds.length < 3 || selectedFacultyIds.length > 4) {
      toast.error('Select 3-4 faculty members');
      return;
    }
    if (!selectedFacultyIds.includes(projectDetail?.mentor_id)) {
      toast.error('The project mentor must be included in the panel');
      return;
    }
    setCreating(true);
    try {
      await api.post(`/project-semesters/${psId}/panel`, { faculty_ids: selectedFacultyIds });
      toast.success('Evaluation panel created!');
      loadAll();
    } catch (err) {
      toast.error(err.response?.data?.message ?? 'Failed to create panel');
    } finally {
      setCreating(false);
    }
  };

  const updateSchedule = async () => {
    setScheduling(true);
    try {
      await api.patch(`/panels/${panel.id}/schedule`, schedule);
      toast.success('Schedule updated!');
      loadAll();
    } catch (err) {
      toast.error(err.response?.data?.message ?? 'Failed to update schedule');
    } finally {
      setScheduling(false);
    }
  };

  const publishResult = async (evalId) => {
    setPublishing(true);
    try {
      await api.post(`/evaluations/${evalId}/publish`);
      toast.success('Results published!');
      setPublishConfirm(null);
      loadAll();
      onRefresh?.();
    } catch (err) {
      toast.error(err.response?.data?.message ?? 'Failed to publish');
    } finally {
      setPublishing(false);
    }
  };

  const filteredFaculty = allFaculty.filter(f =>
    `${f.first_name} ${f.last_name} ${f.department}`.toLowerCase().includes(facultySearch.toLowerCase())
  );

  if (loading) return <div className="flex justify-center py-10"><PageLoader /></div>;

  const activeSem = projectDetail?.semesters?.find(s => s.status === 'active');

  return (
    <div className="space-y-5">
      <div>
        <h3 className="font-semibold text-slate-900">{project.title}</h3>
        <p className="text-sm text-slate-500">Mentor: {project.mentor_first} {project.mentor_last}</p>
      </div>

      {!activeSem ? (
        <Alert type="warning">No active semester found for this project.</Alert>
      ) : !panel ? (
        <div className="space-y-4">
          <Alert type="info">
            No evaluation panel exists yet. Select 3–4 faculty members (mentor must be included).
          </Alert>
          {projectDetail?.mentor_id && (
            <Alert type="warning">
              <AlertTriangle size={14} className="inline mr-1" />
              The project mentor ({project.mentor_first} {project.mentor_last}) must be in the panel.
            </Alert>
          )}
          <SearchInput
            value={facultySearch}
            onChange={setFacultySearch}
            placeholder="Search faculty..."
            className="max-w-full"
          />
          <div className="max-h-60 overflow-y-auto space-y-2 border border-slate-200 rounded-lg p-2">
            {filteredFaculty.map(f => {
              const isMentor = f.user_id === projectDetail?.mentor_id;
              const selected = selectedFacultyIds.includes(f.user_id);
              return (
                <label
                  key={f.user_id}
                  className={`flex items-center gap-3 p-2 rounded-lg cursor-pointer hover:bg-slate-50 ${selected ? 'bg-orange-50' : ''}`}
                >
                  <input
                    type="checkbox"
                    checked={selected}
                    onChange={() => toggleFaculty(f.user_id)}
                    className="rounded accent-orange-600"
                  />
                  <Avatar name={`${f.first_name} ${f.last_name}`} size="sm" />
                  <div className="flex-1">
                    <span className="text-sm font-medium">{f.first_name} {f.last_name}</span>
                    {isMentor && <span className="ml-2 text-xs bg-orange-100 text-orange-700 px-1.5 py-0.5 rounded-full">Mentor</span>}
                    <p className="text-xs text-slate-400">{f.department}</p>
                  </div>
                </label>
              );
            })}
          </div>
          <div className="flex items-center justify-between">
            <span className="text-sm text-slate-500">{selectedFacultyIds.length} selected (need 3–4)</span>
            <Button variant="primary" loading={creating} onClick={createPanel}>
              Create Panel
            </Button>
          </div>
        </div>
      ) : (
        <div className="space-y-5">
          {/* Panel Members */}
          <div>
            <h4 className="text-sm font-semibold text-slate-700 mb-3">Panel Members ({panel.members?.length})</h4>
            <div className="space-y-2">
              {(panel.members ?? []).map(m => (
                <div key={m.id} className="flex items-center gap-3 p-2 bg-slate-50 rounded-lg">
                  <Avatar name={`${m.first_name} ${m.last_name}`} size="sm" />
                  <span className="text-sm font-medium">{m.first_name} {m.last_name}</span>
                  {m.is_mentor && <Badge status="active">Mentor</Badge>}
                  <span className="text-xs text-slate-400 ml-auto">{m.department}</span>
                </div>
              ))}
            </div>
          </div>

          {/* Schedule */}
          <div>
            <h4 className="text-sm font-semibold text-slate-700 mb-3">Evaluation Schedule</h4>
            <div className="grid grid-cols-2 gap-3">
              <Input label="Midterm Date & Time" type="datetime-local" value={schedule.midterm_scheduled_at} onChange={e => setSchedule(s => ({ ...s, midterm_scheduled_at: e.target.value }))} />
              <Input label="Midterm Venue" value={schedule.midterm_venue} onChange={e => setSchedule(s => ({ ...s, midterm_venue: e.target.value }))} placeholder="Room/Venue" />
              <Input label="Endterm Date & Time" type="datetime-local" value={schedule.endterm_scheduled_at} onChange={e => setSchedule(s => ({ ...s, endterm_scheduled_at: e.target.value }))} />
              <Input label="Endterm Venue" value={schedule.endterm_venue} onChange={e => setSchedule(s => ({ ...s, endterm_venue: e.target.value }))} placeholder="Room/Venue" />
            </div>
            <Button variant="primary" size="sm" className="mt-3" loading={scheduling} onClick={updateSchedule}>
              Update Schedule
            </Button>
          </div>

          {/* Evaluation Status */}
          {evaluations.length > 0 && (
            <div>
              <h4 className="text-sm font-semibold text-slate-700 mb-3">Evaluation Results</h4>
              <div className="space-y-2">
                {evaluations.map(ev => (
                  <div key={ev.id} className="flex items-center justify-between p-3 border border-slate-200 rounded-lg">
                    <div>
                      <span className="text-sm font-medium capitalize">{ev.stage} Evaluation</span>
                      <div className="flex items-center gap-2 mt-1">
                        <Badge status={ev.status}>{ev.status?.replace(/_/g, ' ')}</Badge>
                        {ev.published_at && <span className="text-xs text-slate-400">Published {formatDate(ev.published_at)}</span>}
                        {ev.consolidated_score != null && (
                          <span className="text-xs text-green-600 font-medium">Score: {ev.consolidated_score}</span>
                        )}
                      </div>
                    </div>
                    {['in_progress', 'consolidating', 'scheduled'].includes(ev.status) && (
                      <Button variant="success" size="sm" onClick={() => setPublishConfirm(ev)}>
                        Publish Results
                      </Button>
                    )}
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}

      <ConfirmDialog
        open={!!publishConfirm}
        onClose={() => setPublishConfirm(null)}
        onConfirm={() => publishResult(publishConfirm?.id)}
        title="Publish Evaluation Results"
        message={`Are you sure you want to publish the ${publishConfirm?.stage} evaluation results? This action cannot be undone.`}
        confirmText="Publish"
        variant="success"
        loading={publishing}
      />
    </div>
  );
}

export default function CoordEvaluationsPage() {
  const [projects, setProjects] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const [total, setTotal] = useState(0);
  const [panelModal, setPanelModal] = useState(null);
  const LIMIT = 15;

  const fetchProjects = useCallback(async () => {
    setLoading(true);
    try {
      const { data } = await api.get('/projects', { params: { status: 'active', page, limit: LIMIT, search } });
      setProjects(data.rows ?? data.projects ?? []);
      setTotal(data.total ?? 0);
    } catch {
      toast.error('Failed to load projects');
    } finally {
      setLoading(false);
    }
  }, [search, page]);

  useEffect(() => {
    const t = setTimeout(fetchProjects, 300);
    return () => clearTimeout(t);
  }, [fetchProjects]);

  return (
    <div className="p-6 max-w-7xl mx-auto space-y-6">
      <PageHeader
        title="Evaluations"
        subtitle="Manage evaluation panels and publish results"
      />

      <SearchInput
        value={search}
        onChange={v => { setSearch(v); setPage(1); }}
        placeholder="Search projects..."
        className="max-w-sm"
      />

      {loading ? (
        <PageLoader />
      ) : projects.length === 0 ? (
        <EmptyState icon={Award} title="No active projects" description="No projects are currently active." />
      ) : (
        <Card className="p-0">
          <Table>
            <thead className="bg-slate-50 border-b border-slate-200">
              <tr>
                <Th>Project</Th>
                <Th>Mentor</Th>
                <Th>Status</Th>
                <Th>Actions</Th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {projects.map(p => (
                <tr key={p.id} className="hover:bg-slate-50">
                  <Td>
                    <div>
                      <p className="font-medium text-sm">{p.title}</p>
                      {p.domain && <p className="text-xs text-slate-400">{p.domain}</p>}
                    </div>
                  </Td>
                  <Td>
                    {p.mentor_first ? (
                      <div className="flex items-center gap-2">
                        <Avatar name={`${p.mentor_first} ${p.mentor_last}`} size="sm" />
                        <span className="text-sm">{p.mentor_first} {p.mentor_last}</span>
                      </div>
                    ) : '—'}
                  </Td>
                  <Td><Badge status={p.overall_status || 'active'}>{p.overall_status || 'active'}</Badge></Td>
                  <Td>
                    <Button variant="primary" size="sm" onClick={() => setPanelModal(p)}>
                      Manage Panel
                    </Button>
                  </Td>
                </tr>
              ))}
            </tbody>
          </Table>
          <div className="p-4">
            <Pagination page={page} total={total} limit={LIMIT} onChange={setPage} />
          </div>
        </Card>
      )}

      <Modal
        open={!!panelModal}
        onClose={() => setPanelModal(null)}
        title="Manage Evaluation Panel"
        maxWidth="max-w-2xl"
      >
        {panelModal && (
          <ManagePanelModal
            project={panelModal}
            onClose={() => setPanelModal(null)}
            onRefresh={fetchProjects}
          />
        )}
      </Modal>
    </div>
  );
}

