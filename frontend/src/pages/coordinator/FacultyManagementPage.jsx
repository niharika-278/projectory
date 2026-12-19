import { useState, useEffect, useCallback } from 'react';
import toast from 'react-hot-toast';
import { GraduationCap, UserPlus } from 'lucide-react';
import api from '../../services/api';
import {
  PageHeader, Card, Button, Badge, Table, Th, Td, Avatar,
  EmptyState, PageLoader, Pagination, SearchInput, Modal, Input, InfoRow,
} from '../../components/ui/index.jsx';

const INITIAL_FORM = {
  first_name: '', last_name: '', email: '',
  employee_id: '', department: '', designation: '',
  max_supervision_slots: 10,
};

export default function FacultyManagementPage() {
  const [faculty, setFaculty] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const [total, setTotal] = useState(0);
  const [addOpen, setAddOpen] = useState(false);
  const [viewModal, setViewModal] = useState(null);
  const [form, setForm] = useState(INITIAL_FORM);
  const [errors, setErrors] = useState({});
  const [submitting, setSubmitting] = useState(false);
  const LIMIT = 20;

  const fetchFaculty = useCallback(async () => {
    setLoading(true);
    try {
      const { data } = await api.get('/faculty', { params: { search, page, limit: LIMIT } });
      setFaculty(data.rows ?? []);
      setTotal(data.total ?? 0);
    } catch (err) {
      toast.error('Failed to load faculty');
    } finally {
      setLoading(false);
    }
  }, [search, page]);

  useEffect(() => {
    const t = setTimeout(fetchFaculty, 300);
    return () => clearTimeout(t);
  }, [fetchFaculty]);

  const handleSearchChange = (val) => { setSearch(val); setPage(1); };

  const validate = () => {
    const e = {};
    if (!form.first_name.trim()) e.first_name = 'Required';
    if (!form.last_name.trim()) e.last_name = 'Required';
    if (!form.email.trim()) e.email = 'Required';
    if (!form.employee_id.trim()) e.employee_id = 'Required';
    if (!form.department.trim()) e.department = 'Required';
    if (!form.designation.trim()) e.designation = 'Required';
    setErrors(e);
    return Object.keys(e).length === 0;
  };

  const handleAdd = async (ev) => {
    ev.preventDefault();
    if (!validate()) return;
    setSubmitting(true);
    try {
      await api.post('/users', { ...form, role: 'faculty', max_supervision_slots: Number(form.max_supervision_slots) });
      toast.success('Faculty added.');
      setAddOpen(false);
      setForm(INITIAL_FORM);
      setErrors({});
      fetchFaculty();
    } catch (err) {
      toast.error(err.response?.data?.message ?? 'Failed to add faculty');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="p-6 max-w-7xl mx-auto space-y-6">
      <PageHeader
        title="Faculty"
        subtitle={`${total} faculty members`}
        action={
          <Button variant="primary" onClick={() => { setAddOpen(true); setForm(INITIAL_FORM); setErrors({}); }}>
            <UserPlus size={16} /> Add Faculty
          </Button>
        }
      />

      <SearchInput value={search} onChange={handleSearchChange} placeholder="Search faculty..." className="max-w-sm" />

      {loading ? (
        <PageLoader />
      ) : faculty.length === 0 ? (
        <EmptyState icon={GraduationCap} title="No faculty found" description="Add faculty members or adjust your search." />
      ) : (
        <Card className="p-0">
          <Table>
            <thead className="bg-slate-50 border-b border-slate-200">
              <tr>
                <Th>Name / Department</Th>
                <Th>Designation</Th>
                <Th>Supervision Load</Th>
                <Th>Available</Th>
                <Th></Th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {faculty.map(f => {
                const pct = f.max_supervision_slots > 0 ? Math.round((f.current_load / f.max_supervision_slots) * 100) : 0;
                const barColor = pct > 80 ? 'bg-red-500' : pct >= 60 ? 'bg-amber-400' : 'bg-green-500';
                return (
                  <tr key={f.user_id} className="hover:bg-slate-50 cursor-pointer" onClick={() => setViewModal(f)}>
                    <Td>
                      <div className="flex items-center gap-3">
                        <Avatar name={`${f.first_name} ${f.last_name}`} size="sm" />
                        <div>
                          <p className="font-medium text-sm">{f.first_name} {f.last_name}</p>
                          <p className="text-xs text-slate-400">{f.department || '—'}</p>
                        </div>
                      </div>
                    </Td>
                    <Td><span className="text-sm">{f.designation || '—'}</span></Td>
                    <Td>
                      <div className="w-36 space-y-1">
                        <div className="flex justify-between text-xs">
                          <span className="text-slate-500">{f.current_load}/{f.max_supervision_slots}</span>
                          <span className="text-slate-400">{pct}%</span>
                        </div>
                        <div className="h-1.5 bg-slate-100 rounded-full">
                          <div className={`h-full ${barColor} rounded-full`} style={{ width: `${Math.min(pct, 100)}%` }} />
                        </div>
                      </div>
                    </Td>
                    <Td>
                      <Badge status={f.is_available ? 'active' : 'inactive'}>
                        {f.is_available ? 'Yes' : 'No'}
                      </Badge>
                    </Td>
                    <Td>
                      <Button variant="ghost" size="sm" onClick={(e) => { e.stopPropagation(); setViewModal(f); }}>View</Button>
                    </Td>
                  </tr>
                );
              })}
            </tbody>
          </Table>
          <div className="p-4">
            <Pagination page={page} total={total} limit={LIMIT} onChange={setPage} />
          </div>
        </Card>
      )}

      {/* View Modal */}
      <Modal open={!!viewModal} onClose={() => setViewModal(null)} title="Faculty Profile">
        {viewModal && (
          <div className="space-y-1">
            <div className="flex items-center gap-4 mb-4 pb-4 border-b border-slate-100">
              <Avatar name={`${viewModal.first_name} ${viewModal.last_name}`} size="lg" />
              <div>
                <h3 className="font-semibold text-lg">{viewModal.first_name} {viewModal.last_name}</h3>
                <p className="text-sm text-slate-500">{viewModal.designation}</p>
              </div>
            </div>
            <InfoRow label="Email" value={viewModal.email} />
            <InfoRow label="Department" value={viewModal.department} />
            <InfoRow label="Designation" value={viewModal.designation} />
            <InfoRow label="Supervision Domains" value={viewModal.supervision_domains || '—'} />
            <InfoRow label="Current Load" value={`${viewModal.current_load} / ${viewModal.max_supervision_slots} slots`} />
            <InfoRow label="Available" value={viewModal.is_available ? 'Yes' : 'No'} />
          </div>
        )}
      </Modal>

      {/* Add Faculty Modal */}
      <Modal open={addOpen} onClose={() => setAddOpen(false)} title="Add Faculty" maxWidth="max-w-xl">
        <form onSubmit={handleAdd} className="space-y-4">
          <div className="grid grid-cols-2 gap-4">
            <Input label="First Name" required value={form.first_name} onChange={e => setForm(f => ({ ...f, first_name: e.target.value }))} error={errors.first_name} />
            <Input label="Last Name" required value={form.last_name} onChange={e => setForm(f => ({ ...f, last_name: e.target.value }))} error={errors.last_name} />
          </div>
          <Input label="Email" type="email" required value={form.email} onChange={e => setForm(f => ({ ...f, email: e.target.value }))} error={errors.email} />
          <Input label="Employee ID" required value={form.employee_id} onChange={e => setForm(f => ({ ...f, employee_id: e.target.value }))} error={errors.employee_id} placeholder="e.g. MUJ-FAC-001" />
          <div className="grid grid-cols-2 gap-4">
            <Input label="Department" required value={form.department} onChange={e => setForm(f => ({ ...f, department: e.target.value }))} error={errors.department} />
            <Input label="Designation" required value={form.designation} onChange={e => setForm(f => ({ ...f, designation: e.target.value }))} error={errors.designation} placeholder="e.g. Assistant Professor" />
          </div>
          <Input label="Max Supervision Slots" type="number" min={1} max={50} value={form.max_supervision_slots} onChange={e => setForm(f => ({ ...f, max_supervision_slots: e.target.value }))} />
          <div className="flex justify-end gap-3 pt-2">
            <Button variant="secondary" type="button" onClick={() => setAddOpen(false)}>Cancel</Button>
            <Button variant="primary" type="submit" loading={submitting}>Add Faculty</Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}

