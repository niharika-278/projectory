import { useState, useEffect, useCallback } from 'react';
import { Link } from 'react-router-dom';
import { Users, GraduationCap, FolderOpen, ClipboardList, Award, CheckCircle, BookOpen, TrendingUp } from 'lucide-react';
import api from '../../services/api';
import { useAuth } from '../../context/AuthContext';
import { Card, StatCard, PageLoader, PageHeader, Button } from '../../components/ui/index.jsx';

export default function CoordinatorDashboard() {
  const { user } = useAuth();
  const [dash, setDash] = useState(null);
  const [loading, setLoading] = useState(true);

  const fetchDash = useCallback(async () => {
    setLoading(true);
    try {
      const { data } = await api.get('/users/dashboard');
      setDash(data.dashboard);
    } catch {}
    finally { setLoading(false); }
  }, []);

  useEffect(() => { fetchDash(); }, [fetchDash]);

  if (loading) return <PageLoader />;
  const d = dash || {};

  const stats = [
    { title: 'Total Students',     value: d.students ?? 0,            icon: Users,         color: 'blue'   },
    { title: 'Total Faculty',      value: d.faculty ?? 0,             icon: GraduationCap, color: 'purple' },
    { title: 'Active Semesters',   value: d.active_semesters ?? 0,    icon: BookOpen,      color: 'green'  },
    { title: 'Active Projects',    value: d.active_projects ?? 0,     icon: FolderOpen,    color: 'orange' },
    { title: 'Pending Requests',   value: d.pending_requests ?? 0,    icon: ClipboardList, color: 'amber'  },
    { title: 'Pending Reviews',    value: d.pending_reviews ?? 0,     icon: TrendingUp,    color: 'red'    },
    { title: 'Pending Evals',      value: d.pending_evaluations ?? 0, icon: Award,         color: 'purple' },
    { title: 'Completed Projects', value: d.completed_projects ?? 0,  icon: CheckCircle,   color: 'green'  },
  ];

  const quickActions = [
    { label: 'Manage Students',    to: '/coordinator/students',          color: 'bg-blue-50 hover:bg-blue-100 text-blue-700'   },
    { label: 'Manage Faculty',     to: '/coordinator/faculty',           color: 'bg-purple-50 hover:bg-purple-100 text-purple-700' },
    { label: 'Manage Semesters',   to: '/coordinator/semesters',         color: 'bg-green-50 hover:bg-green-100 text-green-700'  },
    { label: 'All Projects',       to: '/projects',                      color: 'bg-orange-50 hover:bg-orange-100 text-orange-700' },
    { label: 'Mentor Requests',    to: '/coordinator/mentor-requests',   color: 'bg-amber-50 hover:bg-amber-100 text-amber-700'  },
    { label: 'Assign Panels',      to: '/coordinator/evaluations',       color: 'bg-indigo-50 hover:bg-indigo-100 text-indigo-700'},
  ];

  return (
    <div className="space-y-6">
      <PageHeader
        title={`Welcome, ${user?.first_name} 👋`}
        subtitle="Projectory coordinator dashboard — institutional overview."
      />

      {/* Stats grid */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        {stats.map(s => <StatCard key={s.title} title={s.title} value={s.value} icon={s.icon} color={s.color} />)}
      </div>

      {/* Quick actions */}
      <Card>
        <h2 className="text-base font-semibold text-slate-900 mb-4">Quick Actions</h2>
        <div className="grid grid-cols-2 md:grid-cols-3 gap-3">
          {quickActions.map(a => (
            <Link key={a.to} to={a.to}>
              <div className={`p-4 rounded-xl text-sm font-medium transition-colors cursor-pointer ${a.color}`}>
                {a.label}
              </div>
            </Link>
          ))}
        </div>
      </Card>

      {/* Overview cards */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <Card>
          <h3 className="text-sm font-semibold text-slate-700 mb-3">Pending Actions</h3>
          <div className="space-y-3">
            {[
              { label: 'Mentor requests awaiting decision', value: d.pending_requests ?? 0, color: 'text-amber-600' },
              { label: 'Progress updates awaiting review', value: d.pending_reviews ?? 0, color: 'text-blue-600' },
              { label: 'Evaluations to publish', value: d.pending_evaluations ?? 0, color: 'text-purple-600' },
            ].map(item => (
              <div key={item.label} className="flex items-center justify-between">
                <span className="text-xs text-slate-500">{item.label}</span>
                <span className={`text-sm font-semibold ${item.color}`}>{item.value}</span>
              </div>
            ))}
          </div>
        </Card>
        <Card>
          <h3 className="text-sm font-semibold text-slate-700 mb-3">Project Status</h3>
          <div className="space-y-3">
            {[
              { label: 'Active projects', value: d.active_projects ?? 0, color: 'text-orange-600' },
              { label: 'Completed projects', value: d.completed_projects ?? 0, color: 'text-green-600' },
              { label: 'Published results', value: d.published_results ?? 0, color: 'text-blue-600' },
            ].map(item => (
              <div key={item.label} className="flex items-center justify-between">
                <span className="text-xs text-slate-500">{item.label}</span>
                <span className={`text-sm font-semibold ${item.color}`}>{item.value}</span>
              </div>
            ))}
          </div>
        </Card>
        <Card>
          <h3 className="text-sm font-semibold text-slate-700 mb-3">People</h3>
          <div className="space-y-3">
            {[
              { label: 'Active students', value: d.students ?? 0, color: 'text-blue-600' },
              { label: 'Active faculty', value: d.faculty ?? 0, color: 'text-purple-600' },
              { label: 'Active semesters', value: d.active_semesters ?? 0, color: 'text-green-600' },
            ].map(item => (
              <div key={item.label} className="flex items-center justify-between">
                <span className="text-xs text-slate-500">{item.label}</span>
                <span className={`text-sm font-semibold ${item.color}`}>{item.value}</span>
              </div>
            ))}
          </div>
        </Card>
      </div>
    </div>
  );
}

