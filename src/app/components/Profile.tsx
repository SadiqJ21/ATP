import { useEffect, useState, useCallback } from 'react';
import {
  Mail, Briefcase, Building, MapPin, Phone,
  User, ShieldCheck, Edit2, Save, X, KeyRound,
  CheckCircle, Clock, Award, AlertCircle, BookOpen,
} from 'lucide-react';
import { toast } from 'sonner';
import {
  profilesApi, enrollmentsApi, certificationsApi,
  type Profile as ProfileType, type Enrollment, type Certification,
} from '../../lib/api';
import { PageHeader, Card, ErrorBanner, PageSpinner, Button } from './ui/shared';

interface ProfileProps {
  profile: { id: string; role: string };
  accessToken: string;
  onProfileUpdate?: (updated: ProfileType) => void;
  /** When provided, renders a back button (used when viewing another user's profile) */
  onBack?: () => void;
}

const ROLE_BADGE: Record<string, string> = {
  admin:   'bg-purple-50 text-purple-700 border-purple-200',
  manager: 'bg-blue-50   text-blue-700   border-blue-200',
  trainee: 'bg-green-50  text-green-700  border-green-200',
};

// ─── Info Row ─────────────────────────────────────────────────────────────────

function InfoRow({
  icon: Icon, label, value, editing, editValue, onEdit, type = 'text',
}: {
  icon: React.ElementType;
  label: string;
  value?: string;
  editing?: boolean;
  editValue?: string;
  onEdit?: (val: string) => void;
  type?: string;
}) {
  return (
    <div className="flex items-start gap-3">
      <div className="mt-0.5 w-8 h-8 rounded-lg bg-blue-50 flex items-center justify-center flex-shrink-0">
        <Icon className="w-4 h-4 text-[#2596be]" />
      </div>
      <div className="flex-1 min-w-0">
        <p className="text-[11px] font-semibold text-gray-400 uppercase tracking-wide">{label}</p>
        {editing && onEdit ? (
          <input
            type={type}
            value={editValue ?? ''}
            onChange={(e) => onEdit(e.target.value)}
            placeholder={`Enter ${label.toLowerCase()}…`}
            className="mt-1 w-full px-3 py-1.5 text-sm border border-gray-300 rounded-lg
                       focus:outline-none focus:ring-2 focus:ring-[#2596be]/30 focus:border-[#2596be]"
          />
        ) : (
          <p className="text-sm text-gray-800 mt-0.5 break-words">{value || '—'}</p>
        )}
      </div>
    </div>
  );
}

// ─── Password Reset Card ──────────────────────────────────────────────────────

function PasswordResetCard({ accessToken }: { accessToken: string }) {
  const [currentPw, setCurrentPw]     = useState('');
  const [newPw, setNewPw]             = useState('');
  const [confirmPw, setConfirmPw]     = useState('');
  const [saving, setSaving]           = useState(false);
  const [error, setError]             = useState('');

  const strength = (() => {
    if (!newPw) return 0;
    let s = 0;
    if (newPw.length >= 8)           s++;
    if (/[A-Z]/.test(newPw))         s++;
    if (/[0-9]/.test(newPw))         s++;
    if (/[^A-Za-z0-9]/.test(newPw))  s++;
    return s;
  })();

  const strengthMeta = [
    null,
    { label: 'Weak',   bar: 'bg-red-400',    text: 'text-red-500'    },
    { label: 'Fair',   bar: 'bg-yellow-400', text: 'text-yellow-600' },
    { label: 'Good',   bar: 'bg-blue-400',   text: 'text-blue-600'   },
    { label: 'Strong', bar: 'bg-green-500',  text: 'text-green-600'  },
  ][strength];

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');

    if (!currentPw)          { setError('Current password is required'); return; }
    if (newPw.length < 8)    { setError('New password must be at least 8 characters'); return; }
    if (newPw !== confirmPw) { setError('New passwords do not match'); return; }
    if (currentPw === newPw) { setError('New password must differ from your current password'); return; }

    setSaving(true);
    try {
      const res = await fetch(
        `https://${import.meta.env.VITE_SUPABASE_PROJECT_ID}.supabase.co/auth/v1/user`,
        {
          method: 'PUT',
          headers: {
            'Content-Type': 'application/json',
            'Authorization': `Bearer ${accessToken}`,
            'apikey': import.meta.env.VITE_SUPABASE_ANON_KEY,
          },
          body: JSON.stringify({ password: newPw }),
        },
      );

      if (!res.ok) {
        const json = await res.json().catch(() => ({}));
        throw new Error(json?.message ?? 'Password update failed');
      }

      toast.success('Password updated successfully');
      setCurrentPw(''); setNewPw(''); setConfirmPw('');
    } catch (err: any) {
      setError(err.message ?? 'Failed to update password');
    } finally {
      setSaving(false);
    }
  };

  const mismatch = confirmPw.length > 0 && confirmPw !== newPw;

  return (
    <Card className="overflow-hidden">
      <div className="px-5 py-3.5 border-b border-gray-100 bg-gray-50 rounded-t-xl flex items-center gap-2">
        <KeyRound className="w-4 h-4 text-[#2596be]" />
        <h3 className="text-sm font-semibold text-gray-700">Change Password</h3>
      </div>

      <form onSubmit={handleSave} className="p-5 space-y-4">
        <div>
          <label className="block text-xs font-semibold text-gray-500 uppercase tracking-wide mb-1.5">
            Current password
          </label>
          <input
            type="password" 
            value={currentPw}
            onChange={(e) => setCurrentPw(e.target.value)}
            placeholder="Enter current password"
            autoComplete="current-password"
            className="w-full px-3.5 py-2.5 text-sm border border-gray-300 rounded-lg
                       focus:outline-none focus:ring-2 focus:ring-[#2596be]/30 focus:border-[#2596be]"
          />
        </div>

        <div>
          <label className="block text-xs font-semibold text-gray-500 uppercase tracking-wide mb-1.5">
            New password
          </label>
          <input
            type="password"
            value={newPw}
            onChange={(e) => setNewPw(e.target.value)}
            placeholder="At least 8 characters"
            autoComplete="new-password"
            className="w-full px-3.5 py-2.5 text-sm border border-gray-300 rounded-lg
                       focus:outline-none focus:ring-2 focus:ring-[#2596be]/30 focus:border-[#2596be]"
          />
          {newPw && strengthMeta && (
            <div className="mt-2 space-y-1">
              <div className="flex gap-1">
                {[1, 2, 3, 4].map((i) => (
                  <div key={i} className={`h-1 flex-1 rounded-full transition-colors duration-300 ${i <= strength ? strengthMeta.bar : 'bg-gray-200'}`} />
                ))}
              </div>
              <p className={`text-[11px] font-semibold ${strengthMeta.text}`}>{strengthMeta.label}</p>
            </div>
          )}
        </div>

        <div>
          <label className="block text-xs font-semibold text-gray-500 uppercase tracking-wide mb-1.5">
            Confirm new password
          </label>
          <input
            type="password"
            value={confirmPw}
            onChange={(e) => setConfirmPw(e.target.value)}
            placeholder="Repeat new password"
            autoComplete="new-password"
            className={`w-full px-3.5 py-2.5 text-sm border rounded-lg focus:outline-none focus:ring-2 focus:ring-[#2596be]/30 focus:border-[#2596be] transition-colors ${mismatch ? 'border-red-300 bg-red-50/40' : 'border-gray-300'}`}
          />
          {mismatch && <p className="text-[11px] text-red-500 mt-1">Passwords don't match</p>}
        </div>

        {error && (
          <div className="flex items-center gap-2 p-3 bg-red-50 border border-red-100 rounded-lg text-red-700 text-xs">
            <AlertCircle className="w-3.5 h-3.5 flex-shrink-0" />
            {error}
          </div>
        )}

        <div className="flex justify-end pt-1">
          <Button type="submit" loading={saving} size="sm">
            <Save className="w-3.5 h-3.5" /> Update password
          </Button>
        </div>
      </form>
    </Card>
  );
}

// ─── Trainee Summary Card ─────────────────────────────────────────────────────

function TraineeSummaryCard({ userId, accessToken }: { userId: string, accessToken: string }) {
  const [enrollments, setEnrollments]       = useState<Enrollment[]>([]);
  const [certifications, setCertifications] = useState<Certification[]>([]);
  const [loading, setLoading]               = useState(true);

  useEffect(() => {
    Promise.all([
      enrollmentsApi.list(accessToken, userId),
      certificationsApi.list(accessToken, userId),
    ])
      .then(([enr, certs]) => { setEnrollments(enr); setCertifications(certs); })
      .catch(() => { /* Non-critical error */ })
      .finally(() => setLoading(false));
  }, [accessToken, userId]);

  const activeCount    = enrollments.filter((e) => e.status === 'enrolled').length;
  const pendingCount   = enrollments.filter((e) => e.status === 'pending').length;
  const completedCount = enrollments.filter((e) => e.status === 'completed').length;

  const now      = Date.now();
  const in30     = now + 30 * 86_400_000;
  const expired  = certifications.filter((c) => new Date(c.expiry_date).getTime() <= now);
  const expiring = certifications.filter((c) => {
    const t = new Date(c.expiry_date).getTime();
    return t > now && t <= in30;
  });
  const active   = certifications.filter((c) => new Date(c.expiry_date).getTime() > in30);

  const status = expired.length > 0 ? 'red' : expiring.length > 0 ? 'yellow' : 'green';
  const statusCfg = {
    green:  { label: 'Compliant',     cls: 'bg-green-50  border-green-200  text-green-700',  dot: 'bg-green-500'  },
    yellow: { label: 'Expiring soon', cls: 'bg-yellow-50 border-yellow-200 text-yellow-700', dot: 'bg-yellow-400' },
    red:    { label: 'Non-compliant', cls: 'bg-red-50    border-red-200    text-red-700',    dot: 'bg-red-500'    },
  }[status];

  const STATS = [
    { label: 'Active',    value: activeCount,    icon: BookOpen,     iconCls: 'text-blue-600   bg-blue-50'   },
    { label: 'Pending',   value: pendingCount,   icon: Clock,         iconCls: 'text-yellow-600 bg-yellow-50' },
    { label: 'Completed', value: completedCount, icon: CheckCircle,   iconCls: 'text-green-600  bg-green-50'  },
  ];

  // Sort certifications: expired first, then expiring, then active
  const sortedCerts = [...certifications].sort((a, b) => {
    const aExp = new Date(a.expiry_date).getTime();
    const bExp = new Date(b.expiry_date).getTime();
    return aExp - bExp; // Soonest expiry first
  });

  const getCertExpiryInfo = (expiryDate: string) => {
    const exp = new Date(expiryDate).getTime();
    if (exp <= now) return { label: 'Expired', cls: 'text-red-600 bg-red-50 border-red-200', icon: AlertCircle };
    if (exp <= in30) return { label: 'Expiring soon', cls: 'text-yellow-600 bg-yellow-50 border-yellow-200', icon: Clock };
    return { label: 'Active', cls: 'text-green-600 bg-green-50 border-green-200', icon: CheckCircle };
  };

  return (
    <Card className="overflow-hidden">
      <div className="px-5 py-3.5 border-b border-gray-100 bg-gray-50 rounded-t-xl flex items-center gap-2">
        <Award className="w-4 h-4 text-[#2596be]" />
        <h3 className="text-sm font-semibold text-gray-700">Training Summary</h3>
      </div>

      {loading ? (
        <div className="p-5 animate-pulse space-y-3">
          <div className="grid grid-cols-3 gap-2">
            {[1, 2, 3].map((i) => <div key={i} className="h-16 bg-gray-100 rounded-xl" />)}
          </div>
          <div className="h-10 bg-gray-100 rounded-xl" />
          <div className="space-y-2">
            {[1, 2, 3].map((i) => <div key={i} className="h-14 bg-gray-100 rounded-lg" />)}
          </div>
        </div>
      ) : (
        <div className="p-5 space-y-5">
          {/* Courses stats */}
          <div>
            <p className="text-[11px] font-semibold text-gray-400 uppercase tracking-wide mb-2">Courses</p>
            <div className="grid grid-cols-3 gap-2">
              {STATS.map(({ label, value, icon: Icon, iconCls }) => (
                <div key={label} className="flex flex-col items-center gap-1.5 py-3 px-2 rounded-xl bg-gray-50 border border-gray-100 text-center">
                  <div className={`w-7 h-7 rounded-lg flex items-center justify-center ${iconCls}`}>
                    <Icon className="w-3.5 h-3.5" />
                  </div>
                  <span className="text-2xl font-bold text-gray-900 leading-none">{value}</span>
                  <span className="text-[11px] text-gray-400 font-medium">{label}</span>
                </div>
              ))}
            </div>
          </div>

          {/* Compliance status */}
          <div>
            <p className="text-[11px] font-semibold text-gray-400 uppercase tracking-wide mb-2">Compliance Status</p>
            <div className={`flex items-center justify-between px-4 py-2.5 rounded-xl border ${statusCfg.cls}`}>
              <div className="flex items-center gap-2">
                <span className={`w-2 h-2 rounded-full flex-shrink-0 ${statusCfg.dot}`} />
                <span className="text-sm font-semibold">{statusCfg.label}</span>
              </div>
              <div className="flex items-center gap-3 text-xs font-medium">
                <span>{active.length} active</span>
                {expiring.length > 0 && <span className="text-yellow-600">{expiring.length} expiring</span>}
                {expired.length > 0 && <span className="text-red-600">{expired.length} expired</span>}
              </div>
            </div>
          </div>

          {/* Certifications list */}
          <div>
            <p className="text-[11px] font-semibold text-gray-400 uppercase tracking-wide mb-2">
              Certifications ({certifications.length})
            </p>
            {certifications.length === 0 ? (
              <p className="text-sm text-gray-500 text-center py-4">No certifications yet.</p>
            ) : (
              <div className="space-y-2">
                {sortedCerts.map((cert) => {
                  const expiryInfo = getCertExpiryInfo(cert.expiry_date);
                  const ExpiryIcon = expiryInfo.icon;
                  const displayName = cert.name || cert.courses?.title || 'Untitled Certificate';

                  return (
                    <div
                      key={cert.id}
                      className={`flex items-center justify-between p-3 rounded-lg border ${expiryInfo.cls}`}
                    >
                      <div className="min-w-0 flex-1">
                        <p className="text-sm font-medium text-gray-800 truncate">
                          {displayName}
                        </p>
                        <div className="flex items-center gap-3 mt-1 text-[11px] text-gray-500">
                          <span>
                            <span className="font-medium text-gray-600">Issued:</span>{' '}
                            {new Date(cert.issued_date).toLocaleDateString('en-GB')}
                          </span>
                          <span>
                            <span className="font-medium text-gray-600">Expires:</span>{' '}
                            {new Date(cert.expiry_date).toLocaleDateString('en-GB')}
                          </span>
                        </div>
                      </div>
                      <div className="flex items-center gap-1.5 flex-shrink-0 ml-3">
                        <ExpiryIcon className="w-3.5 h-3.5" />
                        <span className="text-[11px] font-semibold">{expiryInfo.label}</span>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      )}
    </Card>
  );
}

// ─── Main Profile Page ────────────────────────────────────────────────────────

export function Profile({ profile, accessToken, onProfileUpdate, onBack }: ProfileProps) {
  const [profileData, setProfileData] = useState<ProfileType | null>(null);
  const [loading, setLoading]         = useState(true);
  const [error, setError]             = useState<string | null>(null);
  const [editing, setEditing]         = useState(false);
  const [saving, setSaving]           = useState(false);
  const [draft, setDraft]             = useState<Partial<ProfileType>>({});

  const isReadOnly = Boolean(onBack);
  
  // Logic: Summary is visible if the profile being viewed belongs to a trainee
  const viewingTrainee = profileData?.role === 'trainee';

  const fetchProfile = useCallback(async () => {
    setError(null);
   try {
    const data = await profilesApi.get(profile.id, accessToken);
    setProfileData(data);
  } catch (err: any) {
    setError(err.message ?? 'Failed to load profile');
  } finally {
    setLoading(false);
  }
}, [profile.id, accessToken]);

  useEffect(() => { fetchProfile(); }, [fetchProfile]);

  const startEditing = () => {
    if (!profileData) return;
    setDraft({ phone: profileData.phone, address: profileData.address, job_title: profileData.job_title });
    setEditing(true);
  };

  const cancelEditing = () => { setEditing(false); setDraft({}); };

  const handleSave = async () => {
    setSaving(true);
    try {
      const updated = await profilesApi.update(profile.id, draft, accessToken);
      setProfileData(updated);
      onProfileUpdate?.(updated);
      toast.success('Profile updated');
      setEditing(false);
      setDraft({});
    } catch (err: any) {
      toast.error(err.message ?? 'Failed to save profile');
    } finally {
      setSaving(false);
    }
  };

  const setField = (key: keyof ProfileType) => (val: string) =>
    setDraft((prev) => ({ ...prev, [key]: val }));

  if (loading) return <PageSpinner />;
  if (error || !profileData) return <div className="p-6 max-w-3xl"><ErrorBanner message={error || "Profile not found"} onRetry={fetchProfile} /></div>;

  const initials = profileData.full_name.split(' ').map((n) => n[0]).slice(0, 2).join('').toUpperCase();
  const roleBadge = ROLE_BADGE[profileData.role] ?? 'bg-gray-100 text-gray-600 border-gray-200';

  return (
    <div className="p-6 max-w-3xl space-y-5">
      {onBack && (
        <button onClick={onBack} className="flex items-center gap-1.5 text-sm font-medium text-[#2596be] hover:underline">
          <svg className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" d="M15 19l-7-7 7-7" />
          </svg>
          Back to dashboard
        </button>
      )}

      <PageHeader
        title={isReadOnly ? profileData.full_name : 'My Profile'}
        subtitle={isReadOnly ? `Viewing ${profileData.role} profile` : 'View and update your personal information'}
        action={!isReadOnly && (
          !editing ? (
            <Button variant="secondary" onClick={startEditing}>
              <Edit2 className="w-3.5 h-3.5" /> Edit profile
            </Button>
          ) : (
            <div className="flex gap-2">
              <Button variant="secondary" onClick={cancelEditing} disabled={saving}><X className="w-3.5 h-3.5" /> Cancel</Button>
              <Button onClick={handleSave} loading={saving}><Save className="w-3.5 h-3.5" /> Save changes</Button>
            </div>
          )
        )}
      />

      <Card className="overflow-hidden">
        <div className="h-1.5 bg-gradient-to-r from-[#2596be] to-[#1a7a9e]" />
        <div className="p-6 space-y-6">
          <div className="flex items-center gap-5">
            <div className="w-20 h-20 rounded-2xl bg-gradient-to-br from-[#2596be] to-[#1a7a9e] flex items-center justify-center shadow-md flex-shrink-0">
              <span className="text-2xl font-bold text-white select-none">{initials}</span>
            </div>
            <div className="min-w-0">
              <h3 className="text-xl font-bold text-gray-900 truncate">{profileData.full_name}</h3>
              <p className="text-sm text-gray-400 mt-0.5 truncate">{profileData.email}</p>
              <span className={`inline-flex items-center gap-1.5 mt-2 px-2.5 py-0.5 rounded-full text-xs font-semibold border ${roleBadge}`}>
                <ShieldCheck className="w-3 h-3" />
                {profileData.role.charAt(0).toUpperCase() + profileData.role.slice(1)}
              </span>
            </div>
          </div>

          <div className="border-t border-gray-100" />

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
            <InfoRow icon={Mail} label="Email" value={profileData.email} />
            <InfoRow icon={Building} label="Department" value={profileData.departments?.name} />
            <InfoRow icon={Briefcase} label="Job title" value={profileData.job_title} />
            <InfoRow
              icon={Phone} label="Phone" type="tel"
              value={profileData.phone}
              editing={editing} editValue={draft.phone ?? ''} onEdit={setField('phone')}
            />
            <InfoRow
              icon={MapPin} label="Address"
              value={profileData.address}
              editing={editing} editValue={draft.address ?? ''} onEdit={setField('address')}
            />
            {profileData.role === 'trainee' && (
              <InfoRow 
                icon={User} 
                label="Manager" 
                value={
                  Array.isArray(profileData.manager) 
                    ? profileData.manager[0]?.full_name //temp for testing
                    : profileData.manager?.full_name    
                } 
              />
            )}
          </div>
        </div>
      </Card>

      {!isReadOnly && <PasswordResetCard accessToken={accessToken} />}

      {/*  trainee summary card, visible when viewing a trainee profile */}
      {viewingTrainee && (
        <TraineeSummaryCard userId={profileData.id} accessToken={accessToken} />
      )}
    </div>
  );
}