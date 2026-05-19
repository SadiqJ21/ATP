import { useEffect, useState, useCallback } from 'react';
import { Archive, RotateCcw, Trash2, BookOpen, Search } from 'lucide-react';
import { toast } from 'sonner';
import { coursesApi, type Course, type Profile } from '../../lib/api';
import {
  PageHeader, Card, Button, EmptyState, ErrorBanner, PageSpinner, ConfirmDialog,
} from './ui/shared';

interface ArchivedCoursesProps {
  profile: Profile;
  accessToken: string;
  onCourseClick?: (courseId: string) => void;
}

export function ArchivedCourses({ profile, accessToken, onCourseClick }: ArchivedCoursesProps) {
  const [courses, setCourses] = useState<Course[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [searchTerm, setSearchTerm] = useState('');
  const [restoreTarget, setRestoreTarget] = useState<Course | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<Course | null>(null);
  const [actionLoading, setActionLoading] = useState<string | null>(null);

  // Redirect non-admins if not authorized to view this page
  if (profile.role !== 'admin') {
    return (
      <div className="p-6">
        <ErrorBanner message="You do not have permission to view this page." />
      </div>
    );
  }

  // Fetch archived courses
  const fetchArchived = useCallback(async () => {
    setError(null);
    try {
      const data = await coursesApi.list(accessToken, { status: 'archived' });
      setCourses(data);
    } catch (err: any) {
      setError(err.message ?? 'Failed to load archived courses');
    } finally {
      setLoading(false);
    }
  }, [accessToken]);

  useEffect(() => { fetchArchived(); }, [fetchArchived]);
  
  const handleRestore = async () => {
    if (!restoreTarget) return;
    setActionLoading(restoreTarget.id);
    try {
      await coursesApi.archive(restoreTarget.id, accessToken, true /* restore */);
      toast.success(`"${restoreTarget.title}" restored to catalog`);
      setRestoreTarget(null);
      fetchArchived();
    } catch (err: any) {
      toast.error(err.message ?? 'Restore failed');
    } finally {
      setActionLoading(null);
    }
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    setActionLoading(deleteTarget.id);
    try {
      await coursesApi.delete(deleteTarget.id, accessToken);
      toast.success(`"${deleteTarget.title}" permanently deleted`);
      setDeleteTarget(null);
      fetchArchived();
    } catch (err: any) {
      // e.g. 409 if enrollments/certs exist
      toast.error(err.message ?? 'Delete failed');
    } finally {
      setActionLoading(null);
    }
  };

  const filtered = courses.filter((c) =>
    c.title.toLowerCase().includes(searchTerm.toLowerCase()) ||
    c.departments?.name?.toLowerCase().includes(searchTerm.toLowerCase()),
  );

  if (loading) return <PageSpinner />;

  return (
    <div className="p-6 max-w-5xl space-y-5">
      <PageHeader
        title="Archived Courses"
        subtitle="Restore courses to the catalog or permanently delete them"
        action={
          <div className="flex items-center gap-2 px-3 py-1.5 bg-amber-50 border border-amber-200
                          text-amber-700 text-xs font-semibold rounded-lg">
            <Archive className="w-3.5 h-3.5" />
            {courses.length} archived
          </div>
        }
      />

      {error && <ErrorBanner message={error} onRetry={fetchArchived} />}

      {/* Search */}
      {courses.length > 0 && (
        <div className="relative max-w-sm">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
          <input
            type="search"
            placeholder="Search archived courses…"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="w-full pl-9 pr-4 py-2.5 text-sm border border-gray-200 rounded-lg bg-white
                       focus:outline-none focus:ring-2 focus:ring-[#2596be]/30 focus:border-[#2596be]"
          />
        </div>
      )}

      {/* List */}
      {filtered.length === 0 ? (
        <EmptyState
          icon={Archive}
          message={
            courses.length === 0
              ? 'No archived courses. Archive a course from the course catalog to see it here.'
              : 'No courses match your search.'
          }
        />
      ) : (
        <div className="space-y-3">
          {filtered.map((course) => (
            <Card key={course.id} className="p-5">
              <div className="flex items-start gap-4">
                {/* Icon */}
                <div className="w-10 h-10 rounded-xl bg-gray-100 flex items-center justify-center flex-shrink-0 mt-0.5">
                  <BookOpen className="w-5 h-5 text-gray-400" />
                </div>

                {/* Info */}
                <div
                  className="flex-1 min-w-0 cursor-pointer"
                  onClick={() => onCourseClick?.(course.id)}
                >
                  <h3 className="text-sm font-bold text-gray-700 hover:text-[#2596be] transition-colors">
                    {course.title}
                  </h3>
                  {course.departments?.name && (
                    <span className="inline-block mt-1 text-[10px] uppercase tracking-wider
                                     font-semibold text-gray-400 bg-gray-100 px-2 py-0.5 rounded">
                      {course.departments.name}
                    </span>
                  )}
                  {course.description && (
                    <p className="text-xs text-gray-400 mt-1.5 line-clamp-1">{course.description}</p>
                  )}
                </div>

                {/* Actions */}
                <div className="flex items-center gap-2 flex-shrink-0">
                  <Button
                    variant="secondary"
                    size="sm"
                    loading={actionLoading === course.id}
                    onClick={() => setRestoreTarget(course)}
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                    Restore
                  </Button>
                  <button
                    onClick={() => setDeleteTarget(course)}
                    disabled={actionLoading === course.id}
                    title="Permanently delete"
                    className="p-1.5 rounded-lg text-gray-400 hover:text-red-600
                               hover:bg-red-50 transition-colors disabled:opacity-50"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            </Card>
          ))}
        </div>
      )}

      {/* Restore confirm */}
      {restoreTarget && (
        <ConfirmDialog
          title="Restore course?"
          message={`"${restoreTarget.title}" will become visible in the active course catalog again.`}
          confirmLabel="Restore"
          onConfirm={handleRestore}
          onCancel={() => setRestoreTarget(null)}
        />
      )}

      {/* Delete confirm */}
      {deleteTarget && (
        <ConfirmDialog
          title="Permanently delete course?"
          message={`This will irreversibly delete "${deleteTarget.title}" and all its resources. If the course has enrollments or certifications it cannot be deleted — archive it instead.`}
          confirmLabel="Delete permanently"
          dangerous
          onConfirm={handleDelete}
          onCancel={() => setDeleteTarget(null)}
        />
      )}
    </div>
  );
}