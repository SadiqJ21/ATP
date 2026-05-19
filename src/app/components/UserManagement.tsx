import { useEffect, useState, useCallback } from 'react';
import {
  UserPlus, Trash2, Search, X, Save, Loader2,
  ShieldCheck, Users, ChevronDown, RefreshCw, UserCog,
} from 'lucide-react';
import { toast } from 'sonner';
import {
  usersApi, profilesApi, departmentsApi,
  type Profile, type Department, type CreateUserPayload,
} from '../../lib/api';
import {
  PageHeader, Card, Button, ErrorBanner, PageSpinner,
  EmptyState, ConfirmDialog,
} from './ui/shared';

interface UserManagementProps {
  profile: Profile;
  accessToken: string;
}

// ─── Role config ──────────────────────────────────────────────────────────────

const ROLE_CFG: Record<string, { label: string; cls: string }> = {
  admin:   { label: 'Admin',   cls: 'bg-purple-100 text-purple-700 border-purple-200' },
  manager: { label: 'Manager', cls: 'bg-blue-100   text-blue-700   border-blue-200'  },
  trainee: { label: 'Trainee', cls: 'bg-green-100  text-green-700  border-green-200' },
};

// ─── Create User Modal ────────────────────────────────────────────────────────

function CreateUserModal({
  managers,
  departments,
  token,
  onSuccess,
  onClose,
}: {
  managers: Profile[];
  departments: Department[];
  token: string;
  onSuccess: () => void;
  onClose: () => void;
}) {
  const [form, setForm] = useState<Partial<CreateUserPayload>>({ role: 'trainee' });
  const [saving, setSaving]   = useState(false);
  const [error, setError]     = useState('');

  const set = (key: keyof CreateUserPayload) =>
    (val: string) => setForm((f) => ({ ...f, [key]: val }));

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');

    if (!form.email?.trim())     { setError('Email is required'); return; }
    if (!form.full_name?.trim()) { setError('Full name is required'); return; }
    if (!form.password)          { setError('Password is required'); return; }
    if ((form.password?.length ?? 0) < 8) { setError('Password must be at least 8 characters'); return; }
    if (form.role === 'trainee' && !form.manager_id) { setError('A line manager must be assigned to trainees'); return; }

    setSaving(true);
    try {
      await usersApi.create(form as CreateUserPayload, token);
      toast.success(`${form.full_name} added successfully`);
      onSuccess();
      onClose();
    } catch (err: any) {
      setError(err.message ?? 'Failed to create user');
    } finally {
      setSaving(false);
    }
  };

  const inputCls = `w-full px-3.5 py-2.5 text-sm border border-gray-300 rounded-lg bg-white
                    focus:outline-none focus:ring-2 focus:ring-[#2596be]/30 focus:border-[#2596be]`;

  return (
    <div className="fixed inset-0 bg-black/40 flex items-center justify-center z-50 p-4">
      <div className="bg-white rounded-2xl shadow-xl w-full max-w-lg max-h-[90vh] flex flex-col">
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-gray-100 flex-shrink-0">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-[#2596be] flex items-center justify-center">
              <UserPlus className="w-4 h-4 text-white" />
            </div>
            <h3 className="text-base font-bold text-gray-900">Add new user</h3>
          </div>
          <button onClick={onClose} className="p-1.5 rounded-lg hover:bg-gray-100 text-gray-400">
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Form */}
        <form onSubmit={handleSubmit} className="flex-1 overflow-y-auto p-6 space-y-4">

          {/* Role selector — prominent */}
          <div>
            <label className="block text-xs font-semibold text-gray-500 uppercase tracking-wide mb-2">
              Role <span className="text-red-500">*</span>
            </label>
            <div className="grid grid-cols-3 gap-2">
              {(['trainee', 'manager', 'admin'] as const).map((r) => {
                const cfg = ROLE_CFG[r];
                const active = form.role === r;
                return (
                  <button
                    key={r}
                    type="button"
                    onClick={() => setForm((f) => ({ ...f, role: r, manager_id: r !== 'trainee' ? undefined : f.manager_id }))}
                    className={`flex flex-col items-center gap-1 py-3 rounded-xl border-2 text-xs font-semibold
                                transition-all ${active
                                  ? 'border-[#2596be] bg-blue-50 text-[#2596be]'
                                  : 'border-gray-200 text-gray-500 hover:border-gray-300'}`}
                  >
                    <ShieldCheck className="w-4 h-4" />
                    {cfg.label}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div className="col-span-2">
              <label className="block text-xs font-semibold text-gray-500 uppercase tracking-wide mb-1.5">
                Full name <span className="text-red-500">*</span>
              </label>
              <input value={form.full_name ?? ''} onChange={(e) => set('full_name')(e.target.value)}
                placeholder="Jane Smith" className={inputCls} />
            </div>

            <div className="col-span-2">
              <label className="block text-xs font-semibold text-gray-500 uppercase tracking-wide mb-1.5">
                Email <span className="text-red-500">*</span>
              </label>
              <input type="email" value={form.email ?? ''} onChange={(e) => set('email')(e.target.value)}
                placeholder="jane@company.com" autoComplete="off" className={inputCls} />
            </div>

            <div className="col-span-2">
              <label className="block text-xs font-semibold text-gray-500 uppercase tracking-wide mb-1.5">
                Password <span className="text-red-500">*</span>
              </label>
              <input type="password" value={form.password ?? ''} onChange={(e) => set('password')(e.target.value)}
                placeholder="Minimum 8 characters" autoComplete="new-password" className={inputCls} />
            </div>

            <div>
              <label className="block text-xs font-semibold text-gray-500 uppercase tracking-wide mb-1.5">
                Job title
              </label>
              <input value={form.job_title ?? ''} onChange={(e) => set('job_title')(e.target.value)}
                placeholder="e.g. Operator" className={inputCls} />
            </div>

            <div>
              <label className="block text-xs font-semibold text-gray-500 uppercase tracking-wide mb-1.5">
                Phone
              </label>
              <input type="tel" value={form.phone ?? ''} onChange={(e) => set('phone')(e.target.value)}
                placeholder="+973 …" className={inputCls} />
            </div>

            <div className="col-span-2">
              <label className="block text-xs font-semibold text-gray-500 uppercase tracking-wide mb-1.5">
                Department
              </label>
              <select value={form.department_id ?? ''} onChange={(e) => set('department_id')(e.target.value)}
                className={inputCls}>
                <option value="">Select department…</option>
                {departments.map((d) => <option key={d.id} value={d.id}>{d.name}</option>)}
              </select>
            </div>

            {form.role === 'trainee' && (
              <div className="col-span-2">
                <label className="block text-xs font-semibold text-gray-500 uppercase tracking-wide mb-1.5">
                  Line manager <span className="text-red-500">*</span>
                </label>
                <select value={form.manager_id ?? ''} onChange={(e) => set('manager_id')(e.target.value)}
                  className={inputCls}>
                  <option value="">Select manager…</option>
                  {managers.map((m) => <option key={m.id} value={m.id}>{m.full_name}</option>)}
                </select>
              </div>
            )}
          </div>

          {error && (
            <div className="flex items-center gap-2 p-3 bg-red-50 border border-red-100 rounded-lg text-red-700 text-xs">
              <X className="w-3.5 h-3.5 flex-shrink-0" /> {error}
            </div>
          )}
        </form>

        <div className="px-6 py-4 border-t border-gray-100 flex justify-end gap-3 flex-shrink-0">
          <Button variant="secondary" type="button" onClick={onClose}>Cancel</Button>
          <Button loading={saving} onClick={handleSubmit as any}>
            <Save className="w-3.5 h-3.5" /> Create user
          </Button>
        </div>
      </div>
    </div>
  );
}

// ─── Reassign Manager Modal ───────────────────────────────────────────────────

function ReassignManagerModal({
  trainee,
  managers,
  token,
  onSuccess,
  onClose,
}: {
  trainee: Profile;
  managers: Profile[];
  token: string;
  onSuccess: () => void;
  onClose: () => void;
}) {
  const [managerId, setManagerId] = useState(trainee.manager_id ?? '');
  const [saving, setSaving]       = useState(false);

  const handleSave = async () => {
    if (!managerId) { toast.error('Select a manager first'); return; }
    setSaving(true);
    try {
      await usersApi.reassignManager(trainee.id, managerId, token);
      toast.success('Manager updated');
      onSuccess();
      onClose();
    } catch (err: any) {
      toast.error(err.message ?? 'Failed to update manager');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 bg-black/40 flex items-center justify-center z-50 p-4">
      <div className="bg-white rounded-2xl shadow-xl w-full max-w-sm">
        <div className="flex items-center justify-between px-6 py-4 border-b border-gray-100">
          <h3 className="text-base font-bold text-gray-900">Reassign manager</h3>
          <button onClick={onClose} className="p-1.5 rounded-lg hover:bg-gray-100 text-gray-400">
            <X className="w-4 h-4" />
          </button>
        </div>
        <div className="p-6 space-y-4">
          <p className="text-sm text-gray-600">
            Reassigning manager for <span className="font-semibold text-gray-900">{trainee.full_name}</span>.
          </p>
          <div>
            <label className="block text-xs font-semibold text-gray-500 uppercase tracking-wide mb-1.5">
              New line manager
            </label>
            <select
              value={managerId}
              onChange={(e) => setManagerId(e.target.value)}
              className="w-full px-3.5 py-2.5 text-sm border border-gray-300 rounded-lg bg-white
                         focus:outline-none focus:ring-2 focus:ring-[#2596be]/30 focus:border-[#2596be]"
            >
              <option value="">Select manager…</option>
              {managers.map((m) => <option key={m.id} value={m.id}>{m.full_name}</option>)}
            </select>
          </div>
          <div className="flex justify-end gap-3">
            <Button variant="secondary" onClick={onClose}>Cancel</Button>
            <Button loading={saving} onClick={handleSave}>
              <Save className="w-3.5 h-3.5" /> Save
            </Button>
          </div>
        </div>
      </div>
    </div>
  );
}

// ─── User Row ─────────────────────────────────────────────────────────────────

function UserRow({
  user,
  managers,
  token,
  onDelete,
  onReassign,
  isSelf,
}: {
  user: Profile;
  managers: Profile[];
  token: string;
  onDelete: (user: Profile) => void;
  onReassign: (user: Profile) => void;
  isSelf: boolean;
}) {
  const cfg      = ROLE_CFG[user.role];
  const initials = user.full_name.split(' ').map((n) => n[0]).slice(0, 2).join('').toUpperCase();

  return (
    <tr className="hover:bg-gray-50 transition-colors">
      {/* Avatar + name */}
      <td className="px-5 py-3.5 whitespace-nowrap">
        <div className="flex items-center gap-3">
          <div className="w-8 h-8 rounded-full bg-gradient-to-br from-[#2596be] to-[#1a7a9e]
                          flex items-center justify-center flex-shrink-0">
            <span className="text-[11px] font-bold text-white select-none">{initials}</span>
          </div>
          <div className="min-w-0">
            <p className="text-sm font-semibold text-gray-800 truncate max-w-[180px]">
              {user.full_name}
              {isSelf && <span className="ml-1.5 text-[10px] text-gray-400 font-normal">(you)</span>}
            </p>
            <p className="text-xs text-gray-400 truncate max-w-[180px]">{user.email}</p>
          </div>
        </div>
      </td>

      {/* Role */}
      <td className="px-4 py-3.5 whitespace-nowrap">
        <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-semibold border ${cfg.cls}`}>
          {cfg.label}
        </span>
      </td>

      {/* Department */}
      <td className="px-4 py-3.5 whitespace-nowrap">
        <span className="text-sm text-gray-600">{user.departments?.name ?? '—'}</span>
      </td>

      {/* Manager */}
      <td className="px-4 py-3.5 whitespace-nowrap">
        <span className="text-sm text-gray-600">{user.manager?.full_name ?? '—'}</span>
      </td>

      {/* Actions */}
      <td className="px-4 py-3.5 whitespace-nowrap text-right">
        <div className="flex items-center justify-end gap-1.5">
          {user.role === 'trainee' && (
            <button
              onClick={() => onReassign(user)}
              title="Reassign manager"
              className="p-1.5 rounded-lg text-gray-400 hover:text-[#2596be] hover:bg-blue-50 transition-colors"
            >
              <UserCog className="w-4 h-4" />
            </button>
          )}
          {!isSelf && (
            <button
              onClick={() => onDelete(user)}
              title="Delete user"
              className="p-1.5 rounded-lg text-gray-400 hover:text-red-600 hover:bg-red-50 transition-colors"
            >
              <Trash2 className="w-4 h-4" />
            </button>
          )}
        </div>
      </td>
    </tr>
  );
}

// ─── Main ─────────────────────────────────────────────────────────────────────

export function UserManagement({ profile, accessToken }: UserManagementProps) {
  const [users, setUsers]               = useState<Profile[]>([]);
  const [departments, setDepartments]   = useState<Department[]>([]);
  const [loading, setLoading]           = useState(true);
  const [error, setError]               = useState<string | null>(null);
  const [search, setSearch]             = useState('');
  const [roleFilter, setRoleFilter]     = useState<string>('all');
  const [showCreateModal, setShowCreate] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<Profile | null>(null);
  const [reassignTarget, setReassign]   = useState<Profile | null>(null);

  const fetchAll = useCallback(async () => {
    setLoading(true); setError(null);
    try {
      const [usersData, deptsData] = await Promise.all([
        profilesApi.list(accessToken),
        departmentsApi.list(accessToken),
      ]);
      setUsers(usersData);
      setDepartments(deptsData);
    } catch (err: any) {
      setError(err.message ?? 'Failed to load users');
    } finally {
      setLoading(false);
    }
  }, [accessToken]);

  useEffect(() => { fetchAll(); }, [fetchAll]);

  const handleDelete = async () => {
    if (!deleteTarget) return;
    try {
      await usersApi.delete(deleteTarget.id, accessToken);
      toast.success(`${deleteTarget.full_name} has been deleted`);
      setDeleteTarget(null);
      fetchAll();
    } catch (err: any) {
      toast.error(err.message ?? 'Delete failed');
    }
  };

  const managers   = users.filter((u) => u.role === 'manager');
  const roleCounts = users.reduce<Record<string, number>>((acc, u) => {
    acc[u.role] = (acc[u.role] ?? 0) + 1;
    return acc;
  }, {});

  const filtered = users.filter((u) => {
    const q = search.toLowerCase();
    const matchSearch =
      !search ||
      u.full_name.toLowerCase().includes(q) ||
      u.email.toLowerCase().includes(q) ||
      u.departments?.name?.toLowerCase().includes(q);
    const matchRole = roleFilter === 'all' || u.role === roleFilter;
    return matchSearch && matchRole;
  });

  if (loading) return <PageSpinner />;

  return (
    <div className="p-6 space-y-5 max-w-6xl">
      <PageHeader
        title="User Management"
        subtitle="Create, manage, and organise portal users"
        action={
          <Button onClick={() => setShowCreate(true)}>
            <UserPlus className="w-4 h-4" /> Add user
          </Button>
        }
      />

      {error && <ErrorBanner message={error} onRetry={fetchAll} />}

      {/* Summary chips */}
      <div className="flex gap-3 flex-wrap">
        {[
          { key: 'all',     label: 'All users', count: users.length           },
          { key: 'trainee', label: 'Trainees',  count: roleCounts.trainee ?? 0 },
          { key: 'manager', label: 'Managers',  count: roleCounts.manager ?? 0 },
          { key: 'admin',   label: 'Admins',    count: roleCounts.admin   ?? 0 },
        ].map(({ key, label, count }) => (
          <button
            key={key}
            onClick={() => setRoleFilter(key)}
            className={`flex items-center gap-2 px-4 py-2 rounded-xl text-sm font-semibold
                        border transition-colors ${
              roleFilter === key
                ? 'bg-[#2596be] text-white border-[#2596be]'
                : 'bg-white text-gray-600 border-gray-200 hover:bg-gray-50'
            }`}
          >
            {label}
            <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
              roleFilter === key ? 'bg-white/20' : 'bg-gray-100'
            }`}>
              {count}
            </span>
          </button>
        ))}

        {/* Refresh */}
        <button
          onClick={fetchAll}
          className="ml-auto p-2 rounded-xl border border-gray-200 text-gray-400
                     hover:bg-gray-50 hover:text-gray-600 transition-colors"
          title="Refresh"
        >
          <RefreshCw className="w-4 h-4" />
        </button>
      </div>

      {/* Search */}
      <div className="relative max-w-sm">
        <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400 pointer-events-none" />
        <input
          type="search"
          placeholder="Search by name, email, or department…"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          className="w-full pl-9 pr-4 py-2.5 text-sm border border-gray-200 rounded-xl bg-white
                     focus:outline-none focus:ring-2 focus:ring-[#2596be]/30 focus:border-[#2596be]"
        />
      </div>

      {/* Table */}
      <Card className="overflow-hidden">
        {filtered.length === 0 ? (
          <EmptyState icon={Users} message={search ? 'No users match your search.' : 'No users found.'} />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-gray-100 bg-gray-50">
                  {['User', 'Role', 'Department', 'Manager', ''].map((h) => (
                    <th key={h} className="px-5 py-3 text-[11px] font-semibold text-gray-500 uppercase tracking-wide whitespace-nowrap">
                      {h}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-50">
                {filtered.map((u) => (
                  <UserRow
                    key={u.id}
                    user={u}
                    managers={managers}
                    token={accessToken}
                    onDelete={setDeleteTarget}
                    onReassign={setReassign}
                    isSelf={u.id === profile.id}
                  />
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>

      {/* Modals */}
      {showCreateModal && (
        <CreateUserModal
          managers={managers}
          departments={departments}
          token={accessToken}
          onSuccess={fetchAll}
          onClose={() => setShowCreate(false)}
        />
      )}

      {reassignTarget && (
        <ReassignManagerModal
          trainee={reassignTarget}
          managers={managers}
          token={accessToken}
          onSuccess={fetchAll}
          onClose={() => setReassign(null)}
        />
      )}

      {deleteTarget && (
        <ConfirmDialog
          title={`Delete ${deleteTarget.full_name}?`}
          message={`This will permanently remove their account, profile, and all associated data. This cannot be undone.`}
          confirmLabel="Delete permanently"
          dangerous
          onConfirm={handleDelete}
          onCancel={() => setDeleteTarget(null)}
        />
      )}
    </div>
  );
}