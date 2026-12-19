import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import toast from 'react-hot-toast';
import { Bell, Check, CheckCheck } from 'lucide-react';
import api from '../../services/api';
import {
  PageHeader, Card, Button, Badge, EmptyState, PageLoader, Pagination,
} from '../../components/ui/index.jsx';

const formatDate = (d) => d ? new Date(d).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' }) : '—';

const TYPE_COLOR = {
  mentor_request: 'bg-blue-50 text-blue-700',
  evaluation: 'bg-purple-50 text-purple-700',
  project: 'bg-orange-50 text-orange-700',
  team: 'bg-green-50 text-green-700',
  system: 'bg-slate-100 text-slate-600',
};

export default function NotificationsPage() {
  const navigate = useNavigate();
  const [notifications, setNotifications] = useState([]);
  const [loading, setLoading] = useState(true);
  const [marking, setMarking] = useState(false);
  const [page, setPage] = useState(1);
  const [total, setTotal] = useState(0);
  const LIMIT = 20;

  useEffect(() => {
    fetchNotifications();
  }, [page]);

  const fetchNotifications = async () => {
    setLoading(true);
    try {
      const { data } = await api.get('/notifications', { params: { page, limit: LIMIT } });
      setNotifications(data.rows ?? data.notifications ?? []);
      setTotal(data.total ?? 0);
    } catch (err) {
      toast.error('Failed to load notifications');
    } finally {
      setLoading(false);
    }
  };

  const markAsRead = async (id) => {
    try {
      await api.patch(`/notifications/${id}/read`);
      setNotifications(prev => prev.map(n => n.id === id ? { ...n, is_read: 1 } : n));
    } catch {}
  };

  const markAllRead = async () => {
    setMarking(true);
    try {
      await api.patch('/notifications/read-all');
      setNotifications(prev => prev.map(n => ({ ...n, is_read: 1 })));
      toast.success('All notifications marked as read');
    } catch (err) {
      toast.error('Failed to mark all as read');
    } finally {
      setMarking(false);
    }
  };

  const handleClick = (n) => {
    if (!n.is_read) markAsRead(n.id);
    if (n.link) navigate(n.link);
  };

  const unreadCount = notifications.filter(n => !n.is_read).length;

  return (
    <div className="p-6 max-w-3xl mx-auto space-y-6">
      <PageHeader
        title="Notifications"
        subtitle={`${unreadCount} unread`}
        action={
          unreadCount > 0 ? (
            <Button variant="secondary" size="sm" loading={marking} onClick={markAllRead}>
              <CheckCheck size={15} /> Mark all read
            </Button>
          ) : null
        }
      />

      {loading ? (
        <PageLoader />
      ) : notifications.length === 0 ? (
        <EmptyState
          icon={Bell}
          title="No notifications"
          description="You're all caught up!"
        />
      ) : (
        <Card className="p-0 divide-y divide-slate-100">
          {notifications.map((n) => (
            <div
              key={n.id}
              onClick={() => handleClick(n)}
              className={`flex gap-4 p-4 cursor-pointer hover:bg-slate-50 transition-colors ${!n.is_read ? 'bg-orange-50/40' : ''}`}
            >
              <div className={`w-2 h-2 rounded-full mt-2 shrink-0 ${!n.is_read ? 'bg-orange-500' : 'bg-transparent'}`} />
              <div className="flex-1 min-w-0">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <p className={`text-sm font-medium ${!n.is_read ? 'text-slate-900' : 'text-slate-700'}`}>{n.title}</p>
                    <p className="text-sm text-slate-500 mt-0.5">{n.message}</p>
                  </div>
                  <span className={`shrink-0 px-2 py-0.5 text-xs rounded-full font-medium ${TYPE_COLOR[n.type] || TYPE_COLOR.system}`}>
                    {n.type?.replace(/_/g, ' ') || 'system'}
                  </span>
                </div>
                <p className="text-xs text-slate-400 mt-1">{formatDate(n.created_at)}</p>
              </div>
              {!n.is_read && (
                <button
                  onClick={e => { e.stopPropagation(); markAsRead(n.id); }}
                  className="p-1 hover:bg-slate-200 rounded-full text-slate-400 hover:text-slate-600 transition-colors shrink-0"
                  title="Mark as read"
                >
                  <Check size={14} />
                </button>
              )}
            </div>
          ))}
        </Card>
      )}

      {!loading && (
        <Pagination page={page} total={total} limit={LIMIT} onChange={setPage} />
      )}
    </div>
  );
}

