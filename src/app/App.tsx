import { useState, useEffect, useCallback } from 'react';
import { Toaster } from 'sonner';
import { Login } from './components/Login';
import { Header } from './components/Header';
import { Sidebar } from './components/Sidebar';
import { Dashboard } from './components/Dashboard';
import { CourseCatalog } from './components/CourseCatalog';
import { ArchivedCourses } from './components/Archivedcourses';
import { Enrollments } from './components/Enrollments';
import { Certifications } from './components/Certifications';
import { Profile } from './components/Profile';
import { Notifications } from './components/Notifications';
import { CourseContent } from './components/CourseContent';
import { UserManagement } from './components/UserManagement';
import { AuditLog } from './components/AuditLog';
import { type Session, type Profile as ProfileType } from '../lib/api';

// ─── Session persistence helpers ──────────────────────────────────────────────

const SESSION_KEY = 'atp_session';
const PROFILE_KEY = 'atp_profile';

function saveSession(session: Session, profile: ProfileType) {
  try {
    sessionStorage.setItem(SESSION_KEY, JSON.stringify(session));
    sessionStorage.setItem(PROFILE_KEY, JSON.stringify(profile));
  } catch {
    // Storage quota exceeded — fail silently
  }
}

function loadSession(): { session: Session; profile: ProfileType } | null {
  try {
    const rawSession = sessionStorage.getItem(SESSION_KEY);
    const rawProfile = sessionStorage.getItem(PROFILE_KEY);
    if (!rawSession || !rawProfile) return null;

    const session: Session = JSON.parse(rawSession);
    const profile: ProfileType = JSON.parse(rawProfile);

    // Reject if the JWT has already expired
    if (session.expires_at && Date.now() / 1000 > session.expires_at) {
      clearSession();
      return null;
    }

    return { session, profile };
  } catch {
    return null;
  }
}

function clearSession() {
  sessionStorage.removeItem(SESSION_KEY);
  sessionStorage.removeItem(PROFILE_KEY);
}

// ─── App ──────────────────────────────────────────────────────────────────────

export default function App() {
  const [session, setSession]               = useState<Session | null>(null);
  const [profile, setProfile]               = useState<ProfileType | null>(null);
  const [activeTab, setActiveTab]           = useState('dashboard');
  const [selectedCourseId, setSelectedCourseId] = useState<string | null>(null);
  const [showNotifications, setShowNotifications] = useState(false);
  const [hydrated, setHydrated]             = useState(false);

  // Restore session on mount
  useEffect(() => {
    const stored = loadSession();
    if (stored) {
      setSession(stored.session);
      setProfile(stored.profile);
    }
    setHydrated(true);
  }, []);

  const handleLogin = useCallback((newSession: Session, newProfile: ProfileType) => {
    setSession(newSession);
    setProfile(newProfile);
    saveSession(newSession, newProfile);

    // Route to role-appropriate default tab
    const defaultTab = newProfile.role === 'trainee' ? 'courses' : 'dashboard';
    setActiveTab(defaultTab);
  }, []);

  const handleLogout = useCallback(() => {
    setSession(null);
    setProfile(null);
    clearSession();
    setActiveTab('dashboard');
    setSelectedCourseId(null);
  }, []);

  const handleProfileUpdate = useCallback((updated: ProfileType) => {
    setProfile(updated);
    if (session) saveSession(session, updated);
  }, [session]);

  const handleTabChange = useCallback((tab: string) => {
    setActiveTab(tab);
    setSelectedCourseId(null); // clear course view when navigating away
    setViewingProfileId(null); // clear any viewed profile when navigating
  }, []);

  const [viewingProfileId, setViewingProfileId] = useState<string | null>(null);

  // Don't render until we've attempted session restore (avoids flash of login)
  if (!hydrated) return null;

  if (!session || !profile) {
    return (
      <>
        <Toaster position="bottom-right" richColors />
        <Login onLogin={handleLogin} />
      </>
    );
  }

  const sharedProps = {
    profile,
    accessToken: session.access_token,
  };

  const renderContent = () => {
    // Course detail view takes priority over tab routing
    if (selectedCourseId) {
      return (
        <CourseContent
          courseId={selectedCourseId}
          {...sharedProps}
          onBack={() => setSelectedCourseId(null)}
        />
      );
    }

    const courseClickHandler = (courseId: string) => setSelectedCourseId(courseId);

    // Manager clicked a trainee name in the dashboard — show their profile read-only
    if (viewingProfileId && activeTab === 'dashboard') {
      return (
        <Profile
          profile={{ id: viewingProfileId, role: 'trainee' }}
          accessToken={session.access_token}
          onBack={() => setViewingProfileId(null)}
        />
      );
    }

    switch (activeTab) {
      case 'dashboard':
        return (
          <Dashboard
            {...sharedProps}
            onViewProfile={(userId) => setViewingProfileId(userId)}
          />
        );

      case 'courses':
        return <CourseCatalog {...sharedProps} onCourseClick={courseClickHandler} />;

      case 'archived-courses':
        return <ArchivedCourses {...sharedProps} onCourseClick={courseClickHandler} />;

      case 'enrollments':
        return <Enrollments {...sharedProps} onCourseClick={courseClickHandler} />;

      case 'team-enrollments':
        return <Enrollments {...sharedProps} isManager onCourseClick={courseClickHandler} />;

      case 'certifications':
        return <Certifications {...sharedProps} />;

      case 'user-management':
        return <UserManagement {...sharedProps} />;

      case 'audit-log':
        return <AuditLog {...sharedProps} />;

      case 'profile':
        return <Profile {...sharedProps} onProfileUpdate={handleProfileUpdate} />;

      default:
        return <Dashboard {...sharedProps} />;
    }
  };

  return (
    <div className="h-screen flex flex-col bg-gray-50 overflow-hidden">
      <Toaster position="bottom-right" richColors />

      <Header
        profile={profile}
        accessToken={session.access_token}
        onLogout={handleLogout}
        onNotificationClick={() => setShowNotifications((v) => !v)}
      />

      <div className="flex-1 flex overflow-hidden">
        <Sidebar
          activeTab={activeTab}
          onTabChange={handleTabChange}
          role={profile.role}
        />

        <main className="flex-1 overflow-y-auto">
          {renderContent()}
        </main>
      </div>

      {showNotifications && (
        <Notifications
          accessToken={session.access_token}
          onClose={() => setShowNotifications(false)}
        />
      )}
    </div>
  );
}