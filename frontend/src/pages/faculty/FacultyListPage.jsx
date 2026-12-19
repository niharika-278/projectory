import { useState, useEffect, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import toast from 'react-hot-toast';
import { Users, BookOpen, ChevronRight, Briefcase } from 'lucide-react';
import api from '../../services/api';
import {
  PageHeader, SearchInput, Card, Badge, Button, Pagination,
  EmptyState, PageLoader, Avatar,
} from '../../components/ui/index.jsx';

const DOMAIN_OPTIONS = [
  'All Domains',
  'Machine Learning',
  'Web Development',
  'Data Science',
  'Cybersecurity',
  'IoT',
  'Blockchain',
  'Cloud Computing',
  'Robotics',
  'Natural Language Processing',
  'Computer Vision',
  'Software Engineering',
  'Other',
];

function CapacityBar({ current, max }) {
  const pct = max > 0 ? Math.round((current / max) * 100) : 0;
  const barColor =
    pct > 80
      ? 'bg-red-500'
      : pct >= 60
      ? 'bg-amber-400'
      : 'bg-green-500';
  const textColor =
    pct > 80
      ? 'text-red-600'
      : pct >= 60
      ? 'text-amber-600'
      : 'text-green-600';

  return (
    <div className="space-y-1">
      <div className="flex justify-between text-xs">
        <span className="text-slate-500">Supervision slots</span>
        <span className={`font-medium ${textColor}`}>
          {current}/{max} used
        </span>
      </div>
      <div className="h-1.5 bg-slate-100 rounded-full overflow-hidden">
        <div
          className={`h-full ${barColor} rounded-full transition-all`}
          style={{ width: `${Math.min(pct, 100)}%` }}
        />
      </div>
    </div>
  );
}

function FacultyCard({ faculty, onRequestMentorship }) {
  const name = `${faculty.first_name ?? ''} ${faculty.last_name ?? ''}`.trim() || 'Faculty';
  const domains = Array.isArray(faculty.supervision_domains)
    ? faculty.supervision_domains
    : typeof faculty.supervision_domains === 'string'
    ? faculty.supervision_domains.split(',').map((d) => d.trim()).filter(Boolean)
    : [];
  const expertise = Array.isArray(faculty.expertise)
    ? faculty.expertise
    : typeof faculty.expertise === 'string'
    ? faculty.expertise.split(',').map((e) => e.trim()).filter(Boolean)
    : [];
  const current = faculty.current_load ?? 0;
  const max = faculty.max_supervision_slots ?? 10;

  return (
    <Card className="flex flex-col gap-4 hover:shadow-md transition-shadow">
      {/* Header */}
      <div className="flex items-start gap-3">
        <Avatar name={name} size="lg" />
        <div className="flex-1 min-w-0">
          <h3 className="font-semibold text-slate-900 truncate">{name}</h3>
          <p className="text-sm text-slate-500 truncate">{faculty.designation || 'Faculty'}</p>
          <p className="text-xs text-slate-400 truncate">{faculty.department || '—'}</p>
        </div>
        <Badge status={faculty.is_available ? 'active' : 'inactive'}>
          {faculty.is_available ? 'Available' : 'Unavailable'}
        </Badge>
      </div>

      {/* Expertise tags */}
      {expertise.length > 0 && (
        <div className="flex flex-wrap gap-1.5">
          {expertise.slice(0, 4).map((tag, i) => (
            <span
              key={i}
              className="px-2 py-0.5 text-xs rounded-full bg-orange-50 text-orange-700 border border-orange-100"
            >
              {tag}
            </span>
          ))}
          {expertise.length > 4 && (
            <span className="px-2 py-0.5 text-xs rounded-full bg-slate-100 text-slate-500">
              +{expertise.length - 4}
            </span>
          )}
        </div>
      )}

      {/* Research domains */}
      {domains.length > 0 && (
        <div className="flex flex-wrap gap-1.5">
          {domains.slice(0, 3).map((d, i) => (
            <span
              key={i}
              className="px-2 py-0.5 text-xs rounded-full bg-blue-50 text-blue-700 border border-blue-100"
            >
              {d}
            </span>
          ))}
          {domains.length > 3 && (
            <span className="px-2 py-0.5 text-xs rounded-full bg-slate-100 text-slate-500">
              +{domains.length - 3} more
            </span>
          )}
        </div>
      )}

      {/* Capacity bar */}
      <CapacityBar current={current} max={max} />

      {/* Action */}
      <Button
        variant="primary"
        size="sm"
        className="w-full"
        disabled={!faculty.is_available || current >= max}
        onClick={() => onRequestMentorship(faculty)}
      >
        Request Mentorship
        <ChevronRight size={14} />
      </Button>
    </Card>
  );
}

export default function FacultyListPage() {
  const navigate = useNavigate();
  const [faculty, setFaculty] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [domain, setDomain] = useState('');
  const [page, setPage] = useState(1);
  const [total, setTotal] = useState(0);
  const LIMIT = 12;

  const fetchFaculty = useCallback(async () => {
    setLoading(true);
    try {
      const params = { page, limit: LIMIT };
      if (search) params.search = search;
      if (domain && domain !== 'All Domains') params.domain = domain;
      const { data } = await api.get('/faculty', { params });
      setFaculty(data.rows ?? data.faculty ?? data.data ?? []);
      setTotal(data.total ?? data.count ?? 0);
    } catch (err) {
      toast.error(err.response?.data?.message ?? 'Failed to load faculty list');
    } finally {
      setLoading(false);
    }
  }, [search, domain, page]);

  useEffect(() => {
    const t = setTimeout(fetchFaculty, 300);
    return () => clearTimeout(t);
  }, [fetchFaculty]);

  const handleSearchChange = (val) => {
    setSearch(val);
    setPage(1);
  };

  const handleDomainChange = (e) => {
    setDomain(e.target.value);
    setPage(1);
  };

  const handleRequestMentorship = (f) => {
    navigate(`/mentor-requests/new?faculty_id=${f.user_id}`);
  };

  return (
    <div className="p-6 max-w-7xl mx-auto space-y-6">
      <PageHeader
        title="Browse Faculty"
        subtitle="Find a supervisor for your project"
        action={
          <span className="text-sm text-slate-500">
            {total} faculty member{total !== 1 ? 's' : ''} found
          </span>
        }
      />

      {/* Filters */}
      <div className="flex flex-col sm:flex-row gap-3">
        <SearchInput
          value={search}
          onChange={handleSearchChange}
          placeholder="Search by name or department…"
          className="flex-1"
        />
        <select
          value={domain}
          onChange={handleDomainChange}
          className="px-3 py-2 text-sm bg-white border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-orange-500 focus:border-orange-500 min-w-[180px]"
        >
          {DOMAIN_OPTIONS.map((d) => (
            <option key={d} value={d === 'All Domains' ? '' : d}>
              {d}
            </option>
          ))}
        </select>
      </div>

      {/* Results */}
      {loading ? (
        <PageLoader />
      ) : faculty.length === 0 ? (
        <EmptyState
          icon={Users}
          title="No faculty found"
          description="Try adjusting your search or domain filter."
        />
      ) : (
        <>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
            {faculty.map((f) => (
              <FacultyCard
                key={f.user_id ?? f.id}
                faculty={f}
                onRequestMentorship={handleRequestMentorship}
              />
            ))}
          </div>
          <Pagination
            page={page}
            total={total}
            limit={LIMIT}
            onChange={setPage}
          />
        </>
      )}
    </div>
  );
}
