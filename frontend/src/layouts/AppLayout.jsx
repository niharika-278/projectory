import { Link, useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { useState, useEffect } from 'react';
import api from '../services/api';
import {
  LayoutDashboard, Users, BookOpen, FolderKanban, GraduationCap,
  ClipboardList, Bell, Settings, LogOut, ChevronDown, Menu, X,
  Briefcase, UserCheck, Calendar, Award, FileText, ChevronRight
} from 'lucide-react';

const navByRole = {
  student: [
    { label: 'Dashboard',       path: '/dashboard',        icon: LayoutDashboard },
    { label: 'My Team',         path: '/teams',            icon: Users },
    { label: 'Find Faculty',    path: '/faculty',          icon: GraduationCap },
    { label: 'Mentor Requests', path: '/mentor-requests',  icon: UserCheck },
    { label: 'My Projects',     path: '/projects',         icon: FolderKanban },
    { label: 'Notifications',   path: '/notifications',    icon: Bell },
  ],
  faculty: [
    { label: 'Dashboard',       path: '/dashboard',        icon: LayoutDashboard },
    { label: 'My Projects',     path: '/projects',         icon: FolderKanban },
    { label: 'Mentor Requests', path: '/mentor-requests/faculty', icon: ClipboardList },
    { label: 'Evaluations',     path: '/evaluations',      icon: Award },
    { label: 'My Profile',      path: '/faculty/profile',  icon: Briefcase },
    { label: 'Notifications',   path: '/notifications',    icon: Bell },
  ],
  coordinator: [
    { label: 'Dashboard',       path: '/dashboard',        icon: LayoutDashboard },
    { label: 'Students',        path: '/coordinator/students', icon: Users },
    { label: 'Faculty',         path: '/coordinator/faculty',  icon: GraduationCap },
    { label: 'Semesters',       path: '/coordinator/semesters', icon: Calendar },
    { label: 'Projects',        path: '/projects',         icon: FolderKanban },
    { label: 'Mentor Requests', path: '/coordinator/mentor-requests', icon: ClipboardList },
    { label: 'Evaluations',     path: '/coordinator/evaluations', icon: Award },
    { label: 'Notifications',   path: '/notifications',    icon: Bell },
  ],
};

function NavItem({ item, active, collapsed }) {
  return (
    <Link
      to={item.path}
      className={`flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-colors group ${
        active
          ? 'bg-orange-50 text-orange-700'
          : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
      }`}
    >
      <item.icon size={18} className={active ? 'text-orange-600' : 'text-slate-400 group-hover:text-slate-600'} />
      {!collapsed && <span>{item.label}</span>}
    </Link>
  );
}

export default function AppLayout({ children }) {
  const { user, logout } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();
  const [sidebarOpen, setSidebarOpen] = useState(true);
  const [unread, setUnread] = useState(0);

  const navItems = navByRole[user?.role] || [];

  useEffect(() => {
    const fetchUnread = async () => {
      try {
        const { data } = await api.get('/notifications/unread-count');
        setUnread(data.count || 0);
      } catch {}
    };
    fetchUnread();
    const interval = setInterval(fetchUnread, 30000);
    return () => clearInterval(interval);
  }, []);

  const handleLogout = () => {
    logout();
    navigate('/login');
  };

  const isActive = (path) => location.pathname === path || location.pathname.startsWith(path + '/');

  return (
    <div className="flex h-screen bg-slate-50 overflow-hidden">
      {/* Sidebar */}
      <aside className={`${sidebarOpen ? 'w-60' : 'w-16'} bg-white border-r border-slate-200 flex flex-col transition-all duration-200 shrink-0`}>
        {/* Logo */}
        <div className="flex items-center gap-3 px-4 py-5 border-b border-slate-200">
          <div className="w-8 h-8 bg-orange-600 rounded-lg flex items-center justify-center shrink-0">
            <span className="text-white font-bold text-sm">P</span>
          </div>
          {sidebarOpen && (
            <div>
              <span className="font-bold text-slate-900 text-base">Projectory</span>
              <p className="text-xs text-slate-400 leading-tight">PBL Platform</p>
            </div>
          )}
        </div>

        {/* Navigation */}
        <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-1">
          {navItems.map(item => {
            const active = isActive(item.path);
            const icon = item.label === 'Notifications' ? (
              <div className="relative">
                <item.icon size={18} className={active ? 'text-orange-600' : 'text-slate-400 group-hover:text-slate-600'} />
                {unread > 0 && (
                  <span className="absolute -top-1 -right-1 w-3.5 h-3.5 bg-red-500 text-white text-[9px] rounded-full flex items-center justify-center font-bold">
                    {unread > 9 ? '9+' : unread}
                  </span>
                )}
              </div>
            ) : null;

            return (
              <Link
                key={item.path}
                to={item.path}
                className={`flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-colors group ${
                  active ? 'bg-orange-50 text-orange-700' : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
                }`}
              >
                <div className="relative shrink-0">
                  <item.icon size={18} className={active ? 'text-orange-600' : 'text-slate-400 group-hover:text-slate-600'} />
                  {item.label === 'Notifications' && unread > 0 && (
                    <span className="absolute -top-1.5 -right-1.5 w-4 h-4 bg-red-500 text-white text-[9px] rounded-full flex items-center justify-center font-bold">
                      {unread > 9 ? '9+' : unread}
                    </span>
                  )}
                </div>
                {sidebarOpen && <span>{item.label}</span>}
              </Link>
            );
          })}
        </nav>

        {/* User profile at bottom */}
        <div className="border-t border-slate-200 p-3">
          {sidebarOpen ? (
            <div className="flex items-center gap-3 p-2 rounded-lg hover:bg-slate-50 group">
              <div className="w-8 h-8 rounded-full bg-orange-100 text-orange-700 flex items-center justify-center text-sm font-semibold shrink-0">
                {user?.first_name?.[0]}{user?.last_name?.[0]}
              </div>
              <div className="flex-1 min-w-0">
                <p className="text-sm font-medium text-slate-900 truncate">{user?.first_name} {user?.last_name}</p>
                <p className="text-xs text-slate-400 capitalize truncate">{user?.role}</p>
              </div>
              <button onClick={handleLogout} className="p-1 hover:text-red-600 text-slate-400 opacity-0 group-hover:opacity-100 transition-all">
                <LogOut size={15} />
              </button>
            </div>
          ) : (
            <div className="flex justify-center">
              <div className="w-8 h-8 rounded-full bg-orange-100 text-orange-700 flex items-center justify-center text-sm font-semibold">
                {user?.first_name?.[0]}
              </div>
            </div>
          )}
        </div>
      </aside>

      {/* Main content */}
      <div className="flex-1 flex flex-col overflow-hidden">
        {/* Top bar */}
        <header className="bg-white border-b border-slate-200 px-6 py-3.5 flex items-center justify-between shrink-0">
          <div className="flex items-center gap-4">
            <button onClick={() => setSidebarOpen(!sidebarOpen)} className="p-1.5 hover:bg-slate-100 rounded-lg text-slate-500">
              <Menu size={18} />
            </button>
            <Breadcrumb />
          </div>
          <div className="flex items-center gap-3">
            <span className="text-sm text-slate-500 capitalize hidden sm:block">
              {user?.role === 'coordinator' ? 'Coordinator' : user?.role === 'faculty' ? 'Faculty' : 'Student'}
            </span>
            <button onClick={handleLogout} className="flex items-center gap-2 text-sm text-slate-500 hover:text-red-600 px-3 py-1.5 hover:bg-red-50 rounded-lg transition-colors">
              <LogOut size={15} />
              <span className="hidden sm:block">Logout</span>
            </button>
          </div>
        </header>

        {/* Page content */}
        <main className="flex-1 overflow-y-auto p-6">
          {children}
        </main>
      </div>
    </div>
  );
}

function Breadcrumb() {
  const location = useLocation();
  const parts = location.pathname.split('/').filter(Boolean);
  const labels = {
    dashboard: 'Dashboard', teams: 'Teams', faculty: 'Faculty',
    projects: 'Projects', 'mentor-requests': 'Mentor Requests',
    evaluations: 'Evaluations', notifications: 'Notifications',
    coordinator: 'Coordinator', students: 'Students', semesters: 'Semesters',
    profile: 'Profile', progress: 'Progress', new: 'New',
  };
  return (
    <nav className="flex items-center gap-1 text-sm text-slate-500">
      {parts.map((part, i) => (
        <span key={i} className="flex items-center gap-1">
          {i > 0 && <ChevronRight size={13} className="text-slate-300" />}
          <span className={i === parts.length - 1 ? 'text-slate-900 font-medium' : ''}>
            {labels[part] || (isNaN(part) ? part : `#${part}`)}
          </span>
        </span>
      ))}
    </nav>
  );
}

