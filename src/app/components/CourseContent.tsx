import { useEffect, useState, useCallback } from 'react';
import {
  ArrowLeft, FileText, Video, File, CheckCircle,
  Upload, Trash2, Download, Archive, RotateCcw, Loader2, ExternalLink,
  Users, BookOpen, Clock, Award, Search, UserCircle, Link2, X,
} from 'lucide-react';
import { toast } from 'sonner';
import jsPDF from 'jspdf';
import {
  coursesApi, progressApi, enrollmentsApi, certificationsApi,
  type Course, type CourseResource, type CourseProgress,
  type CompletionStatus, type Enrollment, type Profile,
} from '../../lib/api';
import {
  Button, Card, CardHeader, ErrorBanner, PageSpinner, ConfirmDialog, StatusPill,
} from './ui/shared';

interface CourseContentProps {
  courseId: string;
  profile: Profile;
  accessToken: string;
  onBack: () => void;
}

type ActiveTab = 'content' | 'participants';

// ─── Helpers ──────────────────────────────────────────────────────────────────

function fileIcon(type: CourseResource['file_type']) {
  if (type === 'video') return Video;
  if (type === 'pdf')   return FileText;
  return File;
}

function resourceLabel(resource: CourseResource) {
  if (resource.title) return resource.title;
  const base = resource.file_url.split('/').pop() ?? 'Resource';
  return base.replace(/^\d+_/, '');
}

function generateCertificatePDF(
  profileName: string,
  courseTitle: string,
  issuedDate: Date,
  expiryDate: Date,
): jsPDF {
  const doc = new jsPDF({ orientation: 'landscape', unit: 'mm', format: 'a4' });

  doc.setFillColor(245, 250, 253);
  doc.rect(0, 0, 297, 210, 'F');
  doc.setFillColor(37, 150, 190);
  doc.rect(0, 0, 297, 8, 'F');
  doc.rect(0, 202, 297, 8, 'F');
  doc.setFillColor(37, 150, 190, 0.15);
  doc.rect(0, 8, 6, 194, 'F');
  doc.rect(291, 8, 6, 194, 'F');

  doc.setTextColor(37, 150, 190);
  doc.setFontSize(36);
  doc.setFont('helvetica', 'bold');
  doc.text('Certificate of Completion', 148.5, 55, { align: 'center' });

  doc.setDrawColor(37, 150, 190);
  doc.setLineWidth(0.5);
  doc.line(60, 62, 237, 62);

  doc.setTextColor(100, 100, 100);
  doc.setFontSize(13);
  doc.setFont('helvetica', 'normal');
  doc.text('This certifies that', 148.5, 78, { align: 'center' });

  doc.setTextColor(30, 30, 30);
  doc.setFontSize(26);
  doc.setFont('helvetica', 'bold');
  doc.text(profileName, 148.5, 95, { align: 'center' });

  doc.setTextColor(100, 100, 100);
  doc.setFontSize(13);
  doc.setFont('helvetica', 'normal');
  doc.text('has successfully completed', 148.5, 110, { align: 'center' });

  doc.setTextColor(37, 150, 190);
  doc.setFontSize(20);
  doc.setFont('helvetica', 'bold');
  doc.text(courseTitle, 148.5, 126, { align: 'center' });

  doc.setTextColor(120, 120, 120);
  doc.setFontSize(11);
  doc.setFont('helvetica', 'normal');
  doc.text(
    `Issued: ${issuedDate.toLocaleDateString('en-GB')}   ·   Valid until: ${expiryDate.toLocaleDateString('en-GB')}`,
    148.5, 150, { align: 'center' },
  );

  doc.setFontSize(9);
  doc.setTextColor(160, 160, 160);
  doc.text('Alba Training Portal', 148.5, 196, { align: 'center' });

  return doc;
}

// ─── Resource Row ─────────────────────────────────────────────────────────────

function ResourceRow({
  resource, completed, canAccess, isAdmin, isManager, courseId, token, onMarkComplete, onDelete,
}: {
  resource: CourseResource;
  completed: boolean;
  canAccess: boolean;
  isAdmin: boolean;
  isManager: boolean;
  courseId: string;
  token: string;
  onMarkComplete: (id: string) => void;
  onDelete: (id: string) => void;
}) {
  const [fetchingUrl, setFetchingUrl] = useState(false);
  const isLink = resource.resource_type === 'link';
  const Icon   = isLink ? Link2 : fileIcon(resource.file_type);

  const handleOpen = async () => {
    setFetchingUrl(true);
    try {
      const { signed_url } = await coursesApi.getResourceUrl(courseId, resource.id, token);
      window.open(signed_url, '_blank', 'noopener,noreferrer');
    } catch (err: any) {
      toast.error(err.message ?? 'Could not open file');
    } finally {
      setFetchingUrl(false);
    }
  };

  return (
    <div className={`flex items-center gap-3 p-4 rounded-xl border transition-colors ${
      completed ? 'bg-green-50/60 border-green-200' : 'bg-gray-50 border-gray-200 hover:bg-gray-100/70'
    }`}>
      <div className={`w-9 h-9 rounded-lg flex items-center justify-center flex-shrink-0 ${
        completed ? 'bg-green-100' : 'bg-white border border-gray-200'
      }`}>
        <Icon className={`w-[18px] h-[18px] ${completed ? 'text-green-600' : 'text-gray-500'}`} />
      </div>

      <div className="flex-1 min-w-0">
        <p className="text-sm font-medium text-gray-800 truncate">{resourceLabel(resource)}</p>
        <p className="text-xs text-gray-400 uppercase tracking-wide mt-0.5">
          {isLink ? 'Link' : resource.file_type}
        </p>
      </div>

      {completed && <CheckCircle className="w-[18px] h-[18px] text-green-500 flex-shrink-0" />}

      <div className="flex items-center gap-1.5 flex-shrink-0">
        {canAccess && (
          <button
            onClick={handleOpen}
            disabled={fetchingUrl}
            title={isLink ? 'Open link' : 'Open file'}
            className="flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-[#2596be]
                       bg-blue-50 hover:bg-blue-100 rounded-lg transition-colors disabled:opacity-60"
          >
            {fetchingUrl
              ? <Loader2 className="w-3.5 h-3.5 animate-spin" />
              : <ExternalLink className="w-3.5 h-3.5" />}
            {isLink ? 'Open link' : 'Open'}
          </button>
        )}

        {!completed && canAccess && !isAdmin && !isManager && (
          <button
            onClick={() => onMarkComplete(resource.id)}
            className="px-2.5 py-1.5 text-xs font-medium text-white bg-[#2596be]
                       hover:bg-[#1f7a9c] rounded-lg transition-colors"
          >
            Mark done
          </button>
        )}

        {isAdmin && (
          <button
            onClick={() => onDelete(resource.id)}
            title="Delete resource"
            className="p-1.5 rounded-lg text-gray-400 hover:text-red-600 hover:bg-red-50 transition-colors"
          >
            <Trash2 className="w-3.5 h-3.5" />
          </button>
        )}
      </div>
    </div>
  );
}

// ─── Participants Tab ─────────────────────────────────────────────────────────

const STATUS_CONFIG: Record<string, { label: string; cls: string }> = {
  pending:   { label: 'Pending',   cls: 'bg-yellow-50 text-yellow-700 border-yellow-200' },
  enrolled:  { label: 'Enrolled',  cls: 'bg-blue-50   text-blue-700   border-blue-200'   },
  completed: { label: 'Completed', cls: 'bg-green-50  text-green-700  border-green-200'  },
  rejected:  { label: 'Rejected',  cls: 'bg-red-50    text-red-700    border-red-200'    },
};

function ParticipantsTab({
  courseId,
  accessToken,
}: {
  courseId: string;
  accessToken: string;
}) {
  const [enrollments, setEnrollments]   = useState<Enrollment[]>([]);
  const [loading, setLoading]           = useState(true);
  const [error, setError]               = useState<string | null>(null);
  const [search, setSearch]             = useState('');
  const [statusFilter, setStatusFilter] = useState<string>('all');

  const fetchParticipants = useCallback(async () => {
    setError(null);
    try {
      const all = await enrollmentsApi.list(accessToken);
      setEnrollments(all.filter((e) => e.course_id === courseId));
    } catch (err: any) {
      setError(err.message ?? 'Failed to load participants');
    } finally {
      setLoading(false);
    }
  }, [courseId, accessToken]);

  useEffect(() => { fetchParticipants(); }, [fetchParticipants]);

  const statusCounts = enrollments.reduce<Record<string, number>>((acc, e) => {
    acc[e.status] = (acc[e.status] ?? 0) + 1;
    return acc;
  }, {});

  const filtered = enrollments.filter((e) => {
    const name  = e.profiles?.full_name?.toLowerCase() ?? '';
    const email = e.profiles?.email?.toLowerCase() ?? '';
    const q     = search.toLowerCase();
    return (
      (statusFilter === 'all' || e.status === statusFilter) &&
      (!search || name.includes(q) || email.includes(q))
    );
  });

  if (loading) {
    return (
      <div className="p-5 space-y-3 animate-pulse">
        {[1, 2, 3].map((i) => (
          <div key={i} className="flex items-center gap-3 p-3 bg-gray-50 rounded-xl">
            <div className="w-9 h-9 rounded-full bg-gray-200 flex-shrink-0" />
            <div className="flex-1 space-y-2">
              <div className="h-3 bg-gray-200 rounded w-36" />
              <div className="h-3 bg-gray-100 rounded w-48" />
            </div>
            <div className="h-6 w-20 bg-gray-200 rounded-full" />
          </div>
        ))}
      </div>
    );
  }

  if (error) {
    return (
      <div className="p-5">
        <ErrorBanner message={error} onRetry={fetchParticipants} />
      </div>
    );
  }

  return (
    <div className="p-5 space-y-4">
      {/* Status filter chips */}
      <div className="flex gap-2 flex-wrap">
        {(['all', 'enrolled', 'pending', 'completed', 'rejected'] as const).map((key) => {
          const count = key === 'all' ? enrollments.length : (statusCounts[key] ?? 0);
          if (key !== 'all' && count === 0) return null;
          const label = key === 'all' ? 'All' : STATUS_CONFIG[key]?.label ?? key;
          return (
            <button
              key={key}
              onClick={() => setStatusFilter(key)}
              className={`flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold
                          border transition-colors ${
                statusFilter === key
                  ? 'bg-[#2596be] text-white border-[#2596be]'
                  : 'bg-white text-gray-600 border-gray-200 hover:bg-gray-50'
              }`}
            >
              {label}
              <span className={`px-1.5 py-px rounded-full text-[10px] font-bold ${
                statusFilter === key ? 'bg-white/25 text-white' : 'bg-gray-100 text-gray-500'
              }`}>
                {count}
              </span>
            </button>
          );
        })}
      </div>

      {/* Search */}
      {enrollments.length > 0 && (
        <div className="relative">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400 pointer-events-none" />
          <input
            type="search"
            placeholder="Search by name or email…"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="w-full pl-9 pr-4 py-2 text-sm border border-gray-200 rounded-lg bg-white
                       focus:outline-none focus:ring-2 focus:ring-[#2596be]/30 focus:border-[#2596be]"
          />
        </div>
      )}

      {/* Empty state */}
      {filtered.length === 0 && (
        <div className="flex flex-col items-center justify-center py-12 text-center text-gray-400 gap-2">
          <Users className="w-9 h-9 opacity-25" />
          <p className="text-sm">
            {enrollments.length === 0
              ? 'No one has enrolled in this course yet.'
              : 'No participants match your filters.'}
          </p>
        </div>
      )}

      {/* Participant rows */}
      {filtered.length > 0 && (
        <ul className="divide-y divide-gray-100">
          {filtered.map((enrollment) => {
            const cfg      = STATUS_CONFIG[enrollment.status];
            const name     = enrollment.profiles?.full_name ?? '—';
            const email    = enrollment.profiles?.email ?? '';
            const initials = name.split(' ').map((n) => n[0]).slice(0, 2).join('').toUpperCase();

            const requestedAt = new Date(enrollment.requested_at).toLocaleDateString('en-GB');
            const reviewedAt  = enrollment.reviewed_at
              ? new Date(enrollment.reviewed_at).toLocaleDateString('en-GB')
              : null;
            const expiresAt = (enrollment as any).expires_at
              ? new Date((enrollment as any).expires_at).toLocaleDateString('en-GB')
              : null;

            return (
              <li key={enrollment.id} className="flex items-start gap-4 py-4 first:pt-0 last:pb-0">
                {/* Avatar */}
                <div className="w-9 h-9 rounded-full bg-gradient-to-br from-[#2596be] to-[#1a7a9e]
                                flex items-center justify-center flex-shrink-0 shadow-sm mt-0.5">
                  <span className="text-[11px] font-bold text-white select-none">{initials}</span>
                </div>

                {/* Details */}
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-semibold text-gray-800 truncate">{name}</p>
                  <p className="text-xs text-gray-400 truncate">{email}</p>

                  {/* Meta row */}
                  <div className="flex items-center gap-3 mt-1.5 flex-wrap">
                    <span className="text-[11px] text-gray-400 flex items-center gap-1">
                      <Clock className="w-3 h-3 flex-shrink-0" />
                      Requested {requestedAt}
                    </span>
                    {reviewedAt && (
                      <span className="text-[11px] text-gray-400 flex items-center gap-1">
                        <CheckCircle className="w-3 h-3 flex-shrink-0" />
                        Reviewed {reviewedAt}
                      </span>
                    )}
                    {expiresAt && enrollment.status === 'enrolled' && (
                      <span className="text-[11px] text-gray-400 flex items-center gap-1">
                        <Award className="w-3 h-3 flex-shrink-0" />
                        Access until {expiresAt}
                      </span>
                    )}
                  </div>

                  {/* Manager feedback */}
                  {enrollment.manager_feedback && (
                    <p className="text-[11px] text-gray-400 mt-1 italic">
                      "{enrollment.manager_feedback}"
                    </p>
                  )}
                </div>

                {/* Status badge */}
                <span className={`mt-0.5 flex-shrink-0 px-2.5 py-1 rounded-full text-[11px]
                                  font-semibold border ${cfg?.cls}`}>
                  {cfg?.label ?? enrollment.status}
                </span>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}

// ─── Main Component ───────────────────────────────────────────────────────────

export function CourseContent({ courseId, profile, accessToken, onBack }: CourseContentProps) {
  const [course, setCourse]               = useState<Course | null>(null);
  const [progress, setProgress]           = useState<CourseProgress[]>([]);
  const [completion, setCompletion]       = useState<CompletionStatus | null>(null);
  const [enrollment, setEnrollment]       = useState<Enrollment | null>(null);
  const [loading, setLoading]             = useState(true);
  const [error, setError]                 = useState<string | null>(null);
  const [uploading, setUploading]         = useState(false);
  const [generatingCert, setGenerating]   = useState(false);
  const [deleteTarget, setDeleteTarget]   = useState<string | null>(null);
  const [archiveConfirm, setArchiveConfirm] = useState(false);
  const [activeTab, setActiveTab]         = useState<ActiveTab>('content');
  const [showLinkModal, setShowLinkModal] = useState(false);
  const [linkTitle, setLinkTitle]         = useState('');
  const [linkUrl, setLinkUrl]             = useState('');
  const [linkError, setLinkError]         = useState('');
  const [savingLink, setSavingLink]       = useState(false);

  const isAdmin          = profile.role === 'admin';
  const isManager        = profile.role === 'manager';
  const canSeeParticipants = isAdmin || isManager;

  const fetchAll = useCallback(async () => {
    setError(null);
    try {
      const [courseData, progressData, completionData, enrollmentsData] = await Promise.all([
        coursesApi.get(courseId, accessToken),
        isAdmin ? Promise.resolve([]) : progressApi.get(courseId, accessToken),
        isAdmin ? Promise.resolve(null) : progressApi.checkCompletion(courseId, accessToken),
        isAdmin ? Promise.resolve([]) : enrollmentsApi.list(accessToken),
      ]);

      setCourse(courseData);
      setProgress(progressData as CourseProgress[]);
      setCompletion(completionData);

      const found = (enrollmentsData as Enrollment[]).find(
        (e) => e.course_id === courseId,
      ) ?? null;
      setEnrollment(found);
    } catch (err: any) {
      setError(err.message ?? 'Failed to load course');
    } finally {
      setLoading(false);
    }
  }, [courseId, accessToken, isAdmin]);

  useEffect(() => { fetchAll(); }, [fetchAll]);

  const handleUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    e.target.value = '';
    setUploading(true);
    try {
      await coursesApi.uploadResource(courseId, file, accessToken);
      toast.success('Resource uploaded');
      fetchAll();
    } catch (err: any) {
      toast.error(err.message ?? 'Upload failed');
    } finally {
      setUploading(false);
    }
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    try {
      await coursesApi.deleteResource(deleteTarget, accessToken);
      toast.success('Resource deleted');
      setDeleteTarget(null);
      fetchAll();
    } catch (err: any) {
      toast.error(err.message ?? 'Delete failed');
    }
  };

  const handleMarkComplete = async (resourceId: string) => {
    try {
      await progressApi.markComplete(courseId, resourceId, accessToken);
      toast.success('Marked as complete');
      fetchAll();
    } catch (err: any) {
      toast.error(err.message ?? 'Failed to update progress');
    }
  };

  const handleAddLink = async () => {
    setLinkError('');
    if (!linkTitle.trim()) { setLinkError('Title is required'); return; }
    if (!linkUrl.trim())   { setLinkError('URL is required'); return; }
    try { new URL(linkUrl.startsWith('http') ? linkUrl : `https://${linkUrl}`); }
    catch { setLinkError('Please enter a valid URL'); return; }

    setSavingLink(true);
    try {
      const normalised = linkUrl.startsWith('http') ? linkUrl : `https://${linkUrl}`;
      await coursesApi.uploadLink(courseId, linkTitle.trim(), normalised, accessToken);
      toast.success('Link added');
      setShowLinkModal(false);
      setLinkTitle(''); setLinkUrl(''); setLinkError('');
      fetchAll();
    } catch (err: any) {
      setLinkError(err.message ?? 'Failed to add link');
    } finally {
      setSavingLink(false);
    }
  };

  const handleDurationUpdate = async (
    field: 'cert_validity_months' | 'enrollment_duration_months',
    raw: string,
    label: string,
  ) => {
    const val = parseInt(raw, 10);
    if (isNaN(val) || val < 1) { toast.error(`${label} must be at least 1`); return; }
    try {
      await coursesApi.update(courseId, { [field]: val } as Partial<Course>, accessToken);
      toast.success(`${label} updated`);
      fetchAll();
    } catch {
      toast.error('Update failed');
    }
  };

  const handleArchiveToggle = async () => {
    if (!course) return;
    const restore = course.status === 'archived';
    try {
      await coursesApi.archive(courseId, accessToken, restore);
      toast.success(restore ? 'Course restored' : 'Course archived');
      setArchiveConfirm(false);
      onBack();
    } catch (err: any) {
      toast.error(err.message ?? 'Action failed');
    }
  };

  const handleDownloadCertificate = async () => {
    if (!course || !profile) return;
    setGenerating(true);
    try {
      const issuedDate = new Date();
      const expiryDate = new Date();
      // Use the course-specific validity setting, not a hardcoded year
      const validityMonths = course.cert_validity_months ?? 12;
      expiryDate.setMonth(expiryDate.getMonth() + validityMonths);

      const doc      = generateCertificatePDF(profile.full_name, course.title, issuedDate, expiryDate);
      const pdfBlob  = doc.output('blob');
      const certName = `${course.title.replace(/\s+/g, '_')}_certificate.pdf`;
      const certFile = Object.assign(pdfBlob, {
        name: certName, lastModified: Date.now(), webkitRelativePath: '',
      }) as File;

      const { path } = await certificationsApi.upload(certFile, accessToken);
      await certificationsApi.create(courseId, path, accessToken);
      doc.save(certName);
      toast.success('Certificate saved and downloaded!');
      await fetchAll();
    } catch (err: any) {
      toast.error(err.message ?? 'Failed to generate certificate');
    } finally {
      setGenerating(false);
    }
  };

  // ── Derived ──
  const isEnrolled       = enrollment?.status === 'enrolled' || enrollment?.status === 'completed';
  const hasCompleted     = enrollment?.status === 'completed';
  const canAccessContent = isAdmin || isManager || isEnrolled;
  const resources        = course?.course_resources ?? [];
  const progressPct      = completion && completion.totalResources > 0
    ? Math.round((completion.completedResources / completion.totalResources) * 100)
    : 0;
  const isResourceCompleted = (id: string) =>
    progress.some((p) => p.resource_id === id && p.completed);

  if (loading) return <PageSpinner />;

  if (error) {
    return (
      <div className="p-6">
        <button onClick={onBack} className="flex items-center gap-1.5 text-sm text-[#2596be] hover:underline mb-4">
          <ArrowLeft className="w-4 h-4" /> Back to courses
        </button>
        <ErrorBanner message={error} onRetry={fetchAll} />
      </div>
    );
  }

  if (!course) return null;

  const TABS: { id: ActiveTab; label: string; icon: React.ElementType }[] = [
    { id: 'content',      label: 'Course Content', icon: BookOpen },
    ...(canSeeParticipants
      ? [{ id: 'participants' as ActiveTab, label: 'Participants', icon: Users }]
      : []),
  ];

  return (
    <div className="p-6 space-y-5 max-w-4xl">
      {/* ── Top bar ── */}
      <div className="flex items-center justify-between flex-wrap gap-3">
        <button
          onClick={onBack}
          className="flex items-center gap-1.5 text-sm font-medium text-[#2596be] hover:underline"
        >
          <ArrowLeft className="w-4 h-4" />
          Back to courses
        </button>

        {isAdmin && (
          <div className="flex items-center gap-2 flex-wrap">
            {/* Upload file */}
            <label className={`flex items-center gap-2 px-3 py-1.5 text-sm font-medium rounded-lg
              cursor-pointer transition-colors
              ${uploading
                ? 'bg-gray-100 text-gray-400 cursor-not-allowed'
                : 'bg-[#2596be] text-white hover:bg-[#1f7a9c]'}`}
            >
              {uploading
                ? <><Loader2 className="w-3.5 h-3.5 animate-spin" /> Uploading…</>
                : <><Upload className="w-3.5 h-3.5" /> Upload file</>}
              <input
                type="file"
                onChange={handleUpload}
                disabled={uploading}
                className="hidden"
                accept=".pdf,.doc,.docx,.mp4,.mov,.avi,.webm"
              />
            </label>

            {/* Add link */}
            <Button variant="secondary" size="sm" onClick={() => { setLinkError(''); setShowLinkModal(true); }}>
              <Link2 className="w-3.5 h-3.5" /> Add link
            </Button>

            {/* Archive / Restore */}
            <Button
              variant={course.status === 'archived' ? 'secondary' : 'ghost'}
              size="sm"
              onClick={() => setArchiveConfirm(true)}
            >
              {course.status === 'archived'
                ? <><RotateCcw className="w-3.5 h-3.5" /> Restore</>
                : <><Archive className="w-3.5 h-3.5" /> Archive</>}
            </Button>
          </div>
        )}
      </div>

      {/* ── Course header ── */}
      <Card className="overflow-hidden">
        <div className="h-1.5 bg-gradient-to-r from-[#2596be] to-[#1a7a9e]" />
        <div className="p-6 space-y-4">
          <div className="flex items-center gap-2 mb-2 flex-wrap">
            <StatusPill status={course.status} />
            {course.departments?.name && (
              <span className="text-[10px] uppercase tracking-wider font-semibold
                               text-gray-400 bg-gray-100 px-2 py-1 rounded">
                {course.departments.name}
              </span>
            )}
          </div>
          <h1 className="text-2xl font-bold text-gray-900">{course.title}</h1>
          {course.description && (
            <p className="text-sm text-gray-500 mt-2 leading-relaxed">{course.description}</p>
          )}

          {/* Duration controls — admin only */}
          {isAdmin && (
            <div className="flex items-center gap-6 flex-wrap p-3 bg-gray-50 border border-gray-100 rounded-xl mt-4">
              <div className="flex items-center gap-2 text-sm">
                <Award className="w-4 h-4 text-[#2596be] flex-shrink-0" />
                <span className="text-gray-600 font-medium whitespace-nowrap">Certificate validity</span>
                <input
                  type="number" min="1" max="120"
                  defaultValue={course.cert_validity_months ?? 12}
                  onBlur={(e) => handleDurationUpdate('cert_validity_months', e.target.value, 'Certificate validity')}
                  className="w-16 px-2 py-1 border border-gray-300 rounded-lg text-sm text-center
                             focus:outline-none focus:ring-2 focus:ring-[#2596be]/30 focus:border-[#2596be]"
                />
                <span className="text-gray-500">months</span>
              </div>
              <div className="flex items-center gap-2 text-sm">
                <Clock className="w-4 h-4 text-[#2596be] flex-shrink-0" />
                <span className="text-gray-600 font-medium whitespace-nowrap">Enrollment access</span>
                <input
                  type="number" min="1" max="24"
                  defaultValue={course.enrollment_duration_months ?? 3}
                  onBlur={(e) => handleDurationUpdate('enrollment_duration_months', e.target.value, 'Enrollment access')}
                  className="w-16 px-2 py-1 border border-gray-300 rounded-lg text-sm text-center
                             focus:outline-none focus:ring-2 focus:ring-[#2596be]/30 focus:border-[#2596be]"
                />
                <span className="text-gray-500">months</span>
              </div>
              <p className="text-[11px] text-gray-400 w-full -mt-1">
                Changes apply to future enrollments and certificates only.
              </p>
            </div>
          )}

          {!isAdmin && !isManager && (
            <div className={`mt-4 flex items-center gap-2 px-4 py-2.5 rounded-lg text-sm font-medium ${
              isEnrolled
                ? 'bg-green-50 text-green-700 border border-green-200'
                : 'bg-yellow-50 text-yellow-700 border border-yellow-200'
            }`}>
              {isEnrolled
                ? <><CheckCircle className="w-4 h-4" /> You are enrolled in this course</>
                : <>You are not enrolled — request enrollment from the course catalog</>}
            </div>
          )}
        </div>
      </Card>

      {/* ── Tab bar (admins + managers only) ── */}
      {canSeeParticipants && (
        <div className="flex gap-1 bg-gray-100 p-1 rounded-xl w-fit">
          {TABS.map(({ id, label, icon: Icon }) => (
            <button
              key={id}
              onClick={() => setActiveTab(id)}
              className={`flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-medium
                          transition-all duration-150 ${
                activeTab === id
                  ? 'bg-white text-gray-900 shadow-sm'
                  : 'text-gray-500 hover:text-gray-700'
              }`}
            >
              <Icon className="w-4 h-4" />
              {label}
            </button>
          ))}
        </div>
      )}

      {/* ══ CONTENT TAB ══ */}
      {activeTab === 'content' && (
        <>
          {!canAccessContent && (
            <Card className="p-8 text-center">
              <UserCircle className="w-10 h-10 text-gray-300 mx-auto mb-2" />
              <p className="text-gray-500 text-sm">
                Enroll in this course to access course materials.
              </p>
            </Card>
          )}

          {canAccessContent && !isAdmin && !isManager && completion && completion.totalResources > 0 && (
            <Card>
              <CardHeader title="Your Progress" />
              <div className="p-5 space-y-4">
                <div className="flex items-center gap-4">
                  <div className="flex-1 bg-gray-100 rounded-full h-3 overflow-hidden">
                    <div
                      className="bg-[#2596be] h-3 rounded-full transition-all duration-500"
                      style={{ width: `${progressPct}%` }}
                    />
                  </div>
                  <span className="text-sm font-semibold text-gray-700 whitespace-nowrap">
                    {completion.completedResources} / {completion.totalResources}
                  </span>
                  <span className="text-sm font-bold text-[#2596be]">{progressPct}%</span>
                </div>

                {completion.allCompleted && !hasCompleted && (
                  <div className="flex items-center justify-between p-4 bg-green-50 border border-green-200 rounded-xl flex-wrap gap-3">
                    <div className="flex items-center gap-2.5 text-green-800">
                      <CheckCircle className="w-5 h-5" />
                      <span className="text-sm font-semibold">
                        All materials complete — claim your certificate!
                      </span>
                    </div>
                    <Button onClick={handleDownloadCertificate} loading={generatingCert}>
                      <Download className="w-3.5 h-3.5" />
                      Download certificate
                    </Button>
                  </div>
                )}

                {hasCompleted && (
                  <div className="flex items-center gap-2.5 p-4 bg-blue-50 border border-blue-200 rounded-xl text-blue-800">
                    <CheckCircle className="w-5 h-5" />
                    <span className="text-sm font-semibold">
                      Course completed — certificate saved to your profile.
                    </span>
                  </div>
                )}
              </div>
            </Card>
          )}

          {canAccessContent && (
            <Card>
              <CardHeader title={`Course Resources (${resources.length})`} />
              <div className="p-5">
                {resources.length === 0 ? (
                  <p className="text-sm text-gray-400 text-center py-8">
                    {isAdmin
                      ? 'No resources yet — upload files using the button above.'
                      : 'No resources available for this course yet.'}
                  </p>
                ) : (
                  <div className="space-y-2.5">
                    {resources.map((resource) => (
                      <ResourceRow
                        key={resource.id}
                        resource={resource}
                        completed={isResourceCompleted(resource.id)}
                        canAccess={canAccessContent}
                        isAdmin={isAdmin}
                        isManager={isManager}
                        courseId={courseId}
                        token={accessToken}
                        onMarkComplete={handleMarkComplete}
                        onDelete={(id) => setDeleteTarget(id)}
                      />
                    ))}
                  </div>
                )}
              </div>
            </Card>
          )}
        </>
      )}

      {/* ══ PARTICIPANTS TAB ══ */}
      {activeTab === 'participants' && canSeeParticipants && (
        <Card>
          <CardHeader title="Enrolled Participants" />
          <ParticipantsTab courseId={courseId} accessToken={accessToken} />
        </Card>
      )}

      {/* ── Link modal ── */}
      {showLinkModal && (
        <div className="fixed inset-0 bg-black/40 flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-2xl shadow-xl w-full max-w-md">
            <div className="flex items-center justify-between px-6 py-4 border-b border-gray-100">
              <h3 className="text-base font-bold text-gray-900">Add link resource</h3>
              <button
                onClick={() => setShowLinkModal(false)}
                className="p-1.5 rounded-lg hover:bg-gray-100 text-gray-400 transition-colors"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="p-6 space-y-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1.5">
                  Title <span className="text-red-500">*</span>
                </label>
                <input
                  value={linkTitle}
                  onChange={(e) => setLinkTitle(e.target.value)}
                  placeholder="e.g. Teams recording – Session 1"
                  autoFocus
                  className="w-full px-3.5 py-2.5 text-sm border border-gray-300 rounded-lg
                             focus:outline-none focus:ring-2 focus:ring-[#2596be]/30 focus:border-[#2596be]"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1.5">
                  URL <span className="text-red-500">*</span>
                </label>
                <input
                  value={linkUrl}
                  onChange={(e) => setLinkUrl(e.target.value)}
                  placeholder="https://teams.microsoft.com/…"
                  className="w-full px-3.5 py-2.5 text-sm border border-gray-300 rounded-lg
                             focus:outline-none focus:ring-2 focus:ring-[#2596be]/30 focus:border-[#2596be]"
                />
                <p className="text-[11px] text-gray-400 mt-1">Teams recordings, SharePoint links, YouTube, etc.</p>
              </div>
              {linkError && (
                <p className="text-sm text-red-600 bg-red-50 border border-red-100 rounded-lg px-3 py-2">
                  {linkError}
                </p>
              )}
              <div className="flex justify-end gap-3 pt-1">
                <Button variant="secondary" onClick={() => setShowLinkModal(false)}>Cancel</Button>
                <Button onClick={handleAddLink} loading={savingLink}>
                  <Link2 className="w-3.5 h-3.5" /> Add link
                </Button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ── Dialogs ── */}
      {deleteTarget && (
        <ConfirmDialog
          title="Delete resource?"
          message="This will permanently remove the file and cannot be undone."
          confirmLabel="Delete"
          dangerous
          onConfirm={handleDelete}
          onCancel={() => setDeleteTarget(null)}
        />
      )}

      {archiveConfirm && (
        <ConfirmDialog
          title={course.status === 'archived' ? 'Restore course?' : 'Archive course?'}
          message={
            course.status === 'archived'
              ? 'This course will become visible in the catalog again.'
              : 'This course will be hidden from the catalog. Existing enrollments are unaffected.'
          }
          confirmLabel={course.status === 'archived' ? 'Restore' : 'Archive'}
          dangerous={course.status !== 'archived'}
          onConfirm={handleArchiveToggle}
          onCancel={() => setArchiveConfirm(false)}
        />
      )}
    </div>
  );
}