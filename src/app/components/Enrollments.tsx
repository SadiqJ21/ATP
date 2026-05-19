import { useEffect, useState, useCallback } from 'react';
import {
  CheckCircle, XCircle, Clock, Award, BookOpen,
  MessageSquare, X, ChevronRight,
} from 'lucide-react';
import { toast } from 'sonner';
import { enrollmentsApi, type Enrollment, type Profile } from '../../lib/api';
import {
  PageHeader, Card, Button, StatusPill, EmptyState, ErrorBanner, PageSpinner,
} from './ui/shared';

interface EnrollmentsProps {
  profile: Profile;
  accessToken: string;
  isManager?: boolean;
  onCourseClick?: (courseId: string) => void;
}

const STATUS_ICONS: Record<string, React.ElementType> = {
  pending:   Clock,
  enrolled:  CheckCircle,
  rejected:  XCircle,
  completed: Award,
};

// ─── Feedback / Review Modal ──────────────────────────────────────────────────

function ReviewModal({
  enrollment,
  onSubmit,
  onClose,
}: {
  enrollment: Enrollment;
  onSubmit: (status: 'enrolled' | 'rejected', feedback: string) => Promise<void>;
  onClose: () => void;
}) {
  const [feedback, setFeedback] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [action, setAction] = useState<'enrolled' | 'rejected' | null>(null);

  const handleSubmit = async (status: 'enrolled' | 'rejected') => {
    setAction(status);
    setSubmitting(true);
    try {
      await onSubmit(status, feedback.trim() || '');
      onClose();
    } finally {
      setSubmitting(false);
      setAction(null);
    }
  };

  return (
    <div className="fixed inset-0 bg-black/40 flex items-center justify-center z-50 p-4">
      <div className="bg-white rounded-2xl shadow-xl w-full max-w-md">
        <div className="flex items-center justify-between px-6 py-4 border-b border-gray-100">
          <h3 className="text-base font-bold text-gray-900">Review enrollment request</h3>
          <button onClick={onClose} className="p-1.5 rounded-lg hover:bg-gray-100 text-gray-400">
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-6 space-y-4">
          <div className="p-3 bg-gray-50 rounded-lg">
            <p className="text-xs text-gray-500 uppercase tracking-wide font-semibold mb-0.5">Course</p>
            <p className="text-sm font-semibold text-gray-800">{enrollment.courses?.title}</p>
            <p className="text-xs text-gray-500 mt-1">
              Requested by <span className="font-medium text-gray-700">{enrollment.profiles?.full_name}</span>
              {' · '}{new Date(enrollment.requested_at).toLocaleDateString()}
            </p>
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1.5">
              <MessageSquare className="inline w-3.5 h-3.5 mr-1" />
              Feedback <span className="text-gray-400 font-normal">(optional)</span>
            </label>
            <textarea
              value={feedback}
              onChange={(e) => setFeedback(e.target.value)}
              rows={3}
              placeholder="Add a note for the trainee…"
              className="w-full px-3.5 py-2.5 text-sm border border-gray-300 rounded-lg resize-none
                         focus:outline-none focus:ring-2 focus:ring-[#2596be]/30 focus:border-[#2596be]"
            />
          </div>

          <div className="flex gap-3 pt-1">
            <Button
              variant="danger"
              className="flex-1 justify-center"
              loading={submitting && action === 'rejected'}
              disabled={submitting}
              onClick={() => handleSubmit('rejected')}
            >
              <XCircle className="w-3.5 h-3.5" />
              Reject
            </Button>
            <Button
              className="flex-1 justify-center bg-green-600 hover:bg-green-700"
              loading={submitting && action === 'enrolled'}
              disabled={submitting}
              onClick={() => handleSubmit('enrolled')}
            >
              <CheckCircle className="w-3.5 h-3.5" />
              Approve
            </Button>
          </div>
        </div>
      </div>
    </div>
  );
}

// ─── Enrollment card ──────────────────────────────────────────────────────────

function EnrollmentCard({
  enrollment,
  isManager,
  onCourseClick,
  onReview,
}: {
  enrollment: Enrollment;
  isManager: boolean;
  onCourseClick?: (id: string) => void;
  onReview: (enrollment: Enrollment) => void;
}) {
  const StatusIcon = STATUS_ICONS[enrollment.status] ?? Clock;

  return (
    <Card className="p-5">
      <div className="flex items-start gap-4">
        {/* Icon */}
        <div className="w-10 h-10 rounded-xl bg-blue-50 flex items-center justify-center flex-shrink-0 mt-0.5">
          <BookOpen className="w-5 h-5 text-[#2596be]" />
        </div>

        {/* Content */}
        <div className="flex-1 min-w-0">
          <div className="flex items-start justify-between gap-3 flex-wrap">
            <div className="min-w-0">
              <button
                onClick={() => onCourseClick?.(enrollment.course_id)}
                className="text-sm font-bold text-gray-900 hover:text-[#2596be] transition-colors
                           text-left leading-snug flex items-center gap-1 group"
              >
                {enrollment.courses?.title}
                <ChevronRight className="w-3.5 h-3.5 opacity-0 group-hover:opacity-100 transition-opacity" />
              </button>
              {isManager && enrollment.profiles && (
                <p className="text-xs text-gray-500 mt-0.5">
                  Trainee: <span className="font-medium text-gray-700">{enrollment.profiles.full_name}</span>
                </p>
              )}
              <div className="flex items-center gap-3 mt-1 flex-wrap">
                {enrollment.courses?.departments?.name && (
                  <span className="text-[10px] uppercase tracking-wider font-semibold text-gray-400 bg-gray-100 px-2 py-0.5 rounded">
                    {enrollment.courses.departments.name}
                  </span>
                )}
                <span className="text-xs text-gray-400">
                  Requested {new Date(enrollment.requested_at).toLocaleDateString()}
                </span>
                {enrollment.reviewed_at && (
                  <span className="text-xs text-gray-400">
                    · Reviewed {new Date(enrollment.reviewed_at).toLocaleDateString()}
                  </span>
                )}
              </div>
            </div>

            <StatusPill status={enrollment.status} />
          </div>

          {/* Manager feedback */}
          {enrollment.manager_feedback && (
            <div className="mt-3 flex items-start gap-2 p-3 bg-gray-50 border border-gray-100 rounded-lg">
              <MessageSquare className="w-3.5 h-3.5 text-gray-400 mt-0.5 flex-shrink-0" />
              <div>
                <p className="text-[11px] uppercase tracking-wide font-semibold text-gray-400 mb-0.5">
                  Manager feedback
                </p>
                <p className="text-sm text-gray-700">{enrollment.manager_feedback}</p>
              </div>
            </div>
          )}

          {/* Manager actions */}
          {isManager && enrollment.status === 'pending' && (
            <div className="mt-3">
              <Button size="sm" onClick={() => onReview(enrollment)}>
                <StatusIcon className="w-3.5 h-3.5" />
                Review request
              </Button>
            </div>
          )}
        </div>
      </div>
    </Card>
  );
}

// ─── Main ─────────────────────────────────────────────────────────────────────

export function Enrollments({
  profile,
  accessToken,
  isManager = false,
  onCourseClick,
}: EnrollmentsProps) {
  const [enrollments, setEnrollments] = useState<Enrollment[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [reviewTarget, setReviewTarget] = useState<Enrollment | null>(null);
  const [filter, setFilter] = useState<string>('all');

  const fetchEnrollments = useCallback(async () => {
    setError(null);
    try {
      const data = await enrollmentsApi.list(accessToken);
      setEnrollments(data);
    } catch (err: any) {
      setError(err.message ?? 'Failed to load enrollments');
    } finally {
      setLoading(false);
    }
  }, [accessToken]);

  useEffect(() => { fetchEnrollments(); }, [fetchEnrollments]);

  const handleReview = async (status: 'enrolled' | 'rejected', feedback: string) => {
    if (!reviewTarget) return;
    try {
      await enrollmentsApi.review(reviewTarget.id, status, feedback || null, accessToken);
      toast.success(status === 'enrolled' ? 'Enrollment approved' : 'Enrollment rejected');
      fetchEnrollments();
    } catch (err: any) {
      toast.error(err.message ?? 'Review failed');
    }
  };

  const filtered = filter === 'all'
    ? enrollments
    : enrollments.filter((e) => e.status === filter);

  const statusCounts = enrollments.reduce<Record<string, number>>((acc, e) => {
    acc[e.status] = (acc[e.status] ?? 0) + 1;
    return acc;
  }, {});

  const FILTERS = [
    { key: 'all',       label: 'All' },
    { key: 'pending',   label: 'Pending' },
    { key: 'enrolled',  label: 'Enrolled' },
    { key: 'completed', label: 'Completed' },
    { key: 'rejected',  label: 'Rejected' },
  ];

  if (loading) return <PageSpinner />;

  return (
    <div className="p-6 max-w-4xl space-y-5">
      <PageHeader
        title={isManager ? 'Team Enrollments' : 'My Enrollments'}
        subtitle={
          isManager
            ? "Review and manage your team's enrollment requests"
            : 'Track the status of your course enrollment requests'
        }
      />

      {error && <ErrorBanner message={error} onRetry={fetchEnrollments} />}

      {/* Filter tabs */}
      {enrollments.length > 0 && (
        <div className="flex gap-1.5 flex-wrap">
          {FILTERS.map(({ key, label }) => {
            const count = key === 'all' ? enrollments.length : (statusCounts[key] ?? 0);
            if (key !== 'all' && count === 0) return null;
            return (
              <button
                key={key}
                onClick={() => setFilter(key)}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors ${
                  filter === key
                    ? 'bg-[#2596be] text-white'
                    : 'bg-white border border-gray-200 text-gray-600 hover:bg-gray-50'
                }`}
              >
                {label}
                {count > 0 && (
                  <span className={`ml-1.5 px-1.5 py-0.5 rounded-full text-[10px] font-bold ${
                    filter === key ? 'bg-white/20' : 'bg-gray-100'
                  }`}>
                    {count}
                  </span>
                )}
              </button>
            );
          })}
        </div>
      )}

      {/* List */}
      {filtered.length === 0 ? (
        <EmptyState
          icon={BookOpen}
          message={
            enrollments.length === 0
              ? isManager
                ? 'No enrollment requests from your team yet.'
                : 'No enrollments yet. Browse the course catalog to get started.'
              : `No ${filter} enrollments.`
          }
        />
      ) : (
        <div className="space-y-3">
          {filtered.map((enrollment) => (
            <EnrollmentCard
              key={enrollment.id}
              enrollment={enrollment}
              isManager={isManager}
              onCourseClick={onCourseClick}
              onReview={setReviewTarget}
            />
          ))}
        </div>
      )}

      {/* Review modal */}
      {reviewTarget && (
        <ReviewModal
          enrollment={reviewTarget}
          onSubmit={handleReview}
          onClose={() => setReviewTarget(null)}
        />
      )}
    </div>
  );
}