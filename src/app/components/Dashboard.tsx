import { useEffect, useState, useCallback, useMemo } from 'react';
import {
  AlertCircle, CheckCircle, Clock, RefreshCw,
  Award, BookOpen, Users, TrendingUp,
  ChevronRight, GraduationCap, Search, X,
} from 'lucide-react';

const API_BASE = `https://${import.meta.env.VITE_SUPABASE_PROJECT_ID}.supabase.co/functions/v1`;

// ─── Types ────────────────────────────────────────────────────────────────────

type ComplianceStatus = 'green' | 'yellow' | 'red';

interface ComplianceData {
  status: ComplianceStatus;
  active: number;
  expiringSoon: number;
  expired: number;
  certifications: Certification[];
}

interface Certification {
  id: string;
  expiry_date: string;
  courses?: { title: string };
  name?: string;
}

interface TeamMember {
  id: string;
  full_name: string;
  email: string;
  status: ComplianceStatus;
  certifications: Certification[];
  role?: string; // Added to filter admins/managers
}

interface Enrollment {
  id: string;
  status: string;
  requested_at: string;
  profiles: { full_name: string };
  courses: { title: string };
}

interface DashboardProps {
  profile: { id: string; role: string; full_name: string };
  accessToken: string;
  /** Called when a trainee row is clicked (manager view) */
  onViewProfile?: (userId: string) => void;
}

// ─── Helpers ──────────────────────────────────────────────────────────────────

const STATUS_CONFIG: Record<
  ComplianceStatus,
  { label: string; icon: React.ElementType; pill: string; card: string; text: string }
> = {
  green: {
    label: 'Compliant',
    icon: CheckCircle,
    pill: 'bg-green-100 text-green-700 border-green-200',
    card: 'border-green-200 bg-green-50',
    text: 'text-green-700',
  },
  yellow: {
    label: 'Expiring Soon',
    icon: Clock,
    pill: 'bg-yellow-100 text-yellow-700 border-yellow-200',
    card: 'border-yellow-200 bg-yellow-50',
    text: 'text-yellow-700',
  },
  red: {
    label: 'Non-Compliant',
    icon: AlertCircle,
    pill: 'bg-red-100 text-red-700 border-red-200',
    card: 'border-red-200 bg-red-50',
    text: 'text-red-700',
  },
};

function apiFetch<T>(path: string, token: string): Promise<T> {
  return fetch(`${API_BASE}${path}`, {
    headers: { Authorization: `Bearer ${token}` },
  }).then((res) => {
    if (!res.ok) throw new Error(`${res.status} ${res.statusText}`);
    return res.json() as Promise<T>;
  });
}

function StatusPill({ status }: { status: ComplianceStatus }) {
  const cfg  = STATUS_CONFIG[status];
  const Icon = cfg.icon;
  return (
    <span className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold border ${cfg.pill}`}>
      <Icon className="w-3.5 h-3.5" />
      {cfg.label}
    </span>
  );
}

function StatCard({
  label, value, sub, color, icon: Icon,
}: {
  label: string;
  value: number;
  sub?: string;
  color: string;
  icon: React.ElementType;
}) {
  return (
    <div className="bg-white border border-gray-200 rounded-xl p-5 flex items-center gap-4 shadow-sm">
      <div className={`w-11 h-11 rounded-xl flex items-center justify-center flex-shrink-0 ${color}`}>
        <Icon className="w-5 h-5 text-white" />
      </div>
      <div className="min-w-0">
        <p className="text-2xl font-bold text-gray-900">{value}</p>
        <p className="text-xs text-gray-500 mt-0.5 truncate">{label}</p>
        {sub && <p className="text-[11px] text-gray-400 mt-0.5">{sub}</p>}
      </div>
    </div>
  );
}

function SectionCard({ title, action, children }: {
  title: string;
  action?: React.ReactNode;
  children: React.ReactNode;
}) {
  return (
    <div className="bg-white border border-gray-200 rounded-xl shadow-sm overflow-hidden">
      <div className="px-5 py-3.5 border-b border-gray-100 bg-gray-50 flex items-center justify-between">
        <h3 className="text-sm font-semibold text-gray-700">{title}</h3>
        {action}
      </div>
      <div className="p-5">{children}</div>
    </div>
  );
}

function EmptyState({ message }: { message: string }) {
  return <p className="text-sm text-gray-500 text-center py-4">{message}</p>;
}

function DashboardSkeleton() {
  return (
    <div className="p-6 space-y-6 animate-pulse max-w-5xl">
      <div className="h-7 w-48 bg-gray-200 rounded" />
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        {[1, 2, 3].map((i) => <div key={i} className="bg-white border border-gray-200 rounded-xl p-5 h-20" />)}
      </div>
      <div className="bg-white border border-gray-200 rounded-xl h-40" />
      <div className="bg-white border border-gray-200 rounded-xl h-40" />
    </div>
  );
}

// ─── Searchable Trainee List Component ───────────────────────────────────────

function TraineeList({
  members,
  onViewProfile,
  title,
}: {
  members: TeamMember[];
  onViewProfile?: (userId: string) => void;
  title: string;
}) {
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<ComplianceStatus | 'all'>('all');

  const filtered = useMemo(() => {
    let result = members;
    
    // Filter by search term
    if (search.trim()) {
      const q = search.toLowerCase();
      result = result.filter(
        (m) =>
          m.full_name.toLowerCase().includes(q) ||
          m.email.toLowerCase().includes(q),
      );
    }

    // Filter by status
    if (statusFilter !== 'all') {
      result = result.filter((m) => m.status === statusFilter);
    }

    return result;
  }, [members, search, statusFilter]);

  const counts = useMemo(() => ({
    all: members.length,
    green: members.filter((m) => m.status === 'green').length,
    yellow: members.filter((m) => m.status === 'yellow').length,
    red: members.filter((m) => m.status === 'red').length,
  }), [members]);

  return (
    <SectionCard
      title={`${title} (${filtered.length}${filtered.length !== members.length ? ` of ${members.length}` : ''})`}
      action={
        <div className="flex items-center gap-2">
          {/* Status filter chips */}
          <div className="flex gap-1">
            {[
              { key: 'all' as const, label: 'All', count: counts.all },
              { key: 'green' as const, label: 'Compliant', count: counts.green },
              { key: 'yellow' as const, label: 'Expiring', count: counts.yellow },
              { key: 'red' as const, label: 'Non-Compliant', count: counts.red },
            ].map(({ key, count }) => (
              <button
                key={key}
                onClick={() => setStatusFilter(key)}
                className={`px-2 py-1 text-[10px] font-semibold rounded-full border transition-colors ${
                  statusFilter === key
                    ? key === 'all'
                      ? 'bg-gray-700 text-white border-gray-700'
                      : STATUS_CONFIG[key].pill
                    : 'bg-white text-gray-500 border-gray-200 hover:bg-gray-50'
                }`}
              >
                {key === 'all' ? 'All' : STATUS_CONFIG[key].label}
                <span className="ml-1 opacity-70">{count}</span>
              </button>
            ))}
          </div>
        </div>
      }
    >
      {/* Search bar */}
      <div className="relative mb-4">
        <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
        <input
          type="text"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search by name or email…"
          className="w-full pl-9 pr-8 py-2 text-xs border border-gray-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#2596be]/30 focus:border-[#2596be]"
        />
        {search && (
          <button
            onClick={() => setSearch('')}
            className="absolute right-2.5 top-1/2 -translate-y-1/2 p-0.5 rounded hover:bg-gray-100 text-gray-400"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        )}
      </div>

      {filtered.length === 0 ? (
        <EmptyState message={search ? 'No trainees match your search.' : 'No trainees found.'} />
      ) : (
        <ul className="divide-y divide-gray-100">
          {filtered.map((member) => {
            const activeCerts = member.certifications.filter(
              (c) => new Date(c.expiry_date).getTime() > Date.now() + 30 * 86_400_000,
            ).length;
            const expCerts = member.certifications.filter(
              (c) => new Date(c.expiry_date).getTime() <= Date.now(),
            ).length;

            const initials = member.full_name
              .trim()
              .replace(/\s+/g, ' ')
              .split(' ')
              .filter((n) => n.length > 0)
              .slice(0, 2)
              .map((n) => n[0])
              .join('')
              .toUpperCase();

            return (
              <li key={member.id} className="first:pt-0 last:pb-0">
                {onViewProfile ? (
                  <button
                    onClick={() => onViewProfile(member.id)}
                    className="w-full flex items-center justify-between py-3 px-2 -mx-2 
                               hover:bg-gray-50 rounded-lg transition-colors group text-left"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <div className="w-8 h-8 rounded-full bg-gradient-to-br from-[#2596be] to-[#1a7a9e]
                                      flex items-center justify-center flex-shrink-0">
                        <span className="text-[11px] font-bold text-white select-none">
                          {initials || '?'}
                        </span>
                      </div>
                      <div className="min-w-0">
                        <p className="text-sm font-semibold text-gray-800 group-hover:text-[#2596be] transition-colors truncate">
                          {member.full_name}
                        </p>
                        <p className="text-xs text-gray-400 truncate">
                          {member.email}
                          {activeCerts > 0 && <span className="ml-2">· {activeCerts} active</span>}
                          {expCerts > 0 && <span className="text-red-500 ml-2">· {expCerts} expired</span>}
                        </p>
                      </div>
                    </div>
                    <div className="flex items-center gap-3 flex-shrink-0 ml-4">
                      <StatusPill status={member.status} />
                      <ChevronRight className="w-3.5 h-3.5 text-gray-300 group-hover:text-[#2596be] transition-colors" />
                    </div>
                  </button>
                ) : (
                  <div className="flex items-center justify-between py-3 px-2">
                    <div className="flex items-center gap-3 min-w-0">
                      <div className="w-8 h-8 rounded-full bg-gradient-to-br from-[#2596be] to-[#1a7a9e]
                                      flex items-center justify-center flex-shrink-0">
                        <span className="text-[11px] font-bold text-white select-none">
                          {initials || '?'}
                        </span>
                      </div>
                      <div className="min-w-0">
                        <p className="text-sm font-semibold text-gray-800 truncate">{member.full_name}</p>
                        <p className="text-xs text-gray-400 truncate">{member.email}</p>
                      </div>
                    </div>
                    <div className="flex items-center gap-3 flex-shrink-0 ml-4">
                      <StatusPill status={member.status} />
                    </div>
                  </div>
                )}
              </li>
            );
          })}
        </ul>
      )}
    </SectionCard>
  );
}

// ─── ADMIN ──────────────────────────────────────────────────────────────────────

interface AdminStats {
  totalUsers: number;
  totalTrainees: number;
  totalCourses: number;
  totalEnrollments: number;
  teamCompliance: TeamMember[];
  allEnrollments: Enrollment[];
}

function AdminDashboard({
  profile, accessToken, onRefresh,
}: {
  profile: DashboardProps['profile'];
  accessToken: string;
  onRefresh: () => void;
}) {
  const [stats, setStats]     = useState<AdminStats | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError]     = useState<string | null>(null);

  const fetch = useCallback(async () => {
    setLoading(true); setError(null);
    try {
      const [teamData, enrollmentData] = await Promise.all([
        apiFetch<TeamMember[]>('/api/team/compliance', accessToken),
        apiFetch<Enrollment[]>('/api/enrollments', accessToken),
      ]);

      // Filter to only trainees (exclude admins and managers)
      const trainees = teamData.filter((m) => !m.role || m.role === 'trainee');
      
      const activeEnrolled  = enrollmentData.filter((e) => e.status === 'enrolled').length;

      setStats({
        totalUsers:       teamData.length,
        totalTrainees:    trainees.length,
        totalCourses:     0,
        totalEnrollments: activeEnrolled,
        teamCompliance:   teamData,
        allEnrollments:   enrollmentData,
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load data');
    } finally {
      setLoading(false);
    }
  }, [accessToken]);

  useEffect(() => { fetch(); }, [fetch]);

  if (loading) return <DashboardSkeleton />;
  if (error)   return <ErrorBanner message={error} onRetry={fetch} />;

  const s = stats!;

  // Filter to trainees only for compliance display
  const trainees = s.teamCompliance.filter((m) => !m.role || m.role === 'trainee');

  const compliant    = trainees.filter((m) => m.status === 'green').length;
  const expiring     = trainees.filter((m) => m.status === 'yellow').length;
  const nonCompliant = trainees.filter((m) => m.status === 'red').length;

  const pending   = s.allEnrollments.filter((e) => e.status === 'pending').length;
  const enrolled  = s.allEnrollments.filter((e) => e.status === 'enrolled').length;
  const completed = s.allEnrollments.filter((e) => e.status === 'completed').length;

  const totalActiveCerts = trainees.reduce((acc, m) => {
    const now = Date.now();
    const in30 = now + 30 * 86_400_000;
    return acc + m.certifications.filter((c) => new Date(c.expiry_date).getTime() > in30).length;
  }, 0);

  return (
    <div className="p-6 space-y-6 max-w-5xl">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-2xl font-bold text-gray-900">Dashboard</h2>
          <p className="text-sm text-gray-500 mt-0.5">
            Welcome back, <span className="font-medium text-gray-700">{profile.full_name}</span>
          </p>
        </div>
        <button
          onClick={onRefresh}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-gray-200 text-xs font-medium text-gray-600 hover:bg-gray-50 transition-colors"
        >
          <RefreshCw className="w-3.5 h-3.5" /> Refresh
        </button>
      </div>

      {/* System-wide stat cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard label="Total Trainees"         value={s.totalTrainees}    color="bg-[#2596be]" icon={Users}       />
        <StatCard label="Active Enrollments"     value={enrolled}            color="bg-blue-500"  icon={BookOpen}    />
        <StatCard label="Active Certifications"  value={totalActiveCerts}    color="bg-green-500" icon={Award}       />
        <StatCard label="Pending Requests"       value={pending}             color="bg-yellow-400" icon={Clock}      />
      </div>

      {/* Compliance breakdown — trainees only */}
      <SectionCard title="Trainee Compliance Breakdown">
        <div className="grid grid-cols-3 gap-3">
          {[
            { label: 'Compliant',     value: compliant,    color: 'bg-green-500',  textColor: 'text-green-700',  bg: 'bg-green-50  border-green-200'  },
            { label: 'Expiring Soon', value: expiring,     color: 'bg-yellow-400', textColor: 'text-yellow-700', bg: 'bg-yellow-50 border-yellow-200' },
            { label: 'Non-Compliant', value: nonCompliant, color: 'bg-red-500',    textColor: 'text-red-700',    bg: 'bg-red-50    border-red-200'    },
          ].map(({ label, value, color, textColor, bg }) => (
            <div key={label} className={`flex flex-col items-center gap-1.5 py-5 rounded-xl border ${bg}`}>
              <p className={`text-3xl font-bold ${textColor}`}>{value}</p>
              <p className="text-xs font-medium text-gray-500">{label}</p>
              <div className={`w-full h-1 rounded-full mt-1 ${color} opacity-40`} />
            </div>
          ))}
        </div>
      </SectionCard>

      {/* Enrollment funnel */}
      <SectionCard title="Enrollment Overview">
        <div className="grid grid-cols-3 gap-3">
          {[
            { label: 'Pending Approval', value: pending,   icon: Clock,        iconBg: 'bg-yellow-50', iconColor: 'text-yellow-600' },
            { label: 'In Progress',      value: enrolled,  icon: TrendingUp,   iconBg: 'bg-blue-50',   iconColor: 'text-blue-600'   },
            { label: 'Completed',        value: completed, icon: GraduationCap, iconBg: 'bg-green-50', iconColor: 'text-green-600'  },
          ].map(({ label, value, icon: Icon, iconBg, iconColor }) => (
            <div key={label} className="flex items-center gap-3 p-4 bg-gray-50 rounded-xl border border-gray-100">
              <div className={`w-10 h-10 rounded-xl flex items-center justify-center flex-shrink-0 ${iconBg}`}>
                <Icon className={`w-5 h-5 ${iconColor}`} />
              </div>
              <div>
                <p className="text-xl font-bold text-gray-900">{value}</p>
                <p className="text-xs text-gray-500">{label}</p>
              </div>
            </div>
          ))}
        </div>
      </SectionCard>

      {/* Trainee compliance list — searchable, trainees only */}
      <TraineeList
        members={trainees}
        title="Trainee Compliance Status"
      />
    </div>
  );
}

// ─── MANAGER ────────────────────────────────────────────────────────────────────

function ManagerDashboard({
  profile, accessToken, onRefresh, onViewProfile,
}: {
  profile: DashboardProps['profile'];
  accessToken: string;
  onRefresh: () => void;
  onViewProfile?: (userId: string) => void;
}) {
  const [teamCompliance, setTeamCompliance]   = useState<TeamMember[]>([]);
  const [enrollments, setEnrollments]         = useState<Enrollment[]>([]);
  const [loading, setLoading]                 = useState(true);
  const [error, setError]                     = useState<string | null>(null);

  const fetch = useCallback(async () => {
    setLoading(true); setError(null);
    try {
      const [teamData, enrollmentData] = await Promise.all([
        apiFetch<TeamMember[]>('/api/team/compliance', accessToken),
        apiFetch<Enrollment[]>('/api/enrollments', accessToken),
      ]);
      setTeamCompliance(teamData);
      setEnrollments(enrollmentData);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load data');
    } finally {
      setLoading(false);
    }
  }, [accessToken]);

  useEffect(() => { fetch(); }, [fetch]);

  if (loading) return <DashboardSkeleton />;
  if (error)   return <ErrorBanner message={error} onRetry={fetch} />;

  const pending   = enrollments.filter((e) => e.status === 'pending');
  const teamSize  = teamCompliance.length;

  return (
    <div className="p-6 space-y-6 max-w-5xl">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-2xl font-bold text-gray-900">Dashboard</h2>
          <p className="text-sm text-gray-500 mt-0.5">
            Welcome back, <span className="font-medium text-gray-700">{profile.full_name}</span>
          </p>
        </div>
        <button
          onClick={onRefresh}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-gray-200 text-xs font-medium text-gray-600 hover:bg-gray-50 transition-colors"
        >
          <RefreshCw className="w-3.5 h-3.5" /> Refresh
        </button>
      </div>

      {/* Team-wide stat cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <StatCard label="Team Members"           value={teamSize}         color="bg-[#2596be]"  icon={Users} />
        <StatCard label="Pending Requests"       value={pending.length}   color="bg-yellow-400" icon={Clock} />
      </div>

      {/* Pending enrollment requests */}
      <SectionCard title={`Pending Enrollment Requests${pending.length > 0 ? ` (${pending.length})` : ''}`}>
        {pending.length === 0 ? (
          <EmptyState message="No pending requests — all caught up." />
        ) : (
          <ul className="space-y-2">
            {pending.map((enrollment) => (
              <li
                key={enrollment.id}
                className="flex items-center justify-between p-3 bg-yellow-50 border border-yellow-200 rounded-lg"
              >
                <div className="min-w-0">
                  <p className="text-sm font-medium text-gray-800 truncate">
                    {enrollment.profiles?.full_name}
                  </p>
                  <p className="text-xs text-gray-500 mt-0.5 truncate">
                    {enrollment.courses?.title}
                  </p>
                </div>
                <span className="ml-4 text-[11px] text-yellow-700 bg-yellow-100 border border-yellow-300 px-2 py-0.5 rounded-full font-medium whitespace-nowrap">
                  Awaiting Review
                </span>
              </li>
            ))}
          </ul>
        )}
      </SectionCard>

      {/* Team compliance list — searchable */}
      <TraineeList
        members={teamCompliance}
        onViewProfile={onViewProfile}
        title="Team Compliance Overview"
      />
    </div>
  );
}

// ─── TRAINEE ────────────────────────────────────────────────────────────────────

function TraineeDashboard({
  profile, accessToken, onRefresh,
}: {
  profile: DashboardProps['profile'];
  accessToken: string;
  onRefresh: () => void;
}) {
  const [compliance, setCompliance]   = useState<ComplianceData | null>(null);
  const [enrollments, setEnrollments] = useState<Enrollment[]>([]);
  const [loading, setLoading]         = useState(true);
  const [error, setError]             = useState<string | null>(null);

  const fetch = useCallback(async () => {
    setLoading(true); setError(null);
    try {
      const [complianceData, enrollmentData] = await Promise.all([
        apiFetch<ComplianceData>('/api/compliance/status', accessToken),
        apiFetch<Enrollment[]>('/api/enrollments', accessToken),
      ]);
      setCompliance(complianceData);
      setEnrollments(enrollmentData);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load data');
    } finally {
      setLoading(false);
    }
  }, [accessToken]);

  useEffect(() => { fetch(); }, [fetch]);

  if (loading) return <DashboardSkeleton />;
  if (error)   return <ErrorBanner message={error} onRetry={fetch} />;

  const statusCfg = STATUS_CONFIG[compliance?.status ?? 'green'];

  const statusColors: Record<string, string> = {
    pending:   'bg-yellow-100 text-yellow-700 border-yellow-200',
    enrolled:  'bg-blue-100   text-blue-700   border-blue-200',
    completed: 'bg-green-100  text-green-700  border-green-200',
    rejected:  'bg-red-100    text-red-700    border-red-200',
  };

  return (
    <div className="p-6 space-y-6 max-w-5xl">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-2xl font-bold text-gray-900">Dashboard</h2>
          <p className="text-sm text-gray-500 mt-0.5">
            Welcome back, <span className="font-medium text-gray-700">{profile.full_name}</span>
          </p>
        </div>
        <button
          onClick={onRefresh}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-gray-200 text-xs font-medium text-gray-600 hover:bg-gray-50 transition-colors"
        >
          <RefreshCw className="w-3.5 h-3.5" /> Refresh
        </button>
      </div>

      {/* Certification stat cards */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <StatCard label="Active Certifications"    value={compliance?.active ?? 0}       color="bg-green-500"  icon={CheckCircle} />
        <StatCard label="Expiring Within 30 Days"  value={compliance?.expiringSoon ?? 0} color="bg-yellow-400" icon={Clock}       />
        <StatCard label="Expired"                  value={compliance?.expired ?? 0}      color="bg-red-500"    icon={AlertCircle} />
      </div>

      {/* Personal compliance status */}
      <SectionCard title="My Compliance Status">
        <div className={`flex items-center gap-4 p-4 rounded-lg border ${statusCfg.card}`}>
          <statusCfg.icon className={`w-8 h-8 ${statusCfg.text}`} />
          <div>
            <p className={`text-base font-semibold ${statusCfg.text}`}>{statusCfg.label}</p>
            <p className="text-xs text-gray-500 mt-0.5">
              {compliance?.active ?? 0} active · {compliance?.expiringSoon ?? 0} expiring · {compliance?.expired ?? 0} expired
            </p>
          </div>
          <StatusPill status={compliance?.status ?? 'green'} />
        </div>
      </SectionCard>

      {/* Recent enrollments */}
      <SectionCard title="My Enrollments">
        {enrollments.length === 0 ? (
          <EmptyState message="You haven't enrolled in any courses yet." />
        ) : (
          <ul className="divide-y divide-gray-100">
            {enrollments.slice(0, 5).map((enrollment) => (
              <li key={enrollment.id} className="flex items-center justify-between py-3 first:pt-0 last:pb-0">
                <div className="flex items-center gap-3 min-w-0">
                  <div className="w-8 h-8 rounded-lg bg-blue-50 flex items-center justify-center flex-shrink-0">
                    <BookOpen className="w-4 h-4 text-[#2596be]" />
                  </div>
                  <p className="text-sm font-medium text-gray-800 truncate">
                    {enrollment.courses?.title}
                  </p>
                </div>
                <span className={`ml-4 text-[11px] px-2 py-0.5 rounded-full font-semibold border capitalize whitespace-nowrap ${
                  statusColors[enrollment.status] ?? 'bg-gray-100 text-gray-600 border-gray-200'
                }`}>
                  {enrollment.status}
                </span>
              </li>
            ))}
          </ul>
        )}
      </SectionCard>
    </div>
  );
}

// ─── Error banner ─────────────────────────────────────────────────────────────

function ErrorBanner({ message, onRetry }: { message: string; onRetry: () => void }) {
  return (
    <div className="p-6">
      <div className="flex items-center gap-3 p-4 bg-red-50 border border-red-200 rounded-xl text-red-700 text-sm">
        <AlertCircle className="w-5 h-5 flex-shrink-0" />
        <span className="flex-1">{message}</span>
        <button
          onClick={onRetry}
          className="inline-flex items-center gap-1.5 text-xs font-medium underline hover:text-red-900"
        >
          <RefreshCw className="w-3.5 h-3.5" /> Retry
        </button>
      </div>
    </div>
  );
}

// ─── Root component ───────────────────────────────────────────────────────────

export function Dashboard({ profile, accessToken, onViewProfile }: DashboardProps) {
  const [refreshKey, setRefreshKey] = useState(0);
  const refresh = useCallback(() => setRefreshKey((k) => k + 1), []);

  if (profile.role === 'admin') {
    return (
      <AdminDashboard
        key={refreshKey}
        profile={profile}
        accessToken={accessToken}
        onRefresh={refresh}
      />
    );
  }

  if (profile.role === 'manager') {
    return (
      <ManagerDashboard
        key={refreshKey}
        profile={profile}
        accessToken={accessToken}
        onRefresh={refresh}
        onViewProfile={onViewProfile}
      />
    );
  }

  return (
    <TraineeDashboard
      key={refreshKey}
      profile={profile}
      accessToken={accessToken}
      onRefresh={refresh}
    />
  );
}