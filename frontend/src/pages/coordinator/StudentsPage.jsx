import { useState, useEffect, useCallback, useRef } from 'react';
import toast from 'react-hot-toast';
import { Users, UserPlus, Search } from 'lucide-react';
import api from '../../services/api';
import {
  PageHeader, Card, Button, Badge, Table, Th, Td, Avatar,
  EmptyState, PageLoader, Pagination, SearchInput, Modal, Input, Select, ConfirmDialog,
} from '../../components/ui/index.jsx';

const formatDate = (d) => d ? new Date(d).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' }) : '—';

const INITIAL_FORM = {
  first_name: '', last_name: '', email: '',
  enrollment_no: '', department: '', program: '',
  year_of_study: '1', batch: '',
};

export default function StudentsPage() {
  const [students, setStudents] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const [total, setTotal] = useState(0);
  const [addOpen, setAddOpen] = useState(false);
  const [form, setForm] = useState(INITIAL_FORM);
  const [errors, setErrors] = useState({});
  const [submitting, setSubmitting] = useState(false);
  const [toggling, setToggling] = useState(null);
  const LIMIT = 20;

  const fetchStudents = useCallback(async () => {
    setLoading(true);
    try {
      const { data } = await api.get('/users', {
        params: { role: 'student', search, page, limit: LIMIT },
      });
      setStudents(data.rows ?? []);
      setTotal(data.total ?? 0);
    } catch (err) {
      toast.error('Failed to load students');
    } finally {
      setLoading(false);
    }
  }, [search, page]);

  useEffect(() => {
    const t = setTimeout(fetchStudents, 300);
    return () => clearTimeout(t);
  }, [fetchStudents]);

  const handleSearchChange = (val) => { setSearch(val); setPage(1); };

  const toggleStatus = async (student) => {
    const newStatus = student.status === 'active' ? 'inactive' : 'active';
    setToggling(student.id);
    try {
      await api.patch(`/users/${student.id}/status`, { status: newStatus });
      toast.success(`Student ${newStatus === 'active' ? 'activated' : 'deactivated'}`);
      fetchStudents();
    } catch (err) {
      toast.error(err.response?.data?.message ?? 'Failed to update status');
    } finally {
      setToggling(null);
    }
  };

  const validate = () => {
    const e = {};
    if (!form.first_name.trim()) e.first_name = 'Required';
    if (!form.last_name.trim()) e.last_name = 'Required';
    if (!form.email.trim()) e.email = 'Required';
    if (!form.enrollment_no.trim()) e.enrollment_no = 'Required';
    if (!form.department.trim()) e.department = 'Required';
    if (!form.program.trim()) e.program = 'Required';
    if (!form.batch.trim()) e.batch = 'Required';
    setErrors(e);
    return Object.keys(e).length === 0;
  };

  const handleAdd = async (e) => {
    e.preventDefault();
    if (!validate()) return;
    setSubmitting(true);
    try {
      await api.post('/users', { ...form, role: 'student', year_of_study: Number(form.year_of_study) });
      toast.success('Student added. They can now activate their account.');
      setAddOpen(false);
      setForm(INITIAL_FORM);
      setErrors({});
      fetchStudents();
    } catch (err) {
      toast.error(err.response?.data?.message ?? 'Failed to add student');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="p-6 max-w-7xl mx-auto space-y-6">
      <PageHeader
        title="Students"
        subtitle={`${total} students registered`}
        action={
          <Button variant="primary" onClick={() => { setAddOpen(true); setForm(INITIAL_FORM); setErrors({}); }}>
            <UserPlus size={16} /> Add Student
          </Button>
        }
      />

      <div className="flex gap-3">
        <SearchInput
          value={search}
          onChange={handleSearchChange}
          placeholder="Search students by name or email..."
          className="flex-1 max-w-sm"
        />
      </div>

      {loading ? (
        <PageLoader />
      ) : students.length === 0 ? (
        <EmptyState icon={Users} title="No students found" description="Try adjusting your search or add a new student." />
      ) : (
        <Card className="p-0">
          <Table>
            <thead className="bg-slate-50 border-b border-slate-200">
              <tr>
                <Th>Name</Th>
                <Th>Email</Th>
                <Th>Status</Th>
                <Th>Joined</Th>
                <Th>Actions</Th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {students.map(s => (
                <tr key={s.id} className="hover:bg-slate-50 transition-colors">
                  <Td>
                    <div className="flex items-center gap-3">
                      <Avatar name={`${s.first_name} ${s.last_name}`} size="sm" />
                      <span className="font-medium text-sm">{s.first_name} {s.last_name}</span>
                    </div>
                  </Td>
                  <Td><span className="text-sm">{s.email}</span></Td>
                  <Td><Badge status={s.status || 'pending'}>{s.status || 'pending'}</Badge></Td>
                  <Td><span className="text-sm text-slate-500">{formatDate(s.created_at)}</span></Td>
                  <Td>
                    {s.status === 'active' ? (
                      <Button
                        variant="danger"
                        size="sm"
                        loading={toggling === s.id}
                        onClick={() => toggleStatus(s)}
                      >
                        Deactivate
                      </Button>
                    ) : (
                      <Button
                        variant="success"
                        size="sm"
                        loading={toggling === s.id}
                        onClick={() => toggleStatus(s)}
                      >
                        Activate
                      </Button>
                    )}
                  </Td>
                </tr>
              ))}
            </tbody>
          </Table>
          <div className="p-4">
            <Pagination page={page} total={total} limit={LIMIT} onChange={setPage} />
          </div>
        </Card>
      )}

      {/* Add Student Modal */}
      <Modal open={addOpen} onClose={() => setAddOpen(false)} title="Add Student" maxWidth="max-w-xl">
        <form onSubmit={handleAdd} className="space-y-4">
          <div className="grid grid-cols-2 gap-4">
            <Input label="First Name" required value={form.first_name} onChange={e => setForm(f => ({ ...f, first_name: e.target.value }))} error={errors.first_name} />
            <Input label="Last Name" required value={form.last_name} onChange={e => setForm(f => ({ ...f, last_name: e.target.value }))} error={errors.last_name} />
          </div>
          <Input label="Email" type="email" required value={form.email} onChange={e => setForm(f => ({ ...f, email: e.target.value }))} error={errors.email} />
          <Input label="Enrollment No" required value={form.enrollment_no} onChange={e => setForm(f => ({ ...f, enrollment_no: e.target.value }))} error={errors.enrollment_no} placeholder="e.g. 219311234" />
          <div className="grid grid-cols-2 gap-4">
            <Input label="Department" required value={form.department} onChange={e => setForm(f => ({ ...f, department: e.target.value }))} error={errors.department} placeholder="e.g. CSE" />
            <Input label="Program" required value={form.program} onChange={e => setForm(f => ({ ...f, program: e.target.value }))} error={errors.program} placeholder="e.g. B.Tech" />
          </div>
          <div className="grid grid-cols-2 gap-4">
            <Select label="Year of Study" required value={form.year_of_study} onChange={e => setForm(f => ({ ...f, year_of_study: e.target.value }))}>
              <option value="1">Year 1</option>
              <option value="2">Year 2</option>
              <option value="3">Year 3</option>
              <option value="4">Year 4</option>
            </Select>
            <Input label="Batch" required value={form.batch} onChange={e => setForm(f => ({ ...f, batch: e.target.value }))} error={errors.batch} placeholder="e.g. 2021-25" />
          </div>
          <div className="flex justify-end gap-3 pt-2">
            <Button variant="secondary" type="button" onClick={() => setAddOpen(false)}>Cancel</Button>
            <Button variant="primary" type="submit" loading={submitting}>Add Student</Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}

