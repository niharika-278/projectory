import { useState, useEffect } from 'react';
import toast from 'react-hot-toast';
import { Briefcase, Save, Plus, X } from 'lucide-react';
import api from '../../services/api';
import { useAuth } from '../../context/AuthContext';
import {
  PageHeader, Card, Button, Input, Textarea, Badge,
  PageLoader, InfoRow, Alert,
} from '../../components/ui/index.jsx';

export default function FacultyProfilePage() {
  const { user } = useAuth();
  const [profile, setProfile] = useState(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [editing, setEditing] = useState(false);
  const [form, setForm] = useState({});
  const [expertiseInput, setExpertiseInput] = useState('');

  useEffect(() => {
    fetchProfile();
  }, []);

  const fetchProfile = async () => {
    setLoading(true);
    try {
      const { data } = await api.get('/faculty/my-load');
      setProfile(data.profile ?? data);
      const p = data.profile ?? data;
      setForm({
        designation: p.designation || '',
        department: p.department || '',
        expertise: Array.isArray(p.expertise) ? p.expertise : (p.expertise?.split(',').map(e => e.trim()).filter(Boolean) ?? []),
        supervision_domains: p.supervision_domains || '',
        max_supervision_slots: p.max_supervision_slots ?? 10,
        is_available: p.is_available ?? true,
        bio: p.bio || '',
      });
    } catch {
      // fallback to get profile from faculty list
      try {
        const { data } = await api.get(`/faculty/${user.id}`);
        const p = data.faculty ?? data;
        setProfile(p);
        setForm({
          designation: p.designation || '',
          department: p.department || '',
          expertise: Array.isArray(p.expertise) ? p.expertise : (p.expertise?.split(',').map(e => e.trim()).filter(Boolean) ?? []),
          supervision_domains: p.supervision_domains || '',
          max_supervision_slots: p.max_supervision_slots ?? 10,
          is_available: p.is_available ?? true,
          bio: p.bio || '',
        });
      } catch (err) {
        toast.error('Failed to load profile');
      }
    } finally {
      setLoading(false);
    }
  };

  const handleSave = async () => {
    setSaving(true);
    try {
      const payload = {
        ...form,
        expertise: form.expertise,
        is_available: Boolean(form.is_available),
        max_supervision_slots: Number(form.max_supervision_slots),
      };
      await api.put('/faculty/profile', payload);
      toast.success('Profile updated successfully');
      setEditing(false);
      fetchProfile();
    } catch (err) {
      toast.error(err.response?.data?.message ?? 'Failed to update profile');
    } finally {
      setSaving(false);
    }
  };

  const addExpertise = () => {
    const tag = expertiseInput.trim();
    if (tag && !form.expertise.includes(tag)) {
      setForm(f => ({ ...f, expertise: [...f.expertise, tag] }));
    }
    setExpertiseInput('');
  };

  const removeExpertise = (tag) => {
    setForm(f => ({ ...f, expertise: f.expertise.filter(e => e !== tag) }));
  };

  if (loading) return <PageLoader />;

  const name = `${user.first_name} ${user.last_name}`;

  return (
    <div className="p-6 max-w-4xl mx-auto space-y-6">
      <PageHeader
        title="My Profile"
        subtitle="Manage your faculty profile and supervision settings"
        action={
          editing ? (
            <div className="flex gap-2">
              <Button variant="secondary" onClick={() => setEditing(false)}>Cancel</Button>
              <Button variant="primary" loading={saving} onClick={handleSave}>
                <Save size={16} /> Save Changes
              </Button>
            </div>
          ) : (
            <Button variant="primary" onClick={() => setEditing(true)}>Edit Profile</Button>
          )
        }
      />

      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        {/* Left: basic info */}
        <Card className="md:col-span-1 space-y-4">
          <div className="flex flex-col items-center text-center gap-3">
            <div className="w-20 h-20 rounded-full bg-orange-100 text-orange-700 flex items-center justify-center text-2xl font-bold">
              {user.first_name?.[0]}{user.last_name?.[0]}
            </div>
            <div>
              <h2 className="font-semibold text-slate-900 text-lg">{name}</h2>
              <p className="text-sm text-slate-500">{profile?.designation || 'Faculty'}</p>
              <p className="text-xs text-slate-400">{user.email}</p>
            </div>
            <Badge status={profile?.is_available ? 'active' : 'inactive'}>
              {profile?.is_available ? 'Available for Supervision' : 'Not Available'}
            </Badge>
          </div>
          <div className="pt-2 border-t border-slate-100">
            <InfoRow label="Department" value={profile?.department || '—'} />
            <InfoRow label="Slots" value={`${profile?.current_load ?? 0} / ${profile?.max_supervision_slots ?? 10} used`} />
          </div>
        </Card>

        {/* Right: editable details */}
        <Card className="md:col-span-2 space-y-5">
          {editing ? (
            <>
              <div className="grid grid-cols-2 gap-4">
                <Input
                  label="Designation"
                  value={form.designation}
                  onChange={e => setForm(f => ({ ...f, designation: e.target.value }))}
                  placeholder="e.g. Assistant Professor"
                />
                <Input
                  label="Department"
                  value={form.department}
                  onChange={e => setForm(f => ({ ...f, department: e.target.value }))}
                />
              </div>
              <div className="grid grid-cols-2 gap-4">
                <Input
                  label="Max Supervision Slots"
                  type="number"
                  min={1}
                  max={50}
                  value={form.max_supervision_slots}
                  onChange={e => setForm(f => ({ ...f, max_supervision_slots: e.target.value }))}
                />
                <div className="space-y-1">
                  <label className="block text-sm font-medium text-slate-700">Available for Supervision</label>
                  <select
                    className="w-full px-3 py-2 text-sm bg-white border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-orange-500"
                    value={form.is_available ? 'yes' : 'no'}
                    onChange={e => setForm(f => ({ ...f, is_available: e.target.value === 'yes' }))}
                  >
                    <option value="yes">Yes — accepting students</option>
                    <option value="no">No — not accepting</option>
                  </select>
                </div>
              </div>
              <Textarea
                label="Supervision Domains"
                value={form.supervision_domains}
                onChange={e => setForm(f => ({ ...f, supervision_domains: e.target.value }))}
                placeholder="Machine Learning, Web Development, IoT..."
                rows={2}
              />
              <div className="space-y-2">
                <label className="block text-sm font-medium text-slate-700">Expertise Tags</label>
                <div className="flex gap-2">
                  <input
                    type="text"
                    value={expertiseInput}
                    onChange={e => setExpertiseInput(e.target.value)}
                    onKeyDown={e => e.key === 'Enter' && (e.preventDefault(), addExpertise())}
                    placeholder="Add a tag and press Enter"
                    className="flex-1 px-3 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-orange-500"
                  />
                  <Button variant="secondary" size="sm" onClick={addExpertise}>
                    <Plus size={16} />
                  </Button>
                </div>
                <div className="flex flex-wrap gap-2">
                  {form.expertise.map((tag, i) => (
                    <span key={i} className="flex items-center gap-1 px-2 py-1 text-xs bg-orange-50 text-orange-700 border border-orange-100 rounded-full">
                      {tag}
                      <button onClick={() => removeExpertise(tag)} className="hover:text-red-500">
                        <X size={12} />
                      </button>
                    </span>
                  ))}
                </div>
              </div>
            </>
          ) : (
            <>
              <InfoRow label="Designation" value={profile?.designation || '—'} />
              <InfoRow label="Department" value={profile?.department || '—'} />
              <InfoRow label="Supervision Domains" value={profile?.supervision_domains || '—'} />
              <InfoRow
                label="Expertise"
                value={
                  profile?.expertise && (Array.isArray(profile.expertise) ? profile.expertise : profile.expertise?.split(',').map(e => e.trim())).filter(Boolean).length > 0
                    ? (
                      <div className="flex flex-wrap gap-1.5">
                        {(Array.isArray(profile.expertise) ? profile.expertise : profile.expertise?.split(',').map(e => e.trim())).filter(Boolean).map((tag, i) => (
                          <span key={i} className="px-2 py-0.5 text-xs bg-orange-50 text-orange-700 border border-orange-100 rounded-full">{tag}</span>
                        ))}
                      </div>
                    )
                    : '—'
                }
              />
              <InfoRow
                label="Max Slots"
                value={`${profile?.max_supervision_slots ?? 10} slots (${profile?.current_load ?? 0} in use)`}
              />
              <InfoRow label="Available" value={profile?.is_available ? 'Yes — accepting students' : 'No — not accepting'} />
            </>
          )}
        </Card>
      </div>
    </div>
  );
}

