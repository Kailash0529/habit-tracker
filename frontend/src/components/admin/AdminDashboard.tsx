import React, { useState, useEffect, useCallback } from 'react';
import {
  api,
  AdminOverview,
  AdminUserStatus,
  AdminUserHabit,
  ActivityStatus,
  UserRole,
} from '../../api/client';
import { useAuth } from '../../context/AuthContext';
import { Navbar } from '../layout/Navbar';
import {
  Users,
  UserCheck,
  Activity,
  CheckCircle2,
  Search,
  RefreshCw,
  Shield,
  Eye,
  Power,
  X,
  Flame,
  AlertCircle,
} from 'lucide-react';

interface AdminDashboardProps {
  isDark: boolean;
  onToggleTheme: () => void;
  onSwitchView: (view: 'admin' | 'habits') => void;
}

const STATUS_BADGE: Record<ActivityStatus, { label: string; className: string }> = {
  ACTIVE_TODAY: {
    label: 'Active Today',
    className: 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 border-emerald-500/20',
  },
  RECENTLY_ACTIVE: {
    label: 'Active This Week',
    className: 'bg-sky-500/15 text-sky-600 dark:text-sky-400 border-sky-500/20',
  },
  IDLE: {
    label: 'Idle',
    className: 'bg-amber-500/15 text-amber-600 dark:text-amber-400 border-amber-500/20',
  },
  DEACTIVATED: {
    label: 'Deactivated',
    className: 'bg-rose-500/15 text-rose-600 dark:text-rose-400 border-rose-500/20',
  },
};

function formatTimestamp(iso?: string | null): string {
  if (!iso) return 'Never';
  const parsed = new Date(iso);
  if (Number.isNaN(parsed.getTime())) return iso;
  return parsed.toLocaleString(undefined, {
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export const AdminDashboard: React.FC<AdminDashboardProps> = ({
  isDark,
  onToggleTheme,
  onSwitchView,
}) => {
  const { user: currentUser } = useAuth();
  const [overview, setOverview] = useState<AdminOverview | null>(null);
  const [users, setUsers] = useState<AdminUserStatus[]>([]);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<'ALL' | ActivityStatus>('ALL');
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [actionUserId, setActionUserId] = useState<number | null>(null);

  // Selected user inspection modal
  const [inspectingUser, setInspectingUser] = useState<AdminUserStatus | null>(null);
  const [userHabits, setUserHabits] = useState<AdminUserHabit[]>([]);
  const [isLoadingHabits, setIsLoadingHabits] = useState(false);

  const loadAdminData = useCallback(async () => {
    setIsLoading(true);
    try {
      const [overviewRes, usersRes] = await Promise.all([
        api.admin.overview(),
        api.admin.users(),
      ]);
      setOverview(overviewRes);
      setUsers(usersRes);
      setError(null);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Failed to load admin user status');
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    loadAdminData();
  }, [loadAdminData]);

  const handleToggleActive = async (target: AdminUserStatus) => {
    setActionUserId(target.id);
    try {
      await api.admin.updateStatus(target.id, !target.active);
      await loadAdminData();
    } catch (err: unknown) {
      alert(err instanceof Error ? err.message : 'Failed to update user status');
    } finally {
      setActionUserId(null);
    }
  };

  const handleToggleRole = async (target: AdminUserStatus) => {
    const nextRole: UserRole = target.role === 'ADMIN' ? 'USER' : 'ADMIN';
    setActionUserId(target.id);
    try {
      await api.admin.updateRole(target.id, nextRole);
      await loadAdminData();
    } catch (err: unknown) {
      alert(err instanceof Error ? err.message : 'Failed to update user role');
    } finally {
      setActionUserId(null);
    }
  };

  const handleInspectUser = async (target: AdminUserStatus) => {
    setInspectingUser(target);
    setUserHabits([]);
    setIsLoadingHabits(true);
    try {
      const data = await api.admin.userHabits(target.id);
      setUserHabits(data);
    } catch (err: unknown) {
      alert(err instanceof Error ? err.message : 'Failed to load user habits');
    } finally {
      setIsLoadingHabits(false);
    }
  };

  const filteredUsers = users.filter((u) => {
    const q = search.trim().toLowerCase();
    const matchesSearch =
      !q || u.name.toLowerCase().includes(q) || u.email.toLowerCase().includes(q);
    const matchesStatus = statusFilter === 'ALL' || u.activityStatus === statusFilter;
    return matchesSearch && matchesStatus;
  });

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 dark:bg-slate-900 dark:text-slate-100 flex flex-col font-sans transition-colors duration-150">
      <Navbar
        isDark={isDark}
        onToggleTheme={onToggleTheme}
        activeView="admin"
        onSwitchView={onSwitchView}
      />

      <main className="flex-1 max-w-6xl mx-auto w-full p-4 sm:p-6 space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h1 className="text-xl font-bold text-slate-900 dark:text-white">
              Admin User Status Console
            </h1>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              Monitor user logins, daily habit activity, and account access across the platform.
            </p>
          </div>
          <button
            onClick={loadAdminData}
            disabled={isLoading}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 hover:border-indigo-500 text-xs font-semibold rounded-xl shadow-sm transition self-start sm:self-auto"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${isLoading ? 'animate-spin' : ''}`} />
            <span>Refresh</span>
          </button>
        </div>

        {error && (
          <div className="p-4 bg-rose-50 dark:bg-rose-500/10 border border-rose-200 dark:border-rose-500/30 rounded-2xl flex items-center gap-2.5 text-sm text-rose-600 dark:text-rose-400">
            <AlertCircle className="w-4 h-4 shrink-0" />
            <span>{error}</span>
          </div>
        )}

        {/* Overview KPI Cards */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="p-5 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-2xl shadow-sm">
            <div className="flex items-center justify-between text-slate-500 dark:text-slate-400">
              <span className="text-xs font-semibold uppercase tracking-wider">Total Users</span>
              <Users className="w-4 h-4 text-indigo-500" />
            </div>
            <p className="text-2xl font-bold mt-2">{overview?.totalUsers ?? 0}</p>
            <p className="text-xs text-slate-400 mt-1">
              {overview?.activeUsers ?? 0} active · {overview?.inactiveUsers ?? 0} deactivated
            </p>
          </div>

          <div className="p-5 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-2xl shadow-sm">
            <div className="flex items-center justify-between text-slate-500 dark:text-slate-400">
              <span className="text-xs font-semibold uppercase tracking-wider">Active Today</span>
              <UserCheck className="w-4 h-4 text-emerald-500" />
            </div>
            <p className="text-2xl font-bold mt-2">{overview?.activeTodayUsers ?? 0}</p>
            <p className="text-xs text-slate-400 mt-1">logged in or checked in today</p>
          </div>

          <div className="p-5 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-2xl shadow-sm">
            <div className="flex items-center justify-between text-slate-500 dark:text-slate-400">
              <span className="text-xs font-semibold uppercase tracking-wider">Total Habits</span>
              <Activity className="w-4 h-4 text-sky-500" />
            </div>
            <p className="text-2xl font-bold mt-2">{overview?.totalHabits ?? 0}</p>
            <p className="text-xs text-slate-400 mt-1">{overview?.activeHabits ?? 0} active habits</p>
          </div>

          <div className="p-5 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-2xl shadow-sm">
            <div className="flex items-center justify-between text-slate-500 dark:text-slate-400">
              <span className="text-xs font-semibold uppercase tracking-wider">Check-ins Today</span>
              <CheckCircle2 className="w-4 h-4 text-emerald-500" />
            </div>
            <p className="text-2xl font-bold mt-2">{overview?.totalCheckInsToday ?? 0}</p>
            <p className="text-xs text-slate-400 mt-1">
              {overview?.totalCompletedCheckIns ?? 0} all-time completions
            </p>
          </div>
        </div>

        {/* Filters */}
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-2xl p-4 shadow-sm">
          <div className="relative flex-1 max-w-sm">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search by user name or email..."
              className="w-full pl-9 pr-3 py-2 text-xs bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-500"
            />
          </div>

          <div className="flex items-center gap-1.5 flex-wrap">
            {(['ALL', 'ACTIVE_TODAY', 'RECENTLY_ACTIVE', 'IDLE', 'DEACTIVATED'] as const).map(
              (status) => (
                <button
                  key={status}
                  onClick={() => setStatusFilter(status)}
                  className={`px-3 py-1.5 text-xs font-semibold rounded-xl transition ${
                    statusFilter === status
                      ? 'bg-indigo-500 text-white shadow-sm'
                      : 'text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-700/60'
                  }`}
                >
                  {status === 'ALL' ? 'All Users' : STATUS_BADGE[status].label}
                </button>
              )
            )}
          </div>
        </div>

        {/* Users Table */}
        <div className="bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-2xl shadow-sm overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 dark:border-slate-700 text-[11px] uppercase tracking-wider text-slate-500 dark:text-slate-400 bg-slate-50/60 dark:bg-slate-900/40">
                  <th className="py-3.5 px-4 font-semibold">User</th>
                  <th className="py-3.5 px-4 font-semibold">Status</th>
                  <th className="py-3.5 px-4 font-semibold">Habits</th>
                  <th className="py-3.5 px-4 font-semibold">Today</th>
                  <th className="py-3.5 px-4 font-semibold">Last Login / Activity</th>
                  <th className="py-3.5 px-4 font-semibold text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-700/60 text-sm">
                {isLoading && users.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="py-12 text-center text-slate-400 text-xs">
                      Loading users...
                    </td>
                  </tr>
                ) : filteredUsers.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="py-12 text-center text-slate-400 text-xs">
                      No matching users found.
                    </td>
                  </tr>
                ) : (
                  filteredUsers.map((u) => {
                    const badge = STATUS_BADGE[u.activityStatus];
                    const isSelf = currentUser?.id === u.id;
                    return (
                      <tr
                        key={u.id}
                        className="hover:bg-slate-50/80 dark:hover:bg-slate-700/20 transition"
                      >
                        <td className="py-3.5 px-4">
                          <div className="flex items-center gap-2">
                            <span className="font-semibold text-slate-900 dark:text-white">
                              {u.name}
                            </span>
                            {u.role === 'ADMIN' && (
                              <span className="px-1.5 py-0.5 text-[10px] font-bold uppercase rounded bg-indigo-500/15 text-indigo-500">
                                Admin
                              </span>
                            )}
                          </div>
                          <p className="text-xs text-slate-500 dark:text-slate-400">{u.email}</p>
                        </td>

                        <td className="py-3.5 px-4">
                          <span
                            className={`inline-flex items-center px-2.5 py-1 text-[11px] font-semibold rounded-full border ${badge.className}`}
                          >
                            {badge.label}
                          </span>
                        </td>

                        <td className="py-3.5 px-4 text-xs">
                          <span className="font-semibold text-slate-800 dark:text-slate-200">
                            {u.activeHabits} active
                          </span>
                          <span className="text-slate-400"> / {u.totalHabits} total</span>
                          <p className="text-[11px] text-slate-400 mt-0.5">
                            {u.totalCompletedLogs} check-ins
                          </p>
                        </td>

                        <td className="py-3.5 px-4 text-xs">
                          <div className="flex items-center gap-2">
                            <span className="font-semibold">
                              {u.todayCompletedCount} / {u.todayScheduledCount}
                            </span>
                            <span className="text-slate-400">({u.todayCompletionRate}%)</span>
                          </div>
                          <div className="w-24 h-1.5 bg-slate-100 dark:bg-slate-700 rounded-full mt-1.5 overflow-hidden">
                            <div
                              className="h-full bg-emerald-500 rounded-full"
                              style={{ width: `${Math.min(u.todayCompletionRate, 100)}%` }}
                            />
                          </div>
                        </td>

                        <td className="py-3.5 px-4 text-xs text-slate-500 dark:text-slate-400">
                          <div>Login: {formatTimestamp(u.lastLoginAt)}</div>
                          <div className="text-[11px] text-slate-400 mt-0.5">
                            Check-in: {u.lastActivityDate || 'None yet'}
                          </div>
                        </td>

                        <td className="py-3.5 px-4">
                          <div className="flex items-center justify-end gap-1.5">
                            <button
                              onClick={() => handleInspectUser(u)}
                              className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium rounded-lg bg-slate-100 dark:bg-slate-700/60 hover:bg-indigo-500 hover:text-white transition"
                              title="Inspect User Habits"
                            >
                              <Eye className="w-3.5 h-3.5" />
                              <span>Habits</span>
                            </button>

                            <button
                              onClick={() => handleToggleRole(u)}
                              disabled={isSelf || actionUserId === u.id}
                              className="p-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-slate-500 hover:text-indigo-500 disabled:opacity-40 transition"
                              title={
                                isSelf
                                  ? 'Cannot change your own role'
                                  : u.role === 'ADMIN'
                                  ? 'Demote to User'
                                  : 'Promote to Admin'
                              }
                            >
                              <Shield className="w-3.5 h-3.5" />
                            </button>

                            <button
                              onClick={() => handleToggleActive(u)}
                              disabled={isSelf || actionUserId === u.id}
                              className={`p-1.5 rounded-lg border border-slate-200 dark:border-slate-700 disabled:opacity-40 transition ${
                                u.active
                                  ? 'text-emerald-500 hover:text-rose-500'
                                  : 'text-rose-500 hover:text-emerald-500'
                              }`}
                              title={
                                isSelf
                                  ? 'Cannot deactivate yourself'
                                  : u.active
                                  ? 'Deactivate user'
                                  : 'Activate user'
                              }
                            >
                              <Power className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </div>
      </main>

      {/* Inspect User Habits Modal */}
      {inspectingUser && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm">
          <div className="w-full max-w-xl bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-2xl shadow-2xl overflow-hidden">
            <div className="flex items-center justify-between px-6 py-4 border-b border-slate-200 dark:border-slate-700">
              <div>
                <h2 className="text-base font-bold text-slate-900 dark:text-white">
                  {inspectingUser.name} — Habit Status
                </h2>
                <p className="text-xs text-slate-400">
                  {inspectingUser.email} · {STATUS_BADGE[inspectingUser.activityStatus].label}
                </p>
              </div>
              <button
                onClick={() => setInspectingUser(null)}
                className="p-1.5 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-700 transition"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-6 max-h-96 overflow-y-auto space-y-3">
              {isLoadingHabits ? (
                <p className="text-center text-xs text-slate-400 py-8">Loading user habits...</p>
              ) : userHabits.length === 0 ? (
                <p className="text-center text-xs text-slate-400 py-8">
                  This user has not created any habits yet.
                </p>
              ) : (
                userHabits.map((item) => (
                  <div
                    key={item.habit.id}
                    className="p-4 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900/50 flex items-center justify-between gap-4"
                  >
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <span
                          className="w-2.5 h-2.5 rounded-full shrink-0"
                          style={{ backgroundColor: item.habit.color || '#10B981' }}
                        />
                        <span className="font-semibold text-sm text-slate-900 dark:text-white truncate">
                          {item.habit.name}
                        </span>
                        {item.habit.archived && (
                          <span className="px-1.5 py-0.5 text-[10px] rounded bg-amber-500/15 text-amber-500 font-semibold">
                            Archived
                          </span>
                        )}
                      </div>
                      <p className="text-xs text-slate-400 mt-1">
                        {item.habit.frequencyType} · {item.totalCompletedDays} completed days ·{' '}
                        {item.completionRate}% rate
                      </p>
                    </div>

                    <div className="flex items-center gap-3 shrink-0 text-xs">
                      <span className="inline-flex items-center gap-1 font-semibold text-orange-500">
                        <Flame className="w-3.5 h-3.5 fill-current" />
                        {item.currentStreak}d (best {item.longestStreak}d)
                      </span>
                      <span
                        className={`px-2 py-0.5 rounded-md font-semibold ${
                          item.completedToday
                            ? 'bg-emerald-500/15 text-emerald-500'
                            : 'bg-slate-200 dark:bg-slate-700 text-slate-500 dark:text-slate-300'
                        }`}
                      >
                        {item.completedToday ? 'Done Today' : 'Pending'}
                      </span>
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
