import { useState, useEffect, useCallback } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import toast from 'react-hot-toast';
import { Users, UserPlus, Mail, Check, X, Clock } from 'lucide-react';
import api from '../../services/api';
import { useAuth } from '../../context/AuthContext';
import {
  PageHeader, Card, Button, Badge, EmptyState, PageLoader,
  Tabs, Avatar, Modal, Input, Alert,
} from '../../components/ui/index.jsx';

const formatDate = (d) => d ? new Date(d).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' }) : '—';

export default function TeamsPage() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const [tab, setTab] = useState('team');
  const [team, setTeam] = useState(null);
  const [received, setReceived] = useState([]);
  const [sent, setSent] = useState([]);
  const [loading, setLoading] = useState(true);
  const [actionLoading, setActionLoading] = useState(null);

  // Invite modal
  const [inviteOpen, setInviteOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [searchResults, setSearchResults] = useState([]);
  const [searching, setSearching] = useState(false);
  const [inviting, setInviting] = useState(false);
  const [inviteMsg, setInviteMsg] = useState('');

  useEffect(() => {
    fetchAll();
  }, []);

  const fetchAll = async () => {
    setLoading(true);
    const [teamRes, receivedRes, sentRes] = await Promise.allSettled([
      api.get('/teams/my'),
      api.get('/teams/invitations/received'),
      api.get('/teams/invitations/sent'),
    ]);
    if (teamRes.status === 'fulfilled') setTeam(teamRes.value.data.team);
    if (receivedRes.status === 'fulfilled') setReceived(receivedRes.value.data.invitations ?? []);
    if (sentRes.status === 'fulfilled') setSent(sentRes.value.data.invitations ?? []);
    setLoading(false);
  };

  const handleSearch = useCallback(async (q) => {
    setSearchQuery(q);
    if (!q.trim()) { setSearchResults([]); return; }
    setSearching(true);
    try {
      const { data } = await api.get('/users/search/students', { params: { search: q } });
      setSearchResults(data.users ?? data.rows ?? []);
    } catch {
      setSearchResults([]);
    } finally {
      setSearching(false);
    }
  }, []);

  useEffect(() => {
    const t = setTimeout(() => handleSearch(searchQuery), 400);
    return () => clearTimeout(t);
  }, [searchQuery]);

  const sendInvite = async (inviteeId) => {
    setInviting(true);
    try {
      await api.post('/teams/invite', { invitee_id: inviteeId, message: inviteMsg });
      toast.success('Invitation sent!');
      setInviteOpen(false);
      setSearchQuery('');
      setSearchResults([]);
      setInviteMsg('');
      fetchAll();
    } catch (err) {
      toast.error(err.response?.data?.message ?? 'Failed to send invitation');
    } finally {
      setInviting(false);
    }
  };

  const acceptInvitation = async (id) => {
    setActionLoading(id);
    try {
      await api.post(`/teams/invitations/${id}/accept`);
      toast.success('Invitation accepted! Team formed.');
      fetchAll();
    } catch (err) {
      toast.error(err.response?.data?.message ?? 'Failed to accept');
    } finally {
      setActionLoading(null);
    }
  };

  const rejectInvitation = async (id) => {
    setActionLoading(id);
    try {
      await api.post(`/teams/invitations/${id}/reject`);
      toast.success('Invitation rejected.');
      setReceived(prev => prev.filter(r => r.id !== id));
    } catch (err) {
      toast.error(err.response?.data?.message ?? 'Failed to reject');
    } finally {
      setActionLoading(null);
    }
  };

  const withdrawInvitation = async (id) => {
    setActionLoading(id);
    try {
      await api.post(`/teams/invitations/${id}/withdraw`);
      toast.success('Invitation withdrawn.');
      setSent(prev => prev.filter(s => s.id !== id));
    } catch (err) {
      toast.error(err.response?.data?.message ?? 'Failed to withdraw');
    } finally {
      setActionLoading(null);
    }
  };

  const pendingReceived = received.filter(r => r.status === 'pending').length;
  const tabs = [
    { id: 'team', label: 'My Team' },
    { id: 'received', label: 'Invitations Received', count: pendingReceived },
    { id: 'sent', label: 'Invitations Sent' },
  ];

  if (loading) return <PageLoader />;

  return (
    <div className="p-6 max-w-4xl mx-auto space-y-6">
      <PageHeader
        title="My Team"
        subtitle="Manage your project team and invitations"
        action={
          !team && (
            <Button variant="primary" onClick={() => setInviteOpen(true)}>
              <UserPlus size={16} /> Invite Student
            </Button>
          )
        }
      />

      <Tabs tabs={tabs} active={tab} onChange={setTab} />

      {tab === 'team' && (
        <div className="space-y-4">
          {team ? (
            <Card>
              <div className="flex items-center justify-between mb-4">
                <div>
                  <h2 className="font-semibold text-slate-900">{team.name}</h2>
                  <Badge status={team.status} className="mt-1">{team.status}</Badge>
                </div>
              </div>
              <div className="space-y-3">
                <p className="text-sm font-medium text-slate-500 uppercase tracking-wide">Members ({team.members?.length ?? 0})</p>
                {(team.members ?? []).map(m => (
                  <div key={m.id} className="flex items-center gap-3 p-3 bg-slate-50 rounded-lg">
                    <Avatar name={`${m.first_name} ${m.last_name}`} />
                    <div>
                      <p className="text-sm font-medium text-slate-900">{m.first_name} {m.last_name}</p>
                      <p className="text-xs text-slate-500">{m.email}</p>
                      {m.department && <p className="text-xs text-slate-400">{m.department}</p>}
                    </div>
                    {m.id === user.id && (
                      <span className="ml-auto text-xs px-2 py-0.5 bg-orange-50 text-orange-700 border border-orange-100 rounded-full">You</span>
                    )}
                  </div>
                ))}
              </div>
            </Card>
          ) : (
            <EmptyState
              icon={Users}
              title="No team yet"
              description="Invite a fellow student to form your project team. Teams have 2 members."
              action={
                <Button variant="primary" onClick={() => setInviteOpen(true)}>
                  <UserPlus size={16} /> Invite Student
                </Button>
              }
            />
          )}
        </div>
      )}

      {tab === 'received' && (
        <div className="space-y-3">
          {received.length === 0 ? (
            <EmptyState icon={Mail} title="No invitations" description="You have no pending team invitations." />
          ) : (
            received.map(inv => (
              <Card key={inv.id} className="flex items-center justify-between gap-4">
                <div className="flex items-center gap-3">
                  <Avatar name={`${inv.inviter_first ?? ''} ${inv.inviter_last ?? ''}`} />
                  <div>
                    <p className="text-sm font-medium text-slate-900">{inv.inviter_first} {inv.inviter_last}</p>
                    <p className="text-xs text-slate-500">{inv.inviter_email}</p>
                    {inv.message && <p className="text-xs text-slate-400 mt-0.5 italic">"{inv.message}"</p>}
                    <p className="text-xs text-slate-400">{formatDate(inv.created_at)}</p>
                  </div>
                </div>
                <div className="flex gap-2">
                  {inv.status === 'pending' ? (
                    <>
                      <Button
                        variant="success"
                        size="sm"
                        loading={actionLoading === inv.id}
                        onClick={() => acceptInvitation(inv.id)}
                      >
                        <Check size={14} /> Accept
                      </Button>
                      <Button
                        variant="danger"
                        size="sm"
                        loading={actionLoading === inv.id}
                        onClick={() => rejectInvitation(inv.id)}
                      >
                        <X size={14} /> Decline
                      </Button>
                    </>
                  ) : (
                    <Badge status={inv.status}>{inv.status}</Badge>
                  )}
                </div>
              </Card>
            ))
          )}
        </div>
      )}

      {tab === 'sent' && (
        <div className="space-y-3">
          {sent.length === 0 ? (
            <EmptyState icon={Clock} title="No sent invitations" description="You haven't sent any team invitations." />
          ) : (
            sent.map(inv => (
              <Card key={inv.id} className="flex items-center justify-between gap-4">
                <div className="flex items-center gap-3">
                  <Avatar name={`${inv.invitee_first ?? ''} ${inv.invitee_last ?? ''}`} />
                  <div>
                    <p className="text-sm font-medium text-slate-900">{inv.invitee_first} {inv.invitee_last}</p>
                    <p className="text-xs text-slate-500">{inv.invitee_email}</p>
                    <p className="text-xs text-slate-400">{formatDate(inv.created_at)}</p>
                  </div>
                </div>
                <div className="flex items-center gap-3">
                  <Badge status={inv.status}>{inv.status}</Badge>
                  {inv.status === 'pending' && (
                    <Button
                      variant="secondary"
                      size="sm"
                      loading={actionLoading === inv.id}
                      onClick={() => withdrawInvitation(inv.id)}
                    >
                      Withdraw
                    </Button>
                  )}
                </div>
              </Card>
            ))
          )}
        </div>
      )}

      {/* Invite Modal */}
      <Modal open={inviteOpen} onClose={() => { setInviteOpen(false); setSearchQuery(''); setSearchResults([]); }} title="Invite a Student">
        <div className="space-y-4">
          <Input
            label="Search student"
            value={searchQuery}
            onChange={e => setSearchQuery(e.target.value)}
            placeholder="Name, email or enrollment number..."
          />
          <Input
            label="Message (optional)"
            value={inviteMsg}
            onChange={e => setInviteMsg(e.target.value)}
            placeholder="Add a short message..."
          />
          {searching && <p className="text-sm text-slate-500">Searching...</p>}
          {!searching && searchQuery && searchResults.length === 0 && (
            <Alert type="info">No students found matching your search.</Alert>
          )}
          <div className="space-y-2 max-h-60 overflow-y-auto">
            {searchResults.map(s => (
              <div key={s.id} className="flex items-center justify-between p-3 border border-slate-200 rounded-lg hover:bg-slate-50">
                <div className="flex items-center gap-3">
                  <Avatar name={`${s.first_name} ${s.last_name}`} size="sm" />
                  <div>
                    <p className="text-sm font-medium">{s.first_name} {s.last_name}</p>
                    <p className="text-xs text-slate-500">{s.email}</p>
                  </div>
                </div>
                <Button variant="primary" size="sm" loading={inviting} onClick={() => sendInvite(s.id)}>
                  Invite
                </Button>
              </div>
            ))}
          </div>
        </div>
      </Modal>
    </div>
  );
}

