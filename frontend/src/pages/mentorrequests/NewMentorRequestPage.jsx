import { useState, useEffect } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import toast from 'react-hot-toast';
import { Send } from 'lucide-react';
import api from '../../services/api';
import {
  PageHeader, Card, Button, Input, Textarea, Select, Alert, PageLoader,
} from '../../components/ui/index.jsx';

export default function NewMentorRequestPage() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const prefillFacultyId = searchParams.get('faculty_id');

  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [faculty, setFaculty] = useState(null);
  const [semesters, setSemesters] = useState([]);
  const [form, setForm] = useState({
    faculty_id: prefillFacultyId || '',
    proposed_title: '',
    proposed_desc: '',
    proposed_domain: '',
    difficulty_level: 'intermediate',
    semester_id: '',
  });
  const [errors, setErrors] = useState({});

  useEffect(() => {
    const init = async () => {
      setLoading(true);
      const [facRes, semRes] = await Promise.allSettled([
        prefillFacultyId ? api.get(`/faculty/${prefillFacultyId}`) : Promise.resolve(null),
        api.get('/semesters'),
      ]);
      if (facRes.status === 'fulfilled' && facRes.value) {
        setFaculty(facRes.value.data.faculty ?? facRes.value.data);
      }
      if (semRes.status === 'fulfilled') {
        const sems = semRes.value.data.semesters ?? [];
        setSemesters(sems);
        const active = sems.find(s => s.status === 'active');
        if (active) setForm(f => ({ ...f, semester_id: active.id }));
      }
      setLoading(false);
    };
    init();
  }, [prefillFacultyId]);

  const validate = () => {
    const e = {};
    if (!form.faculty_id) e.faculty_id = 'Please select a faculty';
    if (!form.proposed_title.trim()) e.proposed_title = 'Title is required';
    if (!form.proposed_desc.trim()) e.proposed_desc = 'Description is required';
    if (!form.proposed_domain.trim()) e.proposed_domain = 'Domain is required';
    if (!form.semester_id) e.semester_id = 'Please select a semester';
    setErrors(e);
    return Object.keys(e).length === 0;
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!validate()) return;
    setSubmitting(true);
    try {
      await api.post('/mentor-requests', {
        ...form,
        faculty_id: Number(form.faculty_id),
        semester_id: Number(form.semester_id),
      });
      toast.success('Mentorship request submitted successfully!');
      navigate('/mentor-requests');
    } catch (err) {
      toast.error(err.response?.data?.message ?? 'Failed to submit request');
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) return <PageLoader />;

  const activeSemesters = semesters.filter(s => ['active', 'upcoming'].includes(s.status));

  return (
    <div className="p-6 max-w-2xl mx-auto space-y-6">
      <PageHeader
        title="New Mentor Request"
        subtitle="Submit a mentorship request to a faculty member"
      />

      {faculty && (
        <Card className="bg-orange-50 border-orange-100">
          <div>
            <p className="text-sm font-medium text-slate-700">Requesting mentorship from:</p>
            <p className="font-semibold text-slate-900 mt-1">{faculty.first_name} {faculty.last_name}</p>
            <p className="text-sm text-slate-500">{faculty.designation} · {faculty.department}</p>
          </div>
        </Card>
      )}

      <Card>
        <form onSubmit={handleSubmit} className="space-y-5">
          {!prefillFacultyId && (
            <Input
              label="Faculty ID"
              required
              value={form.faculty_id}
              onChange={e => setForm(f => ({ ...f, faculty_id: e.target.value }))}
              error={errors.faculty_id}
              placeholder="Enter faculty user ID"
              type="number"
            />
          )}

          <Select
            label="Semester"
            required
            value={form.semester_id}
            onChange={e => setForm(f => ({ ...f, semester_id: e.target.value }))}
            error={errors.semester_id}
          >
            <option value="">Select semester...</option>
            {activeSemesters.map(s => (
              <option key={s.id} value={s.id}>{s.name} ({s.status})</option>
            ))}
            {activeSemesters.length === 0 && semesters.map(s => (
              <option key={s.id} value={s.id}>{s.name}</option>
            ))}
          </Select>

          <Input
            label="Project Title"
            required
            value={form.proposed_title}
            onChange={e => setForm(f => ({ ...f, proposed_title: e.target.value }))}
            error={errors.proposed_title}
            placeholder="Enter your proposed project title"
          />

          <Textarea
            label="Project Description"
            required
            rows={5}
            value={form.proposed_desc}
            onChange={e => setForm(f => ({ ...f, proposed_desc: e.target.value }))}
            error={errors.proposed_desc}
            placeholder="Describe your project idea, objectives, and expected outcomes..."
          />

          <div className="grid grid-cols-2 gap-4">
            <Input
              label="Domain"
              required
              value={form.proposed_domain}
              onChange={e => setForm(f => ({ ...f, proposed_domain: e.target.value }))}
              error={errors.proposed_domain}
              placeholder="e.g. Machine Learning"
            />
            <Select
              label="Difficulty Level"
              value={form.difficulty_level}
              onChange={e => setForm(f => ({ ...f, difficulty_level: e.target.value }))}
            >
              <option value="beginner">Beginner</option>
              <option value="intermediate">Intermediate</option>
              <option value="advanced">Advanced</option>
            </Select>
          </div>

          <Alert type="info">
            Your request will be sent to the faculty for review. You will be notified when they respond.
          </Alert>

          <div className="flex justify-end gap-3">
            <Button variant="secondary" type="button" onClick={() => navigate('/mentor-requests')}>
              Cancel
            </Button>
            <Button variant="primary" type="submit" loading={submitting}>
              <Send size={15} /> Submit Request
            </Button>
          </div>
        </form>
      </Card>
    </div>
  );
}

