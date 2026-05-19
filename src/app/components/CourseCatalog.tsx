import { useEffect, useState, useCallback, useRef } from 'react';
import { BookOpen, Plus, Edit2, Search, Archive, Loader2, X, Save, Clock, Award } from 'lucide-react';
import { toast } from 'sonner';
import {
  coursesApi, departmentsApi, enrollmentsApi,
  type Course, type Department, type Profile, type Enrollment,
} from '../../lib/api';
import { PageHeader, Button, Card, EmptyState, ErrorBanner, ConfirmDialog } from './ui/shared';

interface CourseCatalogProps {
  profile: Profile;
  accessToken: string;
  onCourseClick?: (courseId: string) => void;
}

// ─── Course Modal ─────────────────────────────────────────────────────────────

function CourseModal({ course, departments, token, onSave, onClose }: {
  course: Partial<Course> | null;
  departments: Department[];
  token: string;
  onSave: () => void;
  onClose: () => void;
}) {
  const isEdit = Boolean(course?.id);
  const [title, setTitle]             = useState(course?.title ?? '');
  const [description, setDescription] = useState(course?.description ?? '');
  const [departmentId, setDept]       = useState(course?.department_id ?? '');
  const [certMonths, setCertMonths]   = useState(String(course?.cert_validity_months ?? 12));
  const [enrollMonths, setEnrollMonths] = useState(String(course?.enrollment_duration_months ?? 3));
  const [saving, setSaving]           = useState(false);
  const [error, setError]             = useState('');

  const handleSave = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!title.trim())    { setError('Title is required'); return; }
    if (!departmentId)    { setError('Department is required'); return; }
    const cm = parseInt(certMonths, 10);
    const em = parseInt(enrollMonths, 10);
    if (isNaN(cm) || cm < 1)  { setError('Certificate validity must be at least 1 month'); return; }
    if (isNaN(em) || em < 1)  { setError('Enrollment duration must be at least 1 month'); return; }

    setSaving(true); setError('');
    try {
      const payload = {
        title, description, department_id: departmentId,
        cert_validity_months: cm,
        enrollment_duration_months: em,
      };
      if (isEdit && course?.id) {
        await coursesApi.update(course.id, payload, token);
        toast.success('Course updated');
      } else {
        await coursesApi.create(payload, token);
        toast.success('Course created');
      }
      onSave(); onClose();
    } catch (err: any) {
      setError(err.message ?? 'Save failed');
    } finally { setSaving(false); }
  };

  return (
    <div className="fixed inset-0 bg-black/40 flex items-center justify-center z-50 p-4">
      <div className="bg-white rounded-2xl shadow-xl w-full max-w-lg max-h-[90vh] overflow-y-auto">
        <div className="flex items-center justify-between px-6 py-4 border-b border-gray-100 sticky top-0 bg-white">
          <h3 className="text-base font-bold text-gray-900">{isEdit ? 'Edit Course' : 'New Course'}</h3>
          <button onClick={onClose} className="p-1.5 rounded-lg hover:bg-gray-100 text-gray-400"><X className="w-4 h-4" /></button>
        </div>
        <form onSubmit={handleSave} className="p-6 space-y-4">
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1.5">Title <span className="text-red-500">*</span></label>
            <input value={title} onChange={(e) => setTitle(e.target.value)} placeholder="e.g. Fire Safety Fundamentals"
              className="w-full px-3.5 py-2.5 text-sm border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#2596be]/30 focus:border-[#2596be]" />
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1.5">Description</label>
            <textarea value={description} onChange={(e) => setDescription(e.target.value)} rows={3}
              className="w-full px-3.5 py-2.5 text-sm border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#2596be]/30 focus:border-[#2596be] resize-none" />
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1.5">Department <span className="text-red-500">*</span></label>
            <select value={departmentId} onChange={(e) => setDept(e.target.value)}
              className="w-full px-3.5 py-2.5 text-sm border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#2596be]/30 focus:border-[#2596be] bg-white">
              <option value="">Select department…</option>
              {departments.map((d) => <option key={d.id} value={d.id}>{d.name}</option>)}
            </select>
          </div>

          {/* Duration settings */}
          <div className="grid grid-cols-2 gap-4 p-4 bg-gray-50 rounded-xl border border-gray-100">
            <div>
              <label className="block text-xs font-semibold text-gray-600 mb-1.5 flex items-center gap-1.5">
                <Award className="w-3.5 h-3.5 text-[#2596be]" /> Certificate validity (months)
              </label>
              <input type="number" min="1" max="120" value={certMonths} onChange={(e) => setCertMonths(e.target.value)}
                className="w-full px-3 py-2 text-sm border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#2596be]/30 focus:border-[#2596be]" />
              <p className="text-[10px] text-gray-400 mt-1">How long cert stays valid after completion</p>
            </div>
            <div>
              <label className="block text-xs font-semibold text-gray-600 mb-1.5 flex items-center gap-1.5">
                <Clock className="w-3.5 h-3.5 text-[#2596be]" /> Enrollment duration (months)
              </label>
              <input type="number" min="1" max="24" value={enrollMonths} onChange={(e) => setEnrollMonths(e.target.value)}
                className="w-full px-3 py-2 text-sm border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#2596be]/30 focus:border-[#2596be]" />
              <p className="text-[10px] text-gray-400 mt-1">Time trainees have to complete the course</p>
            </div>
          </div>

          {error && <p className="text-sm text-red-600"><span className="font-medium">Error:</span> {error}</p>}

          <div className="flex justify-end gap-3 pt-2">
            <Button variant="secondary" type="button" onClick={onClose}>Cancel</Button>
            <Button type="submit" loading={saving}><Save className="w-3.5 h-3.5" />{isEdit ? 'Save changes' : 'Create course'}</Button>
          </div>
        </form>
      </div>
    </div>
  );
}

// ─── Main ─────────────────────────────────────────────────────────────────────

export function CourseCatalog({ profile, accessToken, onCourseClick }: CourseCatalogProps) {
  const [courses, setCourses]           = useState<Course[]>([]);
  const [departments, setDepartments]   = useState<Department[]>([]);
  const [enrollments, setEnrollments]   = useState<Enrollment[]>([]);
  const [selectedDept, setSelectedDept] = useState('');
  const [searchTerm, setSearchTerm]     = useState('');
  const [debouncedSearch, setDebounced] = useState('');
  const [activeTab, setActiveTab]       = useState<'explore' | 'my-courses'>('explore');
  const [showModal, setShowModal]       = useState(false);
  const [editingCourse, setEditing]     = useState<Course | null>(null);
  const [archiveTarget, setArchive]     = useState<Course | null>(null);
  const [loading, setLoading]           = useState(true);
  const [error, setError]               = useState<string | null>(null);
  const [enrollingId, setEnrollingId]   = useState<string | null>(null);

    const debounceTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);  useEffect(() => {
    clearTimeout(debounceTimer.current);
    debounceTimer.current = setTimeout(() => setDebounced(searchTerm), 350);
    return () => clearTimeout(debounceTimer.current);
  }, [searchTerm]);

  const fetchData = useCallback(async () => {
  setLoading(true); setError(null);
  try {
    let deptFilter: string | undefined;
    
    if (profile.role === 'admin') {
      // Admin can filter by any department or see all
      deptFilter = selectedDept || undefined;
    } else if (profile.role === 'trainee' || profile.role === 'manager') {
      // Trainees and managers are scoped to their department
      deptFilter = profile.department_id || undefined;
    }

    const promises: Promise<any>[] = [
      coursesApi.list(accessToken, {
        department: deptFilter,
        search: debouncedSearch || undefined,
      }),
      departmentsApi.list(accessToken),
    ];
    
    if (profile.role === 'trainee') promises.push(enrollmentsApi.list(accessToken));

    const results = await Promise.all(promises);
    setCourses(results[0]);
    setDepartments(results[1] ?? []);
    if (profile.role === 'trainee') setEnrollments(results[2] ?? []);
  } catch (err: any) {
    setError(err.message ?? 'Failed to load courses');
  } finally { setLoading(false); }
}, [accessToken, selectedDept, debouncedSearch, profile.role, profile.department_id]);

  useEffect(() => { fetchData(); }, [fetchData]);

  // Map courseId → enrollment status for trainees
  const enrollmentMap = new Map(enrollments.map((e) => [e.course_id, e.status]));

  const handleEnroll = async (e: React.MouseEvent, courseId: string) => {
    e.stopPropagation();
    setEnrollingId(courseId);
    try {
      await enrollmentsApi.enroll(courseId, accessToken);
      toast.success('Enrollment request submitted');
      // Optimistic local update
      setEnrollments((prev) => [...prev, { id: '', trainee_id: '', course_id: courseId, status: 'pending', requested_at: new Date().toISOString() }]);
    } catch (err: any) {
      toast.error(err.message ?? 'Enrollment failed');
    } finally { setEnrollingId(null); }
  };

  const handleArchive = async () => {
    if (!archiveTarget) return;
    try {
      await coursesApi.archive(archiveTarget.id, accessToken);
      toast.success(`"${archiveTarget.title}" archived`);
      setArchive(null); fetchData();
    } catch (err: any) { toast.error(err.message ?? 'Archive failed'); }
  };

  // For trainees: filter by tab
  const displayedCourses = (() => {
    if (profile.role !== 'trainee') return courses;
    const completed = new Set(enrollments.filter((e) => e.status === 'completed').map((e) => e.course_id));
    const enrolled  = new Set(enrollments.filter((e) => ['pending','enrolled'].includes(e.status)).map((e) => e.course_id));

    // Always hide completed courses
    const visible = courses.filter((c) => !completed.has(c.id));

    if (activeTab === 'my-courses') return visible.filter((c) => enrolled.has(c.id));
    return visible.filter((c) => !enrolled.has(c.id)); // explore = unenrolled
  })();

  const myCourseCount = profile.role === 'trainee'
    ? enrollments.filter((e) => ['pending','enrolled'].includes(e.status)).length
    : 0;

  return (
    <div className="p-6 max-w-6xl space-y-5">
      <PageHeader
        title="Course Catalog"
        subtitle="Browse and enroll in available training courses"
        action={
          profile.role === 'admin' ? (
            <Button onClick={() => { setEditing(null); setShowModal(true); }}>
              <Plus className="w-4 h-4" /> Add course
            </Button>
          ) : undefined
        }
      />

      {/* Trainee tabs */}
      {profile.role === 'trainee' && (
        <div className="flex gap-2">
          {[
            { key: 'explore' as const, label: 'Explore courses' },
            { key: 'my-courses' as const, label: `My courses${myCourseCount > 0 ? ` (${myCourseCount})` : ''}` },
          ].map(({ key, label }) => (
            <button key={key} onClick={() => setActiveTab(key)}
              className={`px-4 py-2 rounded-lg text-sm font-semibold transition-colors ${
                activeTab === key ? 'bg-[#2596be] text-white' : 'bg-white border border-gray-200 text-gray-600 hover:bg-gray-50'}`}>
              {label}
            </button>
          ))}
        </div>
      )}

      {/* Filters */}
      <div className="flex flex-col sm:flex-row gap-3">
        <div className="relative flex-1">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
          <input type="search" placeholder="Search courses…" value={searchTerm} onChange={(e) => setSearchTerm(e.target.value)}
            className="w-full pl-9 pr-4 py-2.5 text-sm border border-gray-200 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-[#2596be]/30 focus:border-[#2596be]" />
        </div>
        {/* Dept filter only for admins — trainees/managers are scoped server-side */}
        {profile.role === 'admin' && (
          <select value={selectedDept} onChange={(e) => setSelectedDept(e.target.value)}
            className="w-full sm:w-56 px-3.5 py-2.5 text-sm border border-gray-200 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-[#2596be]/30 focus:border-[#2596be]">
            <option value="">All departments</option>
            {departments.map((d) => <option key={d.id} value={d.id}>{d.name}</option>)}
          </select>
        )}
      </div>

      {error && <ErrorBanner message={error} onRetry={fetchData} />}

      {loading ? (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {[1,2,3,4,5,6].map((i) => <div key={i} className="animate-pulse bg-white border border-gray-200 rounded-xl p-5 h-48" />)}
        </div>
      ) : displayedCourses.length === 0 ? (
        <EmptyState icon={BookOpen}
          message={
            activeTab === 'my-courses'
              ? 'No active enrollments. Browse "Explore courses" to get started.'
              : 'No courses match your search.'
          } />
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {displayedCourses.map((course) => {
            const enrollStatus = enrollmentMap.get(course.id);
            return (
              <Card key={course.id} className="p-5 flex flex-col cursor-pointer hover:shadow-md hover:border-gray-300 transition-all group">
                <div onClick={() => onCourseClick?.(course.id)} className="flex-1">
                  <div className="flex items-start justify-between mb-3">
                    <div className="w-10 h-10 rounded-xl bg-blue-50 flex items-center justify-center flex-shrink-0">
                      <BookOpen className="w-5 h-5 text-[#2596be]" />
                    </div>
                    {profile.role === 'admin' && (
                      <div className="flex gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
                        <button onClick={(e) => { e.stopPropagation(); setEditing(course); setShowModal(true); }}
                          className="p-1.5 rounded-lg hover:bg-gray-100 text-gray-400 hover:text-gray-700" title="Edit">
                          <Edit2 className="w-3.5 h-3.5" />
                        </button>
                        <button onClick={(e) => { e.stopPropagation(); setArchive(course); }}
                          className="p-1.5 rounded-lg hover:bg-gray-100 text-gray-400 hover:text-red-600" title="Archive">
                          <Archive className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    )}
                  </div>
                  <h3 className="text-sm font-semibold text-gray-900 mb-1.5 leading-snug group-hover:text-[#2596be] transition-colors">
                    {course.title}
                  </h3>
                  <p className="text-xs text-gray-500 line-clamp-2 leading-relaxed">
                    {course.description || 'No description provided.'}
                  </p>
                  {/* Duration chips */}
                  {profile.role === 'admin' && (
                    <div className="flex gap-2 mt-2 flex-wrap">
                      <span className="inline-flex items-center gap-1 text-[10px] text-gray-400">
                        <Award className="w-3 h-3" />{course.cert_validity_months}mo cert
                      </span>
                      <span className="inline-flex items-center gap-1 text-[10px] text-gray-400">
                        <Clock className="w-3 h-3" />{course.enrollment_duration_months}mo access
                      </span>
                    </div>
                  )}
                </div>

                <div className="mt-4 pt-3 border-t border-gray-100 flex items-center justify-between">
                  <span className="text-[10px] uppercase tracking-wider font-semibold text-gray-400 bg-gray-100 px-2 py-1 rounded">
                    {course.departments?.name ?? 'General'}
                  </span>

                  {/* Enroll button with state-aware rendering */}
                  {profile.role === 'trainee' && !enrollStatus && (
                    <button onClick={(e) => handleEnroll(e, course.id)} disabled={enrollingId === course.id}
                      className="flex items-center gap-1.5 px-3 py-1.5 bg-[#2596be] text-white text-xs font-semibold rounded-lg hover:bg-[#1f7a9c] disabled:opacity-60 transition-colors">
                      {enrollingId === course.id && <Loader2 className="w-3 h-3 animate-spin" />}
                      Enroll
                    </button>
                  )}
                  {profile.role === 'trainee' && enrollStatus === 'pending' && (
                    <span className="px-3 py-1.5 bg-yellow-100 text-yellow-700 text-xs font-semibold rounded-lg border border-yellow-200">
                      Pending
                    </span>
                  )}
                  {profile.role === 'trainee' && enrollStatus === 'enrolled' && (
                    <span className="px-3 py-1.5 bg-green-100 text-green-700 text-xs font-semibold rounded-lg border border-green-200">
                      Enrolled
                    </span>
                  )}
                </div>
              </Card>
            );
          })}
        </div>
      )}

      {showModal && (
        <CourseModal course={editingCourse} departments={departments} token={accessToken}
          onSave={fetchData} onClose={() => { setShowModal(false); setEditing(null); }} />
      )}
      {archiveTarget && (
        <ConfirmDialog title="Archive course?"
          message={`"${archiveTarget.title}" will be hidden from the catalog.`}
          confirmLabel="Archive" dangerous onConfirm={handleArchive} onCancel={() => setArchive(null)} />
      )}
    </div>
  );
}