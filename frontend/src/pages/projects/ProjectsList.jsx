import { useState, useEffect, useCallback } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import toast from 'react-hot-toast';
import { FolderKanban, ChevronRight } from 'lucide-react';
import api from '../../services/api';
import { useAuth } from '../../context/AuthContext';
import {
  PageHeader, SearchInput, Card, Badge, Button, Pagination,
  EmptyState, PageLoader, Table, Th, Td, Avatar,
} from '../../components/ui/index.jsx';

const formatDate = (d) => d ? new Date(d).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' }) : '—';

export default function ProjectsList() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [projects, setProjects] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const [total, setTotal] = useState(0);
  const LIMIT = 15;

  const fetchProjects = useCallback(async () => {
    setLoading(true);
    try {
      const params = { page, limit: LIMIT };
      if (search) params.search = search;
      const { data } = await api.get('/projects', { params });
      setProjects(data.rows ?? data.projects ?? []);
      setTotal(data.total ?? 0);
    } catch (err) {
      toast.error(err.response?.data?.message ?? 'Failed to load projects');
    } finally {
      setLoading(false);
    }
  }, [search, page]);

  useEffect(() => {
    const t = setTimeout(fetchProjects, 300);
    return () => clearTimeout(t);
  }, [fetchProjects]);

  const handleSearchChange = (val) => {
    setSearch(val);
    setPage(1);
  };

  return (
    <div className="p-6 max-w-7xl mx-auto space-y-6">
      <PageHeader
        title="Projects"
        subtitle={user?.role === 'student' ? 'Your team projects' : 'All projects'}
      />

      <div className="flex gap-3">
        <SearchInput
          value={search}
          onChange={handleSearchChange}
          placeholder="Search projects..."
          className="flex-1 max-w-sm"
        />
      </div>

      {loading ? (
        <PageLoader />
      ) : projects.length === 0 ? (
        <EmptyState
          icon={FolderKanban}
          title="No projects found"
          description={
            user?.role === 'student'
              ? 'Your team does not have a project yet. Submit a mentor request to get started.'
              : 'No projects match your search.'
          }
        />
      ) : (
        <Card className="p-0">
          <Table>
            <thead className="bg-slate-50 border-b border-slate-200">
              <tr>
                <Th>Project</Th>
                <Th>Domain</Th>
                <Th>Mentor</Th>
                <Th>Status</Th>
                <Th>Semester</Th>
                <Th></Th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {projects.map((p) => (
                <tr key={p.id} className="hover:bg-slate-50 transition-colors">
                  <Td>
                    <div>
                      <p className="font-medium text-slate-900">{p.title}</p>
                      {p.difficulty_level && (
                        <p className="text-xs text-slate-400 mt-0.5 capitalize">{p.difficulty_level}</p>
                      )}
                    </div>
                  </Td>
                  <Td>
                    <span className="text-sm">{p.domain || '—'}</span>
                  </Td>
                  <Td>
                    {p.mentor_first ? (
                      <div className="flex items-center gap-2">
                        <Avatar name={`${p.mentor_first} ${p.mentor_last}`} size="sm" />
                        <span className="text-sm">{p.mentor_first} {p.mentor_last}</span>
                      </div>
                    ) : (
                      <span className="text-slate-400 text-sm">—</span>
                    )}
                  </Td>
                  <Td>
                    <Badge status={p.overall_status || p.topic_status || 'pending'}>
                      {(p.overall_status || p.topic_status || 'pending').replace(/_/g, ' ')}
                    </Badge>
                  </Td>
                  <Td>
                    <span className="text-sm text-slate-500">
                      {p.semesters?.[0]?.semester_name || '—'}
                    </span>
                  </Td>
                  <Td>
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => navigate(`/projects/${p.id}`)}
                    >
                      View <ChevronRight size={14} />
                    </Button>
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
    </div>
  );
}

