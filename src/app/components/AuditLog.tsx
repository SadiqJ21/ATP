import { useEffect, useState, useCallback, useRef } from 'react';
import {
  Shield, Search, ChevronLeft, ChevronRight,
  RefreshCw, User, BookOpen, ClipboardList,
  Award, Settings, AlertCircle, Download,
} from 'lucide-react';
import { toast } from 'sonner';
import { auditApi, type AuditLog, type Profile } from '../../lib/api';
import { PageHeader, Card, ErrorBanner, PageSpinner, EmptyState } from './ui/shared';

interface AuditLogPageProps {
  profile: Profile;
  accessToken: string;
}

const PAGE_SIZE = 15;
    
type ActionGroup = 'user' | 'course' | 'enrollment' | 'cert' | 'other';

const ACTION_META: Record<string, { label: string; group: ActionGroup; color: string }> = {
  'user.created':           { label: 'User created',           group: 'user',       color: 'bg-blue-100   text-blue-700'   },
  'user.deleted':           { label: 'User deleted',           group: 'user',       color: 'bg-red-100    text-red-700'    },
  'user.role_changed':      { label: 'Role changed',           group: 'user',       color: 'bg-purple-100 text-purple-700' },
  'user.manager_reassigned':{ label: 'Manager reassigned',     group: 'user',       color: 'bg-blue-100   text-blue-700'   },
  'course.created':         { label: 'Course created',         group: 'course',     color: 'bg-green-100  text-green-700'  },
  'course.archived':        { label: 'Course archived',        group: 'course',     color: 'bg-yellow-100 text-yellow-700' },
  'course.restored':        { label: 'Course restored',        group: 'course',     color: 'bg-green-100  text-green-700'  },
  'course.deleted':         { label: 'Course deleted',         group: 'course',     color: 'bg-red-100    text-red-700'    },
  'enrollment.approved':    { label: 'Enrollment approved',    group: 'enrollment', color: 'bg-green-100  text-green-700'  },
  'enrollment.rejected':    { label: 'Enrollment rejected',    group: 'enrollment', color: 'bg-red-100    text-red-700'    },
};

const GROUP_ICON: Record<ActionGroup, React.ElementType> = {
  user:       User,
  course:     BookOpen,
  enrollment: ClipboardList,
  cert:       Award,
  other:      Settings,
};

const FILTER_OPTIONS = [
  { value: '',           label: 'All actions'   },
  { value: 'user.',      label: 'User events'   },
  { value: 'course.',    label: 'Course events' },
  { value: 'enrollment.', label: 'Enrollments'  },
];

// ─── Helpers ──────────────────────────────────────────────────────────────────

function formatRelative(iso: string): string {
  const diff = Date.now() - new Date(iso).getTime();
  const mins = Math.floor(diff / 60_000);
  if (mins < 1)   return 'Just now';
  if (mins < 60)  return `${mins}m ago`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24)   return `${hrs}h ago`;
  const days = Math.floor(hrs / 24);
  if (days < 7)   return `${days}d ago`;
  return new Date(iso).toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' });
}

function formatDateTime(iso: string): string {
  return new Date(iso).toLocaleString('en-GB', {
    day: '2-digit', month: 'short', year: 'numeric',
    hour: '2-digit', minute: '2-digit', second: '2-digit',
  });
}

function ActionBadge({ action }: { action: string }) {
  const meta = ACTION_META[action];
  if (!meta) {
    return (
      <span className="inline-flex px-2.5 py-0.5 rounded-full text-[11px] font-semibold
                       bg-gray-100 text-gray-600">
        {action}
      </span>
    );
  }
  return (
    <span className={`inline-flex px-2.5 py-0.5 rounded-full text-[11px] font-semibold ${meta.color}`}>
      {meta.label}
    </span>
  );
}

function DetailsCell({ details }: { details: Record<string, unknown> }) {
  const entries = Object.entries(details).filter(([, v]) => v !== null && v !== undefined && v !== '');
  if (entries.length === 0) return <span className="text-gray-300">—</span>;
  return (
    <div className="flex flex-wrap gap-1 max-w-xs">
      {entries.map(([k, v]) => (
        <span key={k} className="text-[10px] bg-gray-100 text-gray-500 rounded px-1.5 py-0.5 font-mono">
          {k}: {String(v)}
        </span>
      ))}
    </div>
  );
}

/**
 * Converts an array of AuditLog entries to a CSV string.
 * Handles special characters by wrapping fields in double quotes.
 */
function logsToCSV(logs: AuditLog[]): string {
  // CSV header row
  const headers = ['Timestamp', 'Action', 'Action Label', 'Performed By', 'Target Type', 'Target Name', 'Details'];
  
  // Convert each log to a row
  const rows = logs.map((log) => {
    const actionLabel = ACTION_META[log.action]?.label ?? log.action;
    const detailsStr = Object.entries(log.details)
      .filter(([, v]) => v !== null && v !== undefined && v !== '')
      .map(([k, v]) => `${k}: ${v}`)
      .join('; ');
    
    return [
      formatDateTime(log.created_at),
      log.action,
      actionLabel,
      log.actor_name ?? 'System',
      log.target_type ?? '',
      log.target_name ?? '',
      detailsStr,
    ];
  });

  // Escape CSV fields: wrap in quotes if contains comma, quote, or newline
  const escapeCSV = (val: string): string => {
    if (val.includes(',') || val.includes('"') || val.includes('\n')) {
      return `"${val.replace(/"/g, '""')}"`;
    }
    return val;
  };

  const csvContent = [
    headers.map(escapeCSV).join(','),
    ...rows.map((row) => row.map(escapeCSV).join(',')),
  ].join('\n');

  return csvContent;
}

/**
 * Triggers a file download in the browser.
 */
function downloadCSV(csv: string, filename: string) {
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

// ─── Main ─────────────────────────────────────────────────────────────────────

export function AuditLog({ profile, accessToken }: AuditLogPageProps) {
  const [logs, setLogs]         = useState<AuditLog[]>([]);
  const [total, setTotal]       = useState(0);
  const [page, setPage]         = useState(1);
  const [loading, setLoading]   = useState(true);
  const [error, setError]       = useState<string | null>(null);
  const [search, setSearch]     = useState('');
  const [actionFilter, setActionFilter] = useState('');
  const [exporting, setExporting] = useState(false);

  // Track if this is the initial page load vs a refresh
  const isInitialLoad = useRef(true);

  const totalPages = Math.max(1, Math.ceil(total / PAGE_SIZE));

  const fetchLogs = useCallback(async (isRefresh = false) => {
    // Only show full-page spinner on initial load, not on refresh
    if (!isRefresh) {
      setLoading(true);
    }
    setError(null);
    try {
      const { logs: data, total: t } = await auditApi.list(accessToken, {
        action: actionFilter || undefined,
        page,
        limit: PAGE_SIZE,
      });
      setLogs(data);
      setTotal(t);
    } catch (err: any) {
      setError(err.message ?? 'Failed to load audit log');
    } finally {
      setLoading(false);
      isInitialLoad.current = false;
    }
  }, [accessToken, actionFilter, page]);

  // Initial load
  useEffect(() => {
    isInitialLoad.current = true;
    fetchLogs(false);
  }, [fetchLogs]);

  // Reset to page 1 when filter changes
  useEffect(() => { setPage(1); }, [actionFilter]);

  // Client-side search within the current page (search doesn't go to server
  // to avoid adding another RTT for a simple name/target filter)
  const visible = logs.filter((log) => {
    if (!search) return true;
    const q = search.toLowerCase();
    return (
      log.actor_name?.toLowerCase().includes(q) ||
      log.target_name?.toLowerCase().includes(q) ||
      log.action.toLowerCase().includes(q)
    );
  });

  /**
   * Export all audit logs (not just current page) to CSV.
   * Fetches up to 1000 records in multiple requests.
   */
  const handleExport = async () => {
    setExporting(true);
    try {
      const allLogs: AuditLog[] = [];
      let currentPage = 1;
      const exportPageSize = 200; // Fetch 200 at a time
      let hasMore = true;

      // Fetch all pages until we have everything (max 5 requests = 1000 logs)
      while (hasMore && currentPage <= 5) {
        const { logs: batch, total: batchTotal } = await auditApi.list(accessToken, {
          action: actionFilter || undefined,
          page: currentPage,
          limit: exportPageSize,
        });
        
        allLogs.push(...batch);
        
        // Check if we've fetched everything
        if (allLogs.length >= batchTotal || batch.length < exportPageSize) {
          hasMore = false;
        } else {
          currentPage++;
        }
      }

      // Generate CSV and download
      const csv = logsToCSV(allLogs);
      const timestamp = new Date().toISOString().replace(/[:.]/g, '-').slice(0, 19);
      const filterSuffix = actionFilter ? `-${actionFilter.replace('.', '')}` : '';
      const filename = `audit-log${filterSuffix}-${timestamp}.csv`;
      
      downloadCSV(csv, filename);
      toast.success(`Exported ${allLogs.length} audit log entries`);
    } catch (err: any) {
      toast.error(err.message ?? 'Failed to export audit log');
    } finally {
      setExporting(false);
    }
  };

  // Only show full-page spinner on initial load
  if (loading && isInitialLoad.current) return <PageSpinner />;

  return (
    <div className="p-6 space-y-5 max-w-7xl">
      <PageHeader
        title="Audit Log"
        subtitle="A complete record of all significant actions in the system"
        action={
          <div className="flex items-center gap-2">
            {/* Export CSV button */}
            <button
              onClick={handleExport}
              disabled={exporting}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border
                       border-gray-200 text-xs font-medium text-gray-600 hover:bg-gray-50 
                       disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
            >
              <Download className={`w-3.5 h-3.5 ${exporting ? 'animate-pulse' : ''}`} />
              {exporting ? 'Exporting…' : 'Export CSV'}
            </button>

            {/* Refresh button — only refreshes the table, not the whole page */}
            <button
              onClick={() => fetchLogs(true)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border
                       border-gray-200 text-xs font-medium text-gray-600 hover:bg-gray-50 transition-colors"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
              Refresh
            </button>
          </div>
        }
      />

      {error && <ErrorBanner message={error} onRetry={() => fetchLogs(true)} />}

      {/* Filters row */}
      <div className="flex flex-col sm:flex-row gap-3">
        {/* Action filter */}
        <div className="flex gap-1.5 flex-wrap">
          {FILTER_OPTIONS.map(({ value, label }) => (
            <button
              key={value}
              onClick={() => setActionFilter(value)}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold border transition-colors ${
                actionFilter === value
                  ? 'bg-[#2596be] text-white border-[#2596be]'
                  : 'bg-white text-gray-600 border-gray-200 hover:bg-gray-50'
              }`}
            >
              {label}
            </button>
          ))}
        </div>

        {/* Search */}
        <div className="relative ml-auto w-full sm:w-64">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400 pointer-events-none" />
          <input
            type="search"
            placeholder="Search by name or action…"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="w-full pl-9 pr-4 py-2 text-sm border border-gray-200 rounded-lg bg-white
                       focus:outline-none focus:ring-2 focus:ring-[#2596be]/30 focus:border-[#2596be]"
          />
        </div>
      </div>

      {/* Total count */}
      <p className="text-xs text-gray-400">
        {total.toLocaleString()} total event{total !== 1 ? 's' : ''}
        {actionFilter && ` · filtered by "${actionFilter}"`}
      </p>

      {/* Table — shows loading overlay on refresh instead of full-page spinner */}
      <Card className="overflow-hidden relative">
        {/* Loading overlay for refresh (not initial load) */}
        {loading && !isInitialLoad.current && (
          <div className="absolute inset-0 bg-white/60 z-10 flex items-center justify-center">
            <RefreshCw className="w-6 h-6 text-[#2596be] animate-spin" />
          </div>
        )}

        {visible.length === 0 && !loading ? (
          <EmptyState icon={Shield} message="No audit events match your filters." />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-gray-100 bg-gray-50">
                  {['Time', 'Action', 'Performed by', 'Target', 'Details'].map((h) => (
                    <th key={h} className="px-5 py-3 text-[11px] font-semibold text-gray-500 uppercase tracking-wide whitespace-nowrap">
                      {h}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-50">
                {visible.map((log) => {
                  const meta  = ACTION_META[log.action];
                  const group = meta?.group ?? 'other';
                  const Icon  = GROUP_ICON[group];

                  return (
                    <tr key={log.id} className="hover:bg-gray-50/60 transition-colors">
                      {/* Time */}
                      <td className="px-5 py-3.5 whitespace-nowrap">
                        <p className="text-xs font-medium text-gray-700">{formatRelative(log.created_at)}</p>
                        <p className="text-[10px] text-gray-400 mt-0.5">
                          {new Date(log.created_at).toLocaleString('en-GB', {
                            day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit',
                          })}
                        </p>
                      </td>

                      {/* Action */}
                      <td className="px-4 py-3.5 whitespace-nowrap">
                        <div className="flex items-center gap-2">
                          <div className="w-6 h-6 rounded-lg bg-gray-100 flex items-center justify-center flex-shrink-0">
                            <Icon className="w-3.5 h-3.5 text-gray-500" />
                          </div>
                          <ActionBadge action={log.action} />
                        </div>
                      </td>

                      {/* Actor */}
                      <td className="px-4 py-3.5 whitespace-nowrap">
                        {log.actor_name ? (
                          <div>
                            <p className="text-sm font-medium text-gray-800">{log.actor_name}</p>
                            <p className="text-[10px] text-gray-400 font-mono">{log.actor_id?.slice(0, 8)}…</p>
                          </div>
                        ) : (
                          <span className="text-xs text-gray-400 italic">System</span>
                        )}
                      </td>

                      {/* Target */}
                      <td className="px-4 py-3.5 whitespace-nowrap">
                        {log.target_name ? (
                          <div>
                            <p className="text-sm font-medium text-gray-800">{log.target_name}</p>
                            <p className="text-[10px] text-gray-400 capitalize">{log.target_type}</p>
                          </div>
                        ) : (
                          <span className="text-gray-300">—</span>
                        )}
                      </td>

                      {/* Details */}
                      <td className="px-4 py-3.5">
                        <DetailsCell details={log.details} />
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </Card>

      {/* Pagination */}
      {totalPages > 1 && (
        <div className="flex items-center justify-between">
          <p className="text-xs text-gray-400">
            Page {page} of {totalPages}
          </p>
          <div className="flex items-center gap-2">
            <button
              onClick={() => setPage((p) => Math.max(1, p - 1))}
              disabled={page === 1 || loading}
              className="flex items-center gap-1 px-3 py-1.5 text-xs font-medium rounded-lg border
                         border-gray-200 text-gray-600 hover:bg-gray-50 disabled:opacity-40
                         disabled:cursor-not-allowed transition-colors"
            >
              <ChevronLeft className="w-3.5 h-3.5" /> Previous
            </button>
            <button
              onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
              disabled={page === totalPages || loading}
              className="flex items-center gap-1 px-3 py-1.5 text-xs font-medium rounded-lg border
                         border-gray-200 text-gray-600 hover:bg-gray-50 disabled:opacity-40
                         disabled:cursor-not-allowed transition-colors"
            >
              Next <ChevronRight className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      )}
    </div>
  );
}