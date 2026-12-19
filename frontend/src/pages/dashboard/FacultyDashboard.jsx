import { useState, useEffect, useCallback } from 'react';
import { Link } from 'react-router-dom';
import toast from 'react-hot-toast';
import { FolderOpen, Users, ClipboardList, Award, ChevronRight, Clock, AlertCircle } from 'lucide-react';
import api from '../../services/api';
import { useAuth } from '../../context/AuthContext';
import { Badge, Card, StatCard, EmptyState, PageLoader, Alert, Table, Th, Td, Avatar, PageHeader, Button } from '../../components/ui/index.jsx';

function fmt(d) { return d ? new Date(d).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' }) : '—'; }

export default function FacultyDashboard() {
  const { user } = useAuth();
  const [dash, setDash] = useState(null);
  const [projects, setProjects] = useState([]);
  const [pendingReqs, setPendingReqs] = useState([]);
  const [panelAssignments, setPanelAssignments] = useState([]);
  const [loading, setLoading] = useState(true);

  const fetchAll = useCallback(async () => {
    setLoading(true);
    try {
      const [dRes, pRes, mrRes, panRes] = await Promise.allSettled([
        api.get('/users/dashboard'),
        api.get('/projects'),
        api.get('/mentor-requests/faculty?status=pending'),
        api.get('/evaluations/faculty/panels'),
      ]);
      if (dRes.status === 'fulfilled') setDash(dRes.value.data.dashboard);
      if (pRes.status === 'fulfilled') setProjects(pRes.value.data.projects || []);
      if (mrRes.status === 'fulfilled') setPendingReqs(mrRes.value.data.requests || []);
      if (panRes.status === 'fulfilled') setPanelAssignments(panRes.value.data.assignments || []);
    } catch {}
    finally { setLoading(false); }
  }, []);

  useEffect(() => { fetchAll(); }, [fetchAll]);

  const handleQuickDecision = async (id, action, note = '') => {
    try {
      if (action === 'approve') await api.post(`/mentor-requests/${id}/approve`);
      else await api.post(`/mentor-requests/${id}/reject`, { note });
      toast.success(action === 'approve' ? 'Request approved — project created!' : 'Request rejected.');
      fetchAll();
    } catch (err) { toast.error(err.response?.data?.message || 'Action failed'); }
  };

  if (loading) return <PageLoader />;

  const supervision = dash?.supervision || { max_supervision_slots: 10, current_load: 0 };
  const loadPct = supervision.max_supervision_slots > 0 ? Math.round((supervision.current_load / supervision.max_supervision_slots) * 100) : 0;
  const barColor = loadPct > 80 ? 'bg-red-500' : loadPct >= 60 ? 'bg-amber-400' : 'bg-green-500';
  const upcomingEvals = panelAssignments.filter(a => a.midterm_scheduled_at || a.endterm_scheduled_at).slice(0, 5);

  return (
    <div className="space-y-6">
      <PageHeader title={`Welcome, Dr. ${user?.last_name || user?.first_name} 👋`} subtitle="Your faculty dashboard — projects, requests and evaluations at a glance." />

      {/* Stats */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard title="Active Projects" value={projects.filter(p => p.overall_status === 'active').length} icon={FolderOpen} color="orange" />
        <StatCard title="Pending Requests" value={pendingReqs.length} icon={ClipboardList} color="amber" />
        <StatCard title="Pending Reviews" value={dash?.pending_reviews ?? 0} icon={AlertCircle} color="red" />
        <StatCard title="Panel Assignments" value={panelAssignments.length} icon={Award} color="purple" />
      </div>

      {/* Supervision capacity */}
      <Card>
        <div className="flex items-center justify-between mb-3">
          <h2 className="text-base font-semibold text-slate-900">Supervision Capacity</h2>
          <span className="text-sm font-medium text-slate-600">{supervision.current_load} / {supervision.max_supervision_slots} slots used</span>
        </div>
        <div className="h-2 bg-slate-100 rounded-full overflow-hidden">
          <div className={`h-full ${barColor} rounded-full transition-all`} style={{ width: `${Math.min(loadPct, 100)}%` }} />
        </div>
        <p className="text-xs text-slate-400 mt-2">{supervision.max_supervision_slots - supervision.current_load} slots available</p>
      </Card>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Projects table */}
        <Card padding={false}>
          <div className="flex items-center justify-between p-5 border-b border-slate-100">
            <h2 className="text-base font-semibold text-slate-900">My Projects</h2>
            <Link to="/projects" className="text-xs text-orange-600 hover:text-orange-700 font-medium flex items-center gap-0.5">View all <ChevronRight size={14} /></Link>
          </div>
          {projects.length === 0 ? (
            <EmptyState icon={FolderOpen} title="No projects yet" description="Approve a mentorship request to get started." />
          ) : (
            <Table>
              <thead className="bg-slate-50"><tr><Th>Project</Th><Th>Students</Th><Th>Status</Th></tr></thead>
              <tbody className="divide-y divide-slate-100">
                {projects.slice(0, 5).map(p => (
                  <tr key={p.id} className="hover:bg-slate-50">
                    <Td><Link to={`/projects/${p.id}`} className="font-medium text-slate-800 hover:text-orange-600 line-clamp-1">{p.title}</Link></Td>
                    <Td><span className="text-slate-500 text-xs">{p.member_count ?? '—'}</span></Td>
                    <Td><Badge status={p.overall_status} /></Td>
                  </tr>
                ))}
              </tbody>
            </Table>
          )}
        </Card>

        {/* Pending mentor requests */}
        <Card padding={false}>
          <div className="flex items-center justify-between p-5 border-b border-slate-100">
            <h2 className="text-base font-semibold text-slate-900">Pending Requests</h2>
            <Link to="/mentor-requests/faculty" className="text-xs text-orange-600 hover:text-orange-700 font-medium flex items-center gap-0.5">View all <ChevronRight size={14} /></Link>
          </div>
          {pendingReqs.length === 0 ? (
            <EmptyState icon={ClipboardList} title="No pending requests" description="New requests will appear here." />
          ) : (
            <div className="divide-y divide-slate-100">
              {pendingReqs.slice(0, 4).map(r => (
                <div key={r.id} className="p-4 space-y-2">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <p className="text-sm font-medium text-slate-800">{r.requester_first} {r.requester_last}</p>
                      <p className="text-xs text-slate-500 line-clamp-1 mt-0.5">{r.proposed_title}</p>
                    </div>
                    <span className="text-xs text-slate-400 whitespace-nowrap">{fmt(r.created_at)}</span>
                  </div>
                  <div className="flex gap-2">
                    <Button size="sm" variant="success" onClick={() => handleQuickDecision(r.id, 'approve')}>Approve</Button>
                    <Button size="sm" variant="secondary" onClick={() => handleQuickDecision(r.id, 'reject', 'Capacity constraints')}>Reject</Button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </Card>
      </div>

      {/* Upcoming evaluations */}
      {upcomingEvals.length > 0 && (
        <Card padding={false}>
          <div className="p-5 border-b border-slate-100">
            <h2 className="text-base font-semibold text-slate-900">Upcoming Evaluations</h2>
          </div>
          <Table>
            <thead className="bg-slate-50"><tr><Th>Project</Th><Th>Semester</Th><Th>Role</Th><Th>Midterm</Th><Th>Endterm</Th><Th>Action</Th></tr></thead>
            <tbody className="divide-y divide-slate-100">
              {upcomingEvals.map(a => (
                <tr key={a.panel_id} className="hover:bg-slate-50">
                  <Td><Link to={`/projects/${a.project_id}`} className="font-medium text-slate-800 hover:text-orange-600 line-clamp-1">{a.project_title}</Link></Td>
                  <Td><span className="text-xs text-slate-500">{a.semester_name}</span></Td>
                  <Td>{a.is_mentor ? <Badge status="active">Mentor</Badge> : <span className="text-xs text-slate-500">Panelist</span>}</Td>
                  <Td><span className="text-xs text-slate-500">{a.midterm_scheduled_at ? fmt(a.midterm_scheduled_at) : '—'}</span></Td>
                  <Td><span className="text-xs text-slate-500">{a.endterm_scheduled_at ? fmt(a.endterm_scheduled_at) : '—'}</span></Td>
                  <Td><Link to="/evaluations"><Button size="sm" variant="secondary">Submit Marks</Button></Link></Td>
                </tr>
              ))}
            </tbody>
          </Table>
        </Card>
      )}
    </div>
  );
}

