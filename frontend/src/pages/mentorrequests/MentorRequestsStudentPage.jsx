import { useState, useEffect } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import toast from 'react-hot-toast';
import { ClipboardList, ChevronRight, Plus } from 'lucide-react';
import api from '../../services/api';
import {
  PageHeader, Card, Badge, Button, EmptyState, PageLoader, Table, Th, Td, Avatar,
} from '../../components/ui/index.jsx';

const formatDate = (d) => d ? new Date(d).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' }) : '—';

export default function MentorRequestsStudentPage() {
  const navigate = useNavigate();
  const [requests, setRequests] = useState([]);
  const [loading, setLoading] = useState(true);
  const [withdrawing, setWithdrawing] = useState(null);

  useEffect(() => {
    fetchRequests();
  }, []);

  const fetchRequests = async () => {
    setLoading(true);
    try {
      const { data } = await api.get('/mentor-requests/my');
      setRequests(data.requests ?? data.rows ?? []);
    } catch (err) {
      toast.error('Failed to load mentor requests');
    } finally {
      setLoading(false);
    }
  };

  const withdraw = async (id) => {
    setWithdrawing(id);
    try {
      await api.post(`/mentor-requests/${id}/withdraw`);
      toast.success('Request withdrawn');
      fetchRequests();
    } catch (err) {
      toast.error(err.response?.data?.message ?? 'Failed to withdraw');
    } finally {
      setWithdrawing(null);
    }
  };

  return (
    <div className="p-6 max-w-5xl mx-auto space-y-6">
      <PageHeader
        title="Mentor Requests"
        subtitle="Track your faculty mentor requests"
        action={
          <Button variant="primary" onClick={() => navigate('/mentor-requests/new')}>
            <Plus size={16} /> New Request
          </Button>
        }
      />

      {loading ? (
        <PageLoader />
      ) : requests.length === 0 ? (
        <EmptyState
          icon={ClipboardList}
          title="No requests yet"
          description="Browse faculty and send a mentorship request to get started."
          action={
            <Button variant="primary" onClick={() => navigate('/mentor-requests/new')}>
              <Plus size={16} /> New Request
            </Button>
          }
        />
      ) : (
        <Card className="p-0">
          <Table>
            <thead className="bg-slate-50 border-b border-slate-200">
              <tr>
                <Th>Faculty</Th>
                <Th>Proposed Title</Th>
                <Th>Domain</Th>
                <Th>Status</Th>
                <Th>Semester</Th>
                <Th>Date</Th>
                <Th></Th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {requests.map(r => (
                <tr key={r.id} className="hover:bg-slate-50 transition-colors">
                  <Td>
                    <div className="flex items-center gap-2">
                      <Avatar name={`${r.faculty_first ?? ''} ${r.faculty_last ?? ''}`} size="sm" />
                      <div>
                        <p className="font-medium text-sm">{r.faculty_first} {r.faculty_last}</p>
                        <p className="text-xs text-slate-400">{r.faculty_email}</p>
                      </div>
                    </div>
                  </Td>
                  <Td>
                    <p className="text-sm max-w-xs truncate">{r.proposed_title || '—'}</p>
                  </Td>
                  <Td><span className="text-sm">{r.proposed_domain || '—'}</span></Td>
                  <Td>
                    <div>
                      <Badge status={r.status}>{r.status?.replace(/_/g, ' ')}</Badge>
                      {r.faculty_note && (
                        <p className="text-xs text-slate-500 mt-1 max-w-xs truncate italic">"{r.faculty_note}"</p>
                      )}
                    </div>
                  </Td>
                  <Td><span className="text-sm text-slate-500">{r.semester_name || '—'}</span></Td>
                  <Td><span className="text-sm text-slate-500">{formatDate(r.created_at)}</span></Td>
                  <Td>
                    {r.status === 'pending' && (
                      <Button
                        variant="secondary"
                        size="sm"
                        loading={withdrawing === r.id}
                        onClick={() => withdraw(r.id)}
                      >
                        Withdraw
                      </Button>
                    )}
                  </Td>
                </tr>
              ))}
            </tbody>
          </Table>
        </Card>
      )}
    </div>
  );
}

