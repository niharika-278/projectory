import { useState, useEffect, useCallback } from 'react';
import toast from 'react-hot-toast';
import { ClipboardList } from 'lucide-react';
import api from '../../services/api';
import {
  PageHeader, Card, Button, Badge, Table, Th, Td, Avatar,
  EmptyState, PageLoader, Pagination, Select, Modal, InfoRow,
} from '../../components/ui/index.jsx';

const formatDate = (d) => d ? new Date(d).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' }) : '—';

export default function CoordMentorRequestsPage() {
  const [requests, setRequests] = useState([]);
  const [loading, setLoading] = useState(true);
  const [status, setStatus] = useState('');
  const [page, setPage] = useState(1);
  const [total, setTotal] = useState(0);
  const [detail, setDetail] = useState(null);
  const LIMIT = 20;

  const fetchRequests = useCallback(async () => {
    setLoading(true);
    try {
      const { data } = await api.get('/mentor-requests/all', {
        params: { status, page, limit: LIMIT },
      });
      setRequests(data.rows ?? []);
      setTotal(data.total ?? 0);
    } catch (err) {
      toast.error('Failed to load mentor requests');
    } finally {
      setLoading(false);
    }
  }, [status, page]);

  useEffect(() => { fetchRequests(); }, [fetchRequests]);

  return (
    <div className="p-6 max-w-7xl mx-auto space-y-6">
      <PageHeader
        title="Mentor Requests"
        subtitle="Monitor all mentor requests across the platform"
      />

      <div className="flex gap-3 items-center">
        <Select
          value={status}
          onChange={e => { setStatus(e.target.value); setPage(1); }}
          className="max-w-[200px]"
        >
          <option value="">All Statuses</option>
          <option value="pending">Pending</option>
          <option value="approved">Approved</option>
          <option value="rejected">Rejected</option>
          <option value="withdrawn">Withdrawn</option>
        </Select>
        <span className="text-sm text-slate-500">{total} requests</span>
      </div>

      {loading ? (
        <PageLoader />
      ) : requests.length === 0 ? (
        <EmptyState icon={ClipboardList} title="No requests found" description="No mentor requests match your filter." />
      ) : (
        <Card className="p-0">
          <Table>
            <thead className="bg-slate-50 border-b border-slate-200">
              <tr>
                <Th>Student</Th>
                <Th>Faculty</Th>
                <Th>Proposed Title</Th>
                <Th>Domain</Th>
                <Th>Team</Th>
                <Th>Semester</Th>
                <Th>Status</Th>
                <Th>Date</Th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {requests.map(r => (
                <tr
                  key={r.id}
                  className="hover:bg-slate-50 cursor-pointer transition-colors"
                  onClick={() => setDetail(r)}
                >
                  <Td>
                    <div>
                      <p className="font-medium text-sm">{r.requester_first} {r.requester_last}</p>
                    </div>
                  </Td>
                  <Td>
                    <p className="text-sm">{r.faculty_first} {r.faculty_last}</p>
                    <p className="text-xs text-slate-400">{r.faculty_email}</p>
                  </Td>
                  <Td>
                    <p className="text-sm max-w-xs truncate">{r.proposed_title || '—'}</p>
                  </Td>
                  <Td><span className="text-sm">{r.proposed_domain || '—'}</span></Td>
                  <Td><span className="text-sm text-slate-500">{r.team_name || '—'}</span></Td>
                  <Td><span className="text-sm text-slate-500">{r.semester_name || '—'}</span></Td>
                  <Td><Badge status={r.status}>{r.status?.replace(/_/g, ' ')}</Badge></Td>
                  <Td><span className="text-sm text-slate-500">{formatDate(r.created_at)}</span></Td>
                </tr>
              ))}
            </tbody>
          </Table>
          <div className="p-4">
            <Pagination page={page} total={total} limit={LIMIT} onChange={setPage} />
          </div>
        </Card>
      )}

      {/* Detail Modal */}
      <Modal open={!!detail} onClose={() => setDetail(null)} title="Request Details" maxWidth="max-w-xl">
        {detail && (
          <div className="space-y-1">
            <InfoRow label="Student" value={`${detail.requester_first} ${detail.requester_last}`} />
            <InfoRow label="Faculty" value={`${detail.faculty_first} ${detail.faculty_last}`} />
            <InfoRow label="Faculty Email" value={detail.faculty_email} />
            <InfoRow label="Team" value={detail.team_name || '—'} />
            <InfoRow label="Semester" value={detail.semester_name || '—'} />
            <InfoRow label="Proposed Title" value={detail.proposed_title} />
            <InfoRow label="Domain" value={detail.proposed_domain} />
            <InfoRow label="Difficulty" value={detail.difficulty_level} />
            <InfoRow label="Status" value={<Badge status={detail.status}>{detail.status}</Badge>} />
            {detail.faculty_note && <InfoRow label="Faculty Note" value={detail.faculty_note} />}
            {detail.proposed_desc && (
              <div className="pt-2">
                <p className="text-sm font-medium text-slate-500 mb-1">Description</p>
                <p className="text-sm text-slate-900 bg-slate-50 rounded-lg p-3">{detail.proposed_desc}</p>
              </div>
            )}
          </div>
        )}
      </Modal>
    </div>
  );
}

