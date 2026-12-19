import { useState, useEffect } from 'react';
import toast from 'react-hot-toast';
import { Calendar, Plus, Trash2, AlertTriangle } from 'lucide-react';
import api from '../../services/api';
import {
  PageHeader, Card, Button, Badge, Table, Th, Td, EmptyState, PageLoader,
  Modal, Input, Select, Tabs, Alert,
} from '../../components/ui/index.jsx';

const formatDate = (d) => d ? new Date(d).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' }) : '—';

const SEMESTER_FORM = {
  name: '', academic_year: '', term: 'odd',
  start_date: '', end_date: '', mentor_request_deadline: '', status: 'upcoming',
};

const CRITERION_FORM = { name: '', description: '', max_marks: '', weightage: '' };

export default function SemestersPage() {
  const [semesters, setSemesters] = useState([]);
  const [loading, setLoading] = useState(true);
  const [createOpen, setCreateOpen] = useState(false);
  const [editModal, setEditModal] = useState(null);
  const [form, setForm] = useState(SEMESTER_FORM);
  const [errors, setErrors] = useState({});
  const [submitting, setSubmitting] = useState(false);

  // Criteria section
  const [selectedSemId, setSelectedSemId] = useState('');
  const [criteria, setCriteria] = useState([]);
  const [criteriaLoading, setCriteriaLoading] = useState(false);
  const [criteriaTab, setCriteriaTab] = useState('midterm');
  const [addCritForm, setAddCritForm] = useState({ midterm: { ...CRITERION_FORM }, endterm: { ...CRITERION_FORM } });
  const [addingCrit, setAddingCrit] = useState(null);
  const [deletingCrit, setDeletingCrit] = useState(null);

  useEffect(() => { fetchSemesters(); }, []);

  const fetchSemesters = async () => {
    setLoading(true);
    try {
      const { data } = await api.get('/semesters');
      setSemesters(data.semesters ?? []);
    } catch {
      toast.error('Failed to load semesters');
    } finally {
      setLoading(false);
    }
  };

  const fetchCriteria = async (semId) => {
    if (!semId) { setCriteria([]); return; }
    setCriteriaLoading(true);
    try {
      const { data } = await api.get(`/semesters/${semId}/criteria`);
      setCriteria(data.criteria ?? []);
    } catch {
      toast.error('Failed to load criteria');
    } finally {
      setCriteriaLoading(false);
    }
  };

  useEffect(() => { fetchCriteria(selectedSemId); }, [selectedSemId]);

  const validateSemester = (f) => {
    const e = {};
    if (!f.name.trim()) e.name = 'Required';
    if (!f.academic_year.trim()) e.academic_year = 'Required';
    if (!f.start_date) e.start_date = 'Required';
    if (!f.end_date) e.end_date = 'Required';
    setErrors(e);
    return Object.keys(e).length === 0;
  };

  const handleCreate = async (e) => {
    e.preventDefault();
    if (!validateSemester(form)) return;
    setSubmitting(true);
    try {
      await api.post('/semesters', form);
      toast.success('Semester created!');
      setCreateOpen(false);
      setForm(SEMESTER_FORM);
      fetchSemesters();
    } catch (err) {
      toast.error(err.response?.data?.message ?? 'Failed to create');
    } finally {
      setSubmitting(false);
    }
  };

  const handleEdit = async (e) => {
    e.preventDefault();
    if (!validateSemester(editModal)) return;
    setSubmitting(true);
    try {
      await api.patch(`/semesters/${editModal.id}`, editModal);
      toast.success('Semester updated!');
      setEditModal(null);
      fetchSemesters();
    } catch (err) {
      toast.error(err.response?.data?.message ?? 'Failed to update');
    } finally {
      setSubmitting(false);
    }
  };

  const addCriterion = async (stage) => {
    const f = addCritForm[stage];
    if (!f.name.trim() || !f.max_marks || !f.weightage) {
      toast.error('Name, max marks, and weightage are required');
      return;
    }
    setAddingCrit(stage);
    try {
      await api.post(`/semesters/${selectedSemId}/criteria`, {
        stage,
        name: f.name,
        description: f.description,
        max_marks: Number(f.max_marks),
        weightage: Number(f.weightage),
      });
      toast.success('Criterion added!');
      setAddCritForm(prev => ({ ...prev, [stage]: { ...CRITERION_FORM } }));
      fetchCriteria(selectedSemId);
    } catch (err) {
      toast.error(err.response?.data?.message ?? 'Failed to add criterion');
    } finally {
      setAddingCrit(null);
    }
  };

  const deleteCriterion = async (id) => {
    setDeletingCrit(id);
    try {
      await api.delete(`/criteria/${id}`);
      toast.success('Criterion deleted');
      fetchCriteria(selectedSemId);
    } catch (err) {
      toast.error(err.response?.data?.message ?? 'Failed to delete');
    } finally {
      setDeletingCrit(null);
    }
  };

  const SemesterFormFields = ({ data, onChange }) => (
    <div className="space-y-4">
      <Input label="Semester Name" required value={data.name} onChange={e => onChange({ ...data, name: e.target.value })} error={errors.name} placeholder="e.g. Semester 2 2024-25" />
      <div className="grid grid-cols-2 gap-4">
        <Input label="Academic Year" required value={data.academic_year} onChange={e => onChange({ ...data, academic_year: e.target.value })} error={errors.academic_year} placeholder="e.g. 2024-25" />
        <Select label="Term" required value={data.term} onChange={e => onChange({ ...data, term: e.target.value })}>
          <option value="odd">Odd</option>
          <option value="even">Even</option>
          <option value="summer">Summer</option>
        </Select>
      </div>
      <div className="grid grid-cols-2 gap-4">
        <Input label="Start Date" type="date" required value={data.start_date} onChange={e => onChange({ ...data, start_date: e.target.value })} error={errors.start_date} />
        <Input label="End Date" type="date" required value={data.end_date} onChange={e => onChange({ ...data, end_date: e.target.value })} error={errors.end_date} />
      </div>
      <Input label="Mentor Request Deadline" type="date" value={data.mentor_request_deadline || ''} onChange={e => onChange({ ...data, mentor_request_deadline: e.target.value })} />
      <Select label="Status" value={data.status || 'upcoming'} onChange={e => onChange({ ...data, status: e.target.value })}>
        <option value="upcoming">Upcoming</option>
        <option value="active">Active</option>
        <option value="completed">Completed</option>
        <option value="archived">Archived</option>
      </Select>
    </div>
  );

  const stageCriteria = criteria.filter(c => c.stage === criteriaTab);
  const totalWeightage = stageCriteria.reduce((sum, c) => sum + Number(c.weightage), 0);

  return (
    <div className="p-6 max-w-7xl mx-auto space-y-8">
      <PageHeader
        title="Semesters & Criteria"
        subtitle="Manage academic semesters and evaluation criteria"
        action={
          <Button variant="primary" onClick={() => { setCreateOpen(true); setForm(SEMESTER_FORM); setErrors({}); }}>
            <Plus size={16} /> Create Semester
          </Button>
        }
      />

      {/* Semesters Table */}
      {loading ? (
        <PageLoader />
      ) : semesters.length === 0 ? (
        <EmptyState icon={Calendar} title="No semesters" description="Create the first semester to get started." />
      ) : (
        <Card className="p-0">
          <Table>
            <thead className="bg-slate-50 border-b border-slate-200">
              <tr>
                <Th>Name</Th>
                <Th>Academic Year</Th>
                <Th>Term</Th>
                <Th>Start</Th>
                <Th>End</Th>
                <Th>Deadline</Th>
                <Th>Status</Th>
                <Th></Th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {semesters.map(s => (
                <tr key={s.id} className="hover:bg-slate-50">
                  <Td><span className="font-medium text-sm">{s.name}</span></Td>
                  <Td><span className="text-sm">{s.academic_year}</span></Td>
                  <Td><span className="text-sm capitalize">{s.term}</span></Td>
                  <Td><span className="text-sm text-slate-500">{formatDate(s.start_date)}</span></Td>
                  <Td><span className="text-sm text-slate-500">{formatDate(s.end_date)}</span></Td>
                  <Td><span className="text-sm text-slate-500">{formatDate(s.mentor_request_deadline)}</span></Td>
                  <Td><Badge status={s.status}>{s.status}</Badge></Td>
                  <Td>
                    <Button variant="secondary" size="sm" onClick={() => { setEditModal({ ...s }); setErrors({}); }}>Edit</Button>
                  </Td>
                </tr>
              ))}
            </tbody>
          </Table>
        </Card>
      )}

      {/* Evaluation Criteria Section */}
      <div className="space-y-5">
        <div className="flex items-center justify-between">
          <h2 className="text-lg font-semibold text-slate-900">Evaluation Criteria</h2>
          <select
            className="px-3 py-2 text-sm bg-white border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-orange-500 min-w-[220px]"
            value={selectedSemId}
            onChange={e => setSelectedSemId(e.target.value)}
          >
            <option value="">Select a semester...</option>
            {semesters.map(s => <option key={s.id} value={s.id}>{s.name}</option>)}
          </select>
        </div>

        {selectedSemId && (
          <div className="space-y-4">
            <Tabs
              tabs={[{ id: 'midterm', label: 'Midterm' }, { id: 'endterm', label: 'Endterm' }]}
              active={criteriaTab}
              onChange={setCriteriaTab}
            />

            {criteriaLoading ? <PageLoader /> : (
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                {/* Criteria List */}
                <div className="space-y-3">
                  {totalWeightage !== 100 && stageCriteria.length > 0 && (
                    <Alert type="warning">
                      <AlertTriangle size={14} className="inline mr-1" />
                      Total weightage is {totalWeightage}% (should be 100%)
                    </Alert>
                  )}
                  {stageCriteria.length === 0 ? (
                    <div className="text-center py-8 text-slate-400 text-sm">
                      No {criteriaTab} criteria yet.
                    </div>
                  ) : (
                    stageCriteria.map(c => (
                      <Card key={c.id} className="relative">
                        <div className="flex items-start justify-between gap-2">
                          <div>
                            <p className="font-medium text-sm text-slate-900">{c.name}</p>
                            {c.description && <p className="text-xs text-slate-500 mt-0.5">{c.description}</p>}
                            <div className="flex gap-3 mt-2 text-xs">
                              <span className="text-slate-600">Max: <strong>{c.max_marks}</strong></span>
                              <span className="text-slate-600">Weight: <strong>{c.weightage}%</strong></span>
                            </div>
                          </div>
                          <button
                            onClick={() => deleteCriterion(c.id)}
                            disabled={deletingCrit === c.id}
                            className="p-1 text-slate-400 hover:text-red-500 transition-colors"
                          >
                            <Trash2 size={15} />
                          </button>
                        </div>
                      </Card>
                    ))
                  )}
                </div>

                {/* Add Criterion Form */}
                <Card>
                  <h3 className="font-medium text-sm text-slate-700 mb-4">Add {criteriaTab} criterion</h3>
                  <div className="space-y-3">
                    <Input
                      label="Name"
                      required
                      value={addCritForm[criteriaTab].name}
                      onChange={e => setAddCritForm(f => ({ ...f, [criteriaTab]: { ...f[criteriaTab], name: e.target.value } }))}
                      placeholder="e.g. Presentation Quality"
                    />
                    <Input
                      label="Description"
                      value={addCritForm[criteriaTab].description}
                      onChange={e => setAddCritForm(f => ({ ...f, [criteriaTab]: { ...f[criteriaTab], description: e.target.value } }))}
                      placeholder="Brief description..."
                    />
                    <div className="grid grid-cols-2 gap-3">
                      <Input
                        label="Max Marks"
                        type="number"
                        min={1}
                        required
                        value={addCritForm[criteriaTab].max_marks}
                        onChange={e => setAddCritForm(f => ({ ...f, [criteriaTab]: { ...f[criteriaTab], max_marks: e.target.value } }))}
                      />
                      <Input
                        label="Weightage %"
                        type="number"
                        min={1}
                        max={100}
                        required
                        value={addCritForm[criteriaTab].weightage}
                        onChange={e => setAddCritForm(f => ({ ...f, [criteriaTab]: { ...f[criteriaTab], weightage: e.target.value } }))}
                      />
                    </div>
                    <Button
                      variant="primary"
                      className="w-full"
                      loading={addingCrit === criteriaTab}
                      onClick={() => addCriterion(criteriaTab)}
                    >
                      <Plus size={15} /> Add Criterion
                    </Button>
                  </div>
                </Card>
              </div>
            )}
          </div>
        )}
      </div>

      {/* Create Modal */}
      <Modal open={createOpen} onClose={() => setCreateOpen(false)} title="Create Semester" maxWidth="max-w-lg">
        <form onSubmit={handleCreate} className="space-y-4">
          <SemesterFormFields data={form} onChange={setForm} />
          <div className="flex justify-end gap-3 pt-2">
            <Button variant="secondary" type="button" onClick={() => setCreateOpen(false)}>Cancel</Button>
            <Button variant="primary" type="submit" loading={submitting}>Create Semester</Button>
          </div>
        </form>
      </Modal>

      {/* Edit Modal */}
      <Modal open={!!editModal} onClose={() => setEditModal(null)} title="Edit Semester" maxWidth="max-w-lg">
        {editModal && (
          <form onSubmit={handleEdit} className="space-y-4">
            <SemesterFormFields data={editModal} onChange={setEditModal} />
            <div className="flex justify-end gap-3 pt-2">
              <Button variant="secondary" type="button" onClick={() => setEditModal(null)}>Cancel</Button>
              <Button variant="primary" type="submit" loading={submitting}>Save Changes</Button>
            </div>
          </form>
        )}
      </Modal>
    </div>
  );
}

