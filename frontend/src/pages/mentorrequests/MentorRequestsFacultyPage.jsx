import { useState, useEffect } from 'react';
import toast from 'react-hot-toast';
import { ClipboardList, Check, X, ChevronDown } from 'lucide-react';
import api from '../../services/api';
import {
  PageHeader, Card, Badge, Button, EmptyState, PageLoader, Table, Th, Td, Avatar,
  Tabs, Modal, Textarea, InfoRow,
} from '../../components/ui/index.jsx';

const formatDate = (d) => d ? new Date(d).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' }) : '—';

export default function MentorRequestsFacultyPage() {
  const [requests, setRequests] = useState([]);
  const [loading, setLoading] = useState(true);
  const [tab, setTab] = useState('pending');
  const [actionLoading, setActionLoading] = useState(null);
  const [rejectModal, setRejectModal] = useState(null); // request object
  const [rejectNote, setRejectNote] = useState('');
  const [detailModal, setDetailModal] = useState(null);

  useEffect(() => {
    fetchRequests();
  }, [tab]);

  const fetchRequests = async () => {
    setLoading(true);
    try {
      const { data } = await api.get('/mentor-requests/faculty', {
        params: { status: tab === 'all' ? '' : tab },
      });
      setRequests(data.requests ?? []);
    } catch (err) {
      toast.error('Failed to load requests');
    } finally {
      setLoading(false);
    }
  };

  const approve = async (id) => {
    setActionLoading(id);
    try {
      const res = await api.post(`/mentor-requests/${id}/approve`);
      toast.success('Request approved! Project created.');
      fetchRequests();
    } catch (err) {
      toast.error(err.response?.data?.message ?? 'Failed to approve');
    } finally {
      setActionLoading(null);
    }
  };

  const reject = async () => {
    if (!rejectModal) return;
    setActionLoading(rejectModal.id);
    try {
      await api.post(`/mentor-requests/${rejectModal.id}/reject`, { note: rejectNote });
      toast.success('Request rejected.');
      setRejectModal(null);
      setRejectNote('');
      fetchRequests();
    } catch (err) {
      toast.error(err.response?.data?.message ?? 'Failed to reject');
    } finally {
      setActionLoading(null);
    }
  };

  const tabs = [
    { id: 'pending', label: 'Pending', count: tab === 'pending' ? requests.length : undefined },
    { id: 'approved', label: 'Approved' },
    { id: 'rejected', label: 'Rejected' },
    { id: 'all', label: 'All' },
  ];

  return (
    <div className="p-6 max-w-6xl mx-auto space-y-6">
      <PageHeader
        title="Mentor Requests"
        subtitle="Review and manage student mentorship requests"
      />

      <Tabs tabs={tabs} active={tab} onChange={(t) => { setTab(t); }} />

      {loading ? (
        <PageLoader />
      ) : requests.length === 0 ? (
        <EmptyState
          icon={ClipboardList}
          title={`No ${tab} requests`}
          description="No mentorship requests in this category."
        />
      ) : (
        <Card className="p-0">
          <Table>
            <thead className="bg-slate-50 border-b border-slate-200">
              <tr>
                <Th>Student / Team</Th>
                <Th>Proposed Title</Th>
                <Th>Domain</Th>
                <Th>Difficulty</Th>
                <Th>Semester</Th>
                <Th>Status</Th>
                <Th>Date</Th>
                <Th>Actions</Th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {requests.map(r => (
                <tr key={r.id} className="hover:bg-slate-50 transition-colors">
                  <Td>
                    <div>
                      <p className="font-medium text-sm">{r.requester_first} {r.requester_last}</p>
                      {r.team_name && <p className="text-xs text-slate-400">Team: {r.team_name}</p>}
                    </div>
                  </Td>
                  <Td>
                    <button
                      onClick={() => setDetailModal(r)}
                      className="text-left text-sm text-orange-600 hover:text-orange-800 hover:underline max-w-xs truncate block"
                    >
                      {r.proposed_title || '—'}
                    </button>
                  </Td>
                  <Td><span className="text-sm">{r.proposed_domain || '—'}</span></Td>
                  <Td><span className="text-sm capitalize">{r.difficulty_level || '—'}</span></Td>
                  <Td><span className="text-sm text-slate-500">{r.semester_name || '—'}</span></Td>
                  <Td><Badge status={r.status}>{r.status?.replace(/_/g, ' ')}</Badge></Td>
                  <Td><span className="text-sm text-slate-500">{formatDate(r.created_at)}</span></Td>
                  <Td>
                    {r.status === 'pending' && (
                      <div className="flex gap-2">
                        <Button
                          variant="success"
                          size="sm"
                          loading={actionLoading === r.id}
                          onClick={() => approve(r.id)}
                        >
                          <Check size={14} /> Approve
                        </Button>
                        <Button
                          variant="danger"
                          size="sm"
                          disabled={actionLoading === r.id}
                          onClick={() => { setRejectModal(r); setRejectNote(''); }}
                        >
                          <X size={14} /> Reject
                        </Button>
                      </div>
                    )}
                    {r.status !== 'pending' && (
                      <Button variant="ghost" size="sm" onClick={() => setDetailModal(r)}>View</Button>
                    )}
                  </Td>
                </tr>
              ))}
            </tbody>
          </Table>
        </Card>
      )}

      {/* Detail Modal */}
      <Modal open={!!detailModal} onClose={() => setDetailModal(null)} title="Request Details" maxWidth="max-w-2xl">
        {detailModal && (
          <div className="space-y-1">
            <InfoRow label="Student" value={`${detailModal.requester_first} ${detailModal.requester_last}`} />
            {detailModal.team_name && <InfoRow label="Team" value={detailModal.team_name} />}
            <InfoRow label="Proposed Title" value={detailModal.proposed_title} />
            <InfoRow label="Domain" value={detailModal.proposed_domain} />
            <InfoRow label="Difficulty" value={detailModal.difficulty_level} />
            <InfoRow label="Semester" value={detailModal.semester_name} />
            <InfoRow label="Status" value={<Badge status={detailModal.status}>{detailModal.status}</Badge>} />
            {detailModal.faculty_note && <InfoRow label="Your Note" value={detailModal.faculty_note} />}
            <div className="pt-3">
              <p className="text-sm font-medium text-slate-500 mb-1">Description</p>
              <p className="text-sm text-slate-900 bg-slate-50 rounded-lg p-3">{detailModal.proposed_desc}</p>
            </div>
            {detailModal.status === 'pending' && (
              <div className="flex gap-3 pt-4">
                <Button
                  variant="success"
                  loading={actionLoading === detailModal.id}
                  onClick={() => { approve(detailModal.id); setDetailModal(null); }}
                >
                  <Check size={14} /> Approve
                </Button>
                <Button
                  variant="danger"
                  onClick={() => { setRejectModal(detailModal); setDetailModal(null); }}
                >
                  <X size={14} /> Reject
                </Button>
              </div>
            )}
          </div>
        )}
      </Modal>

      {/* Reject Modal */}
      <Modal open={!!rejectModal} onClose={() => setRejectModal(null)} title="Reject Request">
        <div className="space-y-4">
          <p className="text-sm text-slate-600">
            Rejecting request from <strong>{rejectModal?.requester_first} {rejectModal?.requester_last}</strong> for "{rejectModal?.proposed_title}"
          </p>
          <Textarea
            label="Reason (optional)"
            rows={3}
            value={rejectNote}
            onChange={e => setRejectNote(e.target.value)}
            placeholder="Provide a reason for rejection..."
          />
          <div className="flex gap-3 justify-end">
            <Button variant="secondary" onClick={() => setRejectModal(null)}>Cancel</Button>
            <Button variant="danger" loading={actionLoading === rejectModal?.id} onClick={reject}>
              Reject Request
            </Button>
          </div>
        </div>
      </Modal>
    </div>
  );
}

