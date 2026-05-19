import { Bell, LogOut, MessageSquare } from 'lucide-react';
import { useState, useEffect, useCallback, useRef } from 'react';
import { notificationsApi, type Profile } from '../../lib/api';
import { ChatSidebar } from './ChatSidebar';
import logo from './ui/logo.png';

interface HeaderProps {
  profile: Profile;
  accessToken: string;
  onLogout: () => void;
  onNotificationClick: () => void;
}

const poll_interval = 30_000;

export function Header({
  profile,
  accessToken,
  onLogout,
  onNotificationClick,
}: HeaderProps) {
  const [unreadCount, setUnreadCount] = useState(0);
  const [imgError, setImgError] = useState(false);
  const [chatOpen, setChatOpen] = useState(false);
  const [showLogoutConfirm, setShowLogoutConfirm] = useState(false);
  const tokenRef = useRef(accessToken);
  tokenRef.current = accessToken;


  // Fetch unread notifications count
  const fetchUnread = useCallback(async () => {
    try {
      const data = await notificationsApi.list(tokenRef.current);
      setUnreadCount(data.filter((n) => !n.is_read).length);
    } catch {
    }
  }, []);

  useEffect(() => {
    fetchUnread();
    const interval = setInterval(fetchUnread, poll_interval);
    return () => clearInterval(interval);
  }, [fetchUnread]);

  const handleBellClick = () => {
    onNotificationClick();
    setUnreadCount(0);
  };

  const initials = profile.full_name
    .split(' ')
    .map((n) => n[0])
    .slice(0, 2)
    .join('')
    .toUpperCase();

  return (
    <>
      <header className="h-14 bg-white border-b border-gray-100 px-6 flex items-center justify-between flex-shrink-0 z-10">
        <div className="flex items-center gap-3">
          {!imgError ? (
            <img
              src={logo}
              alt="Alba Training Portal"
              className="h-10 max-h-[40px] w-auto max-w-[200px] object-contain 
                        transition-transform duration-300 hover:scale-[1.02]
                        drop-shadow-sm"
              onError={() => setImgError(true)}
              loading="eager"
            />
          ) : (
            <div className="h-10 flex items-center">
              <span className="text-lg font-bold text-gray-800 tracking-tight">
                Alba<span className="text-[#2596be]">Training</span>
              </span>
            </div>
          )}
        </div>

        {/* Right side */}
        <div className="flex items-center gap-2">
          {/* Chat button */}
          <button
            onClick={() => setChatOpen(true)}
            aria-label="Open chat"
            className="relative p-2 rounded-lg hover:bg-gray-100 transition-colors"
          >
            <MessageSquare className="w-4.5 h-4.5 text-gray-500" />
          </button>

          {/* Notifications bell */}
          <button
            onClick={handleBellClick}
            aria-label={`Notifications${unreadCount > 0 ? ` (${unreadCount} unread)` : ''}`}
            className="relative p-2 rounded-lg hover:bg-gray-100 transition-colors"
          >
            <Bell className="w-4.5 h-4.5 text-gray-500" />
            {unreadCount > 0 && (
              <span className="absolute -top-0.5 -right-0.5 min-w-[18px] h-[18px] px-1
                               bg-red-500 text-white text-[10px] font-bold rounded-full
                               flex items-center justify-center leading-none">
                {unreadCount > 99 ? '99+' : unreadCount}
              </span>
            )}
          </button>

          {/* User chip */}
          <div className="flex items-center gap-2.5 pl-2 pr-3 py-1.5 bg-gray-50 rounded-lg border border-gray-100">
            <div className="w-7 h-7 rounded-full bg-[#2596be] flex items-center justify-center flex-shrink-0">
              <span className="text-white text-[11px] font-semibold">{initials}</span>
            </div>
            <div className="hidden sm:block leading-tight">
              <p className="text-xs font-semibold text-gray-800 truncate max-w-[140px]">
                {profile.full_name}
              </p>
              <p className="text-[11px] text-gray-400 capitalize">{profile.role}</p>
            </div>
          </div>

          {/* Logout */}
          <button
            onClick={() => setShowLogoutConfirm(true)}
            title="Sign out"
            className="p-2 rounded-lg hover:bg-gray-100 text-gray-400 hover:text-gray-700 transition-colors"
          >
            <LogOut className="w-4 h-4" />
          </button>
        </div>
      </header>

      {/* Chat sidebar */}
      <ChatSidebar
        isOpen={chatOpen}
        onClose={() => setChatOpen(false)}
        profile={profile}
        accessToken={accessToken}
      />

      {/* Logout confirmation dialog */}
      {showLogoutConfirm && (
        <div className="fixed inset-0 z-[60] flex items-center justify-center bg-black/50 backdrop-blur-sm p-4">
          <div className="bg-white rounded-2xl shadow-xl w-full max-w-sm overflow-hidden">
            {/* Header */}
            <div className="px-6 pt-6 pb-4 text-center">
              <div className="w-12 h-12 rounded-full bg-red-100 flex items-center justify-center mx-auto mb-3">
                <LogOut className="w-5 h-5 text-red-500" />
              </div>
              <h3 className="text-lg font-bold text-gray-900">Sign out</h3>
              <p className="text-sm text-gray-500 mt-1">
                Are you sure you want to sign out of your account?
              </p>
            </div>

            {/* Actions */}
            <div className="px-6 pb-6 flex gap-3">
              <button
                onClick={() => setShowLogoutConfirm(false)}
                className="flex-1 px-4 py-2.5 border border-gray-300 rounded-lg text-sm font-medium
                         text-gray-700 hover:bg-gray-50 transition-colors"
              >
                Cancel
              </button>
              <button
                onClick={() => {
                  setShowLogoutConfirm(false);
                  onLogout();
                }}
                className="flex-1 px-4 py-2.5 bg-red-500 text-white rounded-lg text-sm font-semibold
                         hover:bg-red-600 transition-colors"
              >
                Sign out
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}