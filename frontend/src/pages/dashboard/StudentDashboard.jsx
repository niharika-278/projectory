import { useState, useEffect, useCallback } from 'react';
import { Link } from 'react-router-dom';
import { useNavigate } from 'react-router-dom';
import toast from 'react-hot-toast';
import {
  FolderOpen, Users, Bell, BookOpen, ChevronRight,
  MessageSquare, Send, UserSearch, Calendar, Clock, ArrowRight,
} from 'lucide-react';

import api from '../../services/api';
import { useAuth } from '../../context/AuthContext';
import {
  Badge, Button, Card, StatCard, EmptyState, PageLoader,
  Alert, Table, Th, Td, Avatar, PageHeader,
} from '../../components/ui/index.jsx';

function formatDate(d) {
  if (!d) return '—';
  return new Date(d).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' });
}

export default function StudentDashboard() {
  const { user } = useAuth();
  const navigate = useNavigate();

  const [dashData, setDashData] = useState(null);
  const [projects, setProjects] = useState([]);
  const [team, setTeam] = useState(null);
  const [mentorRequests, setMentorRequests] = useState([]);
  const [notifications, setNotifications] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const fetchAll = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [dashRes, projRes, teamRes, mrRes, notifRes] = await Promise.allSettled([
        api.get('/users/dashboard'),
        api.get('/projects'),
        api.get('/teams/my'),
        api.get('/mentor-requests/my'),
        api.get('/notifications'),
      ]);

      if (dashRes.status === 'fulfilled') setDashData(dashRes.value.data);
      if (projRes.status === 'fulfilled') setProjects(projRes.value.data.projects || []);
      if (teamRes.status === 'fulfilled') setTeam(teamRes.value.data.team || null);
      if (mrRes.status === 'fulfilled') setMentorRequests(mrRes.value.data.requests || []);
      if (notifRes.status === 'fulfilled') setNotifications(notifRes.value.data.rows || []);
    } catch (err) {
      setError('Failed to load dashboard data. Please refresh.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { fetchAll(); }, [fetchAll]);

  if (loading) return <PageLoader />;
  if (error) return <div className="p-6"><Alert type="error">{error}</Alert></div>;

  const activeProject = dashData?.active_project || projects.find(p => p.status === 'active') || null;
  const recentNotifs = notifications.slice(0, 5);

  const statCards = [
    {
      title: 'Active Projects',
      value: dashData?.active_project ? 1 : projects.filter(p => p.status === 'active').length,
      icon: FolderOpen,
      color: 'orange',
    },
    {
      title: 'Pending Feedback',
      value: dashData?.pending_feedback ?? '—',
      icon: MessageSquare,
      color: 'amber',
    },
    {
      title: 'Team Status',
      value: team ? team.status || 'Formed' : 'No Team',
      icon: Users,
      color: 'blue',
    },
    {
      title: 'Current Semester',
      value: dashData?.current_semester || '—',
      icon: BookOpen,
      color: 'green',
    },
  ];

  return (
    <div className="p-6 space-y-6 bg-[#fafafa] min-h-screen">
      {/* Welcome Header */}
      <PageHeader
        title={`Welcome back, ${user?.name?.split(' ')[0] || 'Student'} 👋`}
        subtitle="Here's what's happening with your projects today."
      />

      {/* Stat Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {statCards.map(sc => (
          <StatCard key={sc.title} title={sc.title} value={sc.value} icon={sc.icon} color={sc.color} />
        ))}
      </div>

      {/* Main Content Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">

        {/* Active Project Card */}
        <div className="lg:col-span-2 space-y-6">
          <Card>
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-base font-semibold text-slate-900 flex items-center gap-2">
                <FolderOpen size={16} className="text-orange-600" /> Active Project
              </h2>
            </div>
            {activeProject ? (
              <div className="space-y-3">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <h3 className="font-semibold text-slate-900 text-lg leading-tight">
                      {activeProject.title || activeProject.topic_title || 'Untitled Project'}
                    </h3>
                    {activeProject.domain && (
                      <p className="text-sm text-slate-500 mt-0.5">{activeProject.domain}</p>
                    )}
                  </div>
                  <Badge status={activeProject.status}>{activeProject.status?.replace(/_/g, ' ')}</Badge>
                </div>

                {activeProject.mentor && (
                  <div className="flex items-center gap-2 py-2 border-t border-slate-100">
                    <Avatar name={activeProject.mentor.name || activeProject.mentor} size="sm" />
                    <div>
                      <p className="text-xs text-slate-500">Mentor</p>
                      <p className="text-sm font-medium text-slate-800">
                        {activeProject.mentor.name || activeProject.mentor}
                      </p>
                    </div>
                  </div>
                )}

                <div className="pt-2">
                  <Link to={`/projects/${activeProject.id}`}>
                    <Button size="sm" className="gap-1">
                      View Project <ArrowRight size={14} />
                    </Button>
                  </Link>
                </div>
              </div>
            ) : (
              <EmptyState
                icon={FolderOpen}
                title="No Active Project"
                description="You don't have an active project yet. Find a faculty mentor to get started."
                action={
                  <div className="flex gap-2 justify-center flex-wrap">
                    <Link to="/mentor-requests">
                      <Button size="sm"><UserSearch size={14} /> Find Faculty</Button>
                    </Link>
                    <Link to="/teams">
                      <Button size="sm" variant="secondary"><Users size={14} /> Invite Teammate</Button>
                    </Link>
                  </div>
                }
              />
            )}
          </Card>

          {/* Mentor Requests Table */}
          <Card>
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-base font-semibold text-slate-900">Recent Mentor Requests</h2>
              <Link to="/mentor-requests" className="text-xs text-orange-600 hover:text-orange-700 font-medium flex items-center gap-0.5">
                View all <ChevronRight size={14} />
              </Link>
            </div>
            {mentorRequests.length === 0 ? (
              <EmptyState
                icon={UserSearch}
                title="No Mentor Requests"
                description="You haven't sent any mentor requests yet."
                action={
                  <Link to="/mentor-requests">
                    <Button size="sm">Find Faculty</Button>
                  </Link>
                }
              />
            ) : (
              <Table>
                <thead className="bg-slate-50 border-b border-slate-200">
                  <tr>
                    <Th>Faculty</Th>
                    <Th>Proposed Title</Th>
                    <Th>Status</Th>
                    <Th>Date</Th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {mentorRequests.slice(0, 5).map(req => (
                    <tr key={req.id} className="hover:bg-slate-50 transition-colors">
                      <Td>
                        <div className="flex items-center gap-2">
                          <Avatar name={req.faculty?.name || req.mentor_name} size="sm" />
                          <span className="font-medium text-slate-800">
                            {req.faculty?.name || req.mentor_name || '—'}
                          </span>
                        </div>
                      </Td>
                      <Td>
                        <span className="text-slate-700 line-clamp-1">
                          {req.proposed_title || req.title || '—'}
                        </span>
                      </Td>
                      <Td><Badge status={req.status} /></Td>
                      <Td className="text-slate-500 text-xs">{formatDate(req.created_at)}</Td>
                    </tr>
                  ))}
                </tbody>
              </Table>
            )}
          </Card>
        </div>

        {/* Right Sidebar */}
        <div className="space-y-6">
          {/* Team Status Card */}
          <Card>
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-base font-semibold text-slate-900 flex items-center gap-2">
                <Users size={16} className="text-blue-600" /> Team
              </h2>
              <Link to="/teams" className="text-xs text-orange-600 hover:text-orange-700 font-medium flex items-center gap-0.5">
                Manage <ChevronRight size={14} />
              </Link>
            </div>
            {team ? (
              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <span className="font-medium text-slate-800">{team.name || 'My Team'}</span>
                  <Badge status={team.status || 'active'} />
                </div>
                {team.formation_date && (
                  <p className="text-xs text-slate-400 flex items-center gap-1">
                    <Calendar size={12} /> Formed {formatDate(team.formation_date)}
                  </p>
                )}
                <div className="space-y-2 mt-2">
                  {(team.members || []).map(m => (
                    <div key={m.id || m.enrollment} className="flex items-center gap-2">
                      <Avatar name={m.name} size="sm" />
                      <div>
                        <p className="text-sm font-medium text-slate-800">{m.name}</p>
                        {m.enrollment && (
                          <p className="text-xs text-slate-400">{m.enrollment}</p>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            ) : (
              <EmptyState
                icon={Users}
                title="No Team Yet"
                description="Invite a student to form your project team."
                action={
                  <Link to="/teams">
                    <Button size="sm" variant="secondary">Invite Teammate</Button>
                  </Link>
                }
              />
            )}
          </Card>

          {/* Quick Actions */}
          <Card>
            <h2 className="text-base font-semibold text-slate-900 mb-3">Quick Actions</h2>
            <div className="space-y-2">
              <Link to="/mentor-requests" className="block">
                <button className="w-full flex items-center gap-3 p-3 rounded-lg hover:bg-orange-50 text-left transition-colors group">
                  <div className="p-2 bg-orange-100 rounded-lg group-hover:bg-orange-200 transition-colors">
                    <UserSearch size={16} className="text-orange-600" />
                  </div>
                  <span className="text-sm font-medium text-slate-700">Find Faculty</span>
                  <ChevronRight size={14} className="ml-auto text-slate-400" />
                </button>
              </Link>
              {activeProject && (
                <Link to={`/projects/${activeProject.id}?tab=progress`} className="block">
                  <button className="w-full flex items-center gap-3 p-3 rounded-lg hover:bg-blue-50 text-left transition-colors group">
                    <div className="p-2 bg-blue-100 rounded-lg group-hover:bg-blue-200 transition-colors">
                      <Send size={16} className="text-blue-600" />
                    </div>
                    <span className="text-sm font-medium text-slate-700">Submit Progress</span>
                    <ChevronRight size={14} className="ml-auto text-slate-400" />
                  </button>
                </Link>
              )}
              <Link to="/notifications" className="block">
                <button className="w-full flex items-center gap-3 p-3 rounded-lg hover:bg-amber-50 text-left transition-colors group">
                  <div className="p-2 bg-amber-100 rounded-lg group-hover:bg-amber-200 transition-colors">
                    <Bell size={16} className="text-amber-600" />
                  </div>
                  <span className="text-sm font-medium text-slate-700">View Notifications</span>
                  <ChevronRight size={14} className="ml-auto text-slate-400" />
                </button>
              </Link>
            </div>
          </Card>

          {/* Recent Notifications */}
          <Card>
            <div className="flex items-center justify-between mb-3">
              <h2 className="text-base font-semibold text-slate-900">Notifications</h2>
              <Link to="/notifications" className="text-xs text-orange-600 hover:text-orange-700 font-medium flex items-center gap-0.5">
                View all <ChevronRight size={14} />
              </Link>
            </div>
            {recentNotifs.length === 0 ? (
              <p className="text-sm text-slate-400 text-center py-4">No notifications</p>
            ) : (
              <div className="space-y-3">
                {recentNotifs.map(n => (
                  <div key={n.id} className={`flex gap-3 p-2 rounded-lg ${!n.read_at ? 'bg-orange-50' : ''}`}>
                    <div className={`mt-0.5 w-2 h-2 rounded-full flex-shrink-0 ${!n.read_at ? 'bg-orange-500' : 'bg-slate-300'}`} />
                    <div>
                      <p className="text-xs font-medium text-slate-800">{n.title || n.message}</p>
                      {n.title && n.message && (
                        <p className="text-xs text-slate-500 mt-0.5 line-clamp-1">{n.message}</p>
                      )}
                      <p className="text-xs text-slate-400 mt-1 flex items-center gap-1">
                        <Clock size={10} /> {formatDate(n.created_at)}
                      </p>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </Card>
        </div>
      </div>
    </div>
  );
}
