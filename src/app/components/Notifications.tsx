import { useEffect, useState, useCallback } from 'react';
import { Bell, X, Check, CheckCheck, ClipboardList, RefreshCw, Award } from 'lucide-react';
import { notificationsApi, type Notification } from '../../lib/api';
import { EmptyState, ErrorBanner } from './ui/shared';

interface NotificationsProps {
  accessToken: string;
  onClose: () => void;
}

const TYPE_CONFIG: Record<
  Notification['type'],
  { icon: React.ElementType; color: string; bg: string }
> = {
  new_enrollment: { icon: ClipboardList, color: 'text-blue-600',   bg: 'bg-blue-50' },
  status_update:  { icon: RefreshCw,     color: 'text-green-600',  bg: 'bg-green-50' },
  expiry_warning: { icon: Award,         color: 'text-yellow-600', bg: 'bg-yellow-50' },
};

function formatRelativeTime(iso: string): string {
  const diff = Date.now() - new Date(iso).getTime();
  const mins = Math.floor(diff / 60_000);
  if (mins < 1) return 'Just now';
  if (mins < 60) return `${mins}m ago`;
  const hours = Math.floor(mins / 60);
  if (hours < 24) return `${hours}h ago`;
  return new Date(iso).toLocaleDateString();
}

export function Notifications({ accessToken, onClose }: NotificationsProps) {
  const [notifications, setNotifications] = useState<Notification[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [markingAll, setMarkingAll] = useState(false);

  const fetchNotifications = useCallback(async () => {
    setError(null);
    try {
      const data = await notificationsApi.list(accessToken);
      setNotifications(data);
    } catch (err: any) {
      setError(err.message ?? 'Failed to load notifications');
    } finally {
      setLoading(false);
    }
  }, [accessToken]);

  useEffect(() => {
    fetchNotifications();
  }, [fetchNotifications]);

  const markRead = async (id: string) => {
    // Optimistic update
    setNotifications((prev) =>
      prev.map((n) => (n.id === id ? { ...n, is_read: true } : n)),
    );
    try {
      await notificationsApi.markRead(id, accessToken);
    } catch {
      // Revert on failure
      fetchNotifications();
    }
  };

  const markAllRead = async () => {
    setMarkingAll(true);
    try {
      await notificationsApi.markAllRead(accessToken);
      setNotifications((prev) => prev.map((n) => ({ ...n, is_read: true })));
    } catch (err: any) {
      setError(err.message ?? 'Failed to mark all as read');
    } finally {
      setMarkingAll(false);
    }
  };

  const unreadCount = notifications.filter((n) => !n.is_read).length;

  return (
    // Backdrop
    <div
      className="fixed inset-0 bg-black/40 z-50 flex items-start justify-end"
      onClick={onClose}
    >
      {/* Panel */}
      <div
        className="w-full max-w-sm h-full bg-white shadow-2xl flex flex-col"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between px-5 py-4 border-b border-gray-100 flex-shrink-0">
          <div className="flex items-center gap-2.5">
            <Bell className="w-4.5 h-4.5 text-[#2596be]" />
            <h2 className="text-base font-bold text-gray-900">Notifications</h2>
            {unreadCount > 0 && (
              <span className="bg-red-500 text-white text-[10px] font-bold px-1.5 py-0.5 rounded-full">
                {unreadCount}
              </span>
            )}
          </div>
          <div className="flex items-center gap-1">
            {unreadCount > 0 && (
              <button
                onClick={markAllRead}
                disabled={markingAll}
                title="Mark all as read"
                className="flex items-center gap-1 px-2.5 py-1 text-xs font-medium text-[#2596be]
                           hover:bg-blue-50 rounded-lg transition-colors disabled:opacity-50"
              >
                <CheckCheck className="w-3.5 h-3.5" />
                All read
              </button>
            )}
            <button
              onClick={onClose}
              className="p-1.5 rounded-lg hover:bg-gray-100 text-gray-400 transition-colors"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto">
          {loading ? (
            <div className="p-5 space-y-3">
              {[1, 2, 3].map((i) => (
                <div key={i} className="animate-pulse flex gap-3 p-3">
                  <div className="w-9 h-9 rounded-lg bg-gray-100 flex-shrink-0" />
                  <div className="flex-1 space-y-2">
                    <div className="h-3 bg-gray-100 rounded w-3/4" />
                    <div className="h-3 bg-gray-100 rounded w-1/2" />
                  </div>
                </div>
              ))}
            </div>
          ) : error ? (
            <div className="p-5">
              <ErrorBanner message={error} onRetry={fetchNotifications} />
            </div>
          ) : notifications.length === 0 ? (
            <EmptyState icon={Bell} message="You're all caught up — no notifications." />
          ) : (
            <ul className="divide-y divide-gray-50">
              {notifications.map((n) => {
                const cfg = TYPE_CONFIG[n.type] ?? TYPE_CONFIG.status_update;
                const Icon = cfg.icon;
                return (
                  <li
                    key={n.id}
                    className={`flex items-start gap-3 px-5 py-4 transition-colors
                      ${n.is_read ? 'bg-white' : 'bg-blue-50/40'}`}
                  >
                    {/* Type icon */}
                    <div
                      className={`w-9 h-9 rounded-lg flex items-center justify-center flex-shrink-0 ${cfg.bg}`}
                    >
                      <Icon className={`w-4 h-4 ${cfg.color}`} />
                    </div>

                    {/* Content */}
                    <div className="flex-1 min-w-0">
                      <p className={`text-sm leading-snug ${n.is_read ? 'text-gray-600' : 'text-gray-800 font-medium'}`}>
                        {n.message}
                      </p>
                      <p className="text-[11px] text-gray-400 mt-1">
                        {formatRelativeTime(n.created_at)}
                      </p>
                    </div>

                    {/* Mark read */}
                    {!n.is_read && (
                      <button
                        onClick={() => markRead(n.id)}
                        title="Mark as read"
                        className="p-1 rounded-lg hover:bg-white text-green-500 flex-shrink-0"
                      >
                        <Check className="w-4 h-4" />
                      </button>
                    )}
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      </div>
    </div>
  );
}