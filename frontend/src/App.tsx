import React, { useState, useEffect, useCallback, useRef } from 'react';
import { AuthProvider, useAuth } from './context/AuthContext';
import { AuthPage } from './components/auth/AuthPage';
import { Navbar } from './components/layout/Navbar';
import { AdminDashboard } from './components/admin/AdminDashboard';
import { HabitCard } from './components/habits/HabitCard';
import { HabitModal } from './components/habits/HabitModal';
import { BackupRestoreModal } from './components/habits/BackupRestoreModal';
import { WeeklyChart } from './components/dashboard/WeeklyChart';
import { HeatmapGrid } from './components/heatmap/HeatmapGrid';
import { DayCheckInModal } from './components/heatmap/DayCheckInModal';
import { api, ApiError, Habit, DashboardSummary, HeatmapResponse, HeatmapDay } from './api/client';
import { CheckCircle2, Flame, TrendingUp, Sparkles, Plus, Grid, RefreshCw, AlertCircle } from 'lucide-react';

function formatLocalDate(date: Date): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

interface DashboardContentProps {
  isDark: boolean;
  onToggleTheme: () => void;
  onSwitchView?: (view: 'admin' | 'habits') => void;
}

function readCachedJson<T>(key: string | null): T | null {
  if (!key) return null;
  try {
    const raw = localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : null;
  } catch {
    return null;
  }
}

function writeCachedJson(key: string | null, value: unknown): void {
  if (!key) return;
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Ignore storage quota errors
  }
}

const DashboardContent: React.FC<DashboardContentProps> = ({
  isDark,
  onToggleTheme,
  onSwitchView,
}) => {
  const { user } = useAuth();
  const cachePrefix = user?.id ? `habit_cache_${user.id}` : null;

  const [summary, setSummary] = useState<DashboardSummary | null>(() =>
    readCachedJson<DashboardSummary>(cachePrefix ? `${cachePrefix}_summary` : null)
  );
  const [habits, setHabits] = useState<Habit[]>(() =>
    readCachedJson<Habit[]>(cachePrefix ? `${cachePrefix}_habits` : null) || []
  );
  const [activeTab, setActiveTab] = useState<'today' | 'all' | 'archived'>('today');
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [isBackupModalOpen, setIsBackupModalOpen] = useState(false);
  const [editingHabit, setEditingHabit] = useState<Habit | null>(null);
  const [isLoadingData, setIsLoadingData] = useState(() => !summary);
  const [loadError, setLoadError] = useState<string | null>(null);

  // Heatmap state
  const [heatmapData, setHeatmapData] = useState<HeatmapResponse | null>(() =>
    readCachedJson<HeatmapResponse>(cachePrefix ? `${cachePrefix}_heatmap` : null)
  );
  const [selectedHabitForHeatmap, setSelectedHabitForHeatmap] = useState<number | 'all'>('all');
  const [heatmapYear, setHeatmapYear] = useState<number>(new Date().getFullYear());
  const [clickedDay, setClickedDay] = useState<HeatmapDay | null>(null);

  const dataRequestIdRef = useRef(0);
  const heatmapRequestIdRef = useRef(0);
  const retryTimeoutRef = useRef<number | null>(null);
  const retryAttemptRef = useRef(0);

  const clearRetryTimeout = useCallback(() => {
    if (retryTimeoutRef.current !== null) {
      window.clearTimeout(retryTimeoutRef.current);
      retryTimeoutRef.current = null;
    }
  }, []);

  const loadData = useCallback(async () => {
    const requestId = ++dataRequestIdRef.current;
    clearRetryTimeout();
    setIsLoadingData(true);

    try {
      const [sum, habitList] = await Promise.all([
        api.dashboard.summary(),
        api.habits.list(activeTab === 'archived' ? true : undefined),
      ]);
      if (requestId !== dataRequestIdRef.current) return;
      setSummary(sum);
      setHabits(habitList);
      if (activeTab !== 'archived' && cachePrefix) {
        writeCachedJson(`${cachePrefix}_summary`, sum);
        writeCachedJson(`${cachePrefix}_habits`, habitList);
      }
      setLoadError(null);
      retryAttemptRef.current = 0;
      setIsLoadingData(false);
    } catch (err: unknown) {
      if (requestId !== dataRequestIdRef.current) return;
      console.error('Failed to load dashboard data', err);
      const message =
        err instanceof Error ? err.message : 'Unable to load your saved data right now.';
      setLoadError(message);
      setIsLoadingData(false);

      // Automatically retry transient cold-start / timeout errors in the background
      const isRetryable = err instanceof ApiError ? err.isRetryable : true;
      if (isRetryable && retryAttemptRef.current < 4) {
        const delaysMs = [3000, 5000, 8000, 12000];
        const delay = delaysMs[retryAttemptRef.current] ?? 10000;
        retryAttemptRef.current += 1;
        retryTimeoutRef.current = window.setTimeout(() => {
          loadData();
        }, delay);
      }
    }
  }, [activeTab, cachePrefix, clearRetryTimeout]);

  const loadHeatmap = useCallback(async () => {
    const requestId = ++heatmapRequestIdRef.current;
    try {
      const currentYear = new Date().getFullYear();
      let from: string | undefined;
      let to: string | undefined;

      if (heatmapYear !== currentYear) {
        from = `${heatmapYear}-01-01`;
        to = `${heatmapYear}-12-31`;
      }

      let response: HeatmapResponse;
      if (selectedHabitForHeatmap === 'all') {
        response = await api.dashboard.getHeatmap(from, to);
      } else {
        response = await api.habits.getHeatmap(selectedHabitForHeatmap, from, to);
      }
      if (requestId !== heatmapRequestIdRef.current) return;
      setHeatmapData(response);
      if (selectedHabitForHeatmap === 'all' && heatmapYear === currentYear && cachePrefix) {
        writeCachedJson(`${cachePrefix}_heatmap`, response);
      }
    } catch (err) {
      if (requestId !== heatmapRequestIdRef.current) return;
      console.error('Failed to load heatmap data', err);
    }
  }, [selectedHabitForHeatmap, heatmapYear, cachePrefix]);

  useEffect(() => {
    loadData();
    return () => clearRetryTimeout();
  }, [loadData, clearRetryTimeout]);

  useEffect(() => {
    loadHeatmap();
  }, [loadHeatmap]);

  useEffect(() => {
    const handleVisibilityRefresh = () => {
      if (document.visibilityState === 'visible') {
        loadData();
        loadHeatmap();
      }
    };
    document.addEventListener('visibilitychange', handleVisibilityRefresh);
    return () => document.removeEventListener('visibilitychange', handleVisibilityRefresh);
  }, [loadData, loadHeatmap]);

  const handleToggleCheckIn = async (habitId: number, completed: boolean, note?: string) => {
    const today = formatLocalDate(new Date());
    const previousSummary = summary;
    const previousHeatmap = heatmapData;

    // Optimistically update summary & heatmap immediately for 0ms feedback
    if (summary) {
      const updatedTodayHabits = summary.todayHabits.map((item) => {
        if (item.habit.id !== habitId) return item;
        const streakDelta =
          completed && !item.completedToday ? 1 : !completed && item.completedToday ? -1 : 0;
        return {
          ...item,
          completedToday: completed,
          noteToday: note !== undefined ? note : item.noteToday,
          currentStreak: Math.max(0, item.currentStreak + streakDelta),
        };
      });
      const completedCount = updatedTodayHabits.filter((item) => item.completedToday).length;
      const scheduledCount = summary.todayScheduledCount;
      const rate =
        scheduledCount > 0 ? Math.round((completedCount / scheduledCount) * 1000) / 10 : 0;
      const optimisticSummary: DashboardSummary = {
        ...summary,
        todayHabits: updatedTodayHabits,
        todayCompletedCount: completedCount,
        overallCompletionRate: rate,
      };
      setSummary(optimisticSummary);
      if (cachePrefix) {
        writeCachedJson(`${cachePrefix}_summary`, optimisticSummary);
      }

      if (heatmapData && (selectedHabitForHeatmap === 'all' || selectedHabitForHeatmap === habitId)) {
        const delta = completed ? 1 : -1;
        const updatedDays = heatmapData.days.map((d) => {
          if (d.date !== today) return d;
          const nextCompleted = Math.max(0, Math.min(d.scheduledCount, d.completedCount + delta));
          const pct = d.scheduledCount > 0 ? (nextCompleted / d.scheduledCount) * 100 : 0;
          const nextLevel =
            pct <= 0 ? 0 : pct <= 25 ? 1 : pct <= 50 ? 2 : pct <= 75 ? 3 : 4;
          return { ...d, completedCount: nextCompleted, level: nextLevel };
        });
        const optimisticHeatmap: HeatmapResponse = { ...heatmapData, days: updatedDays };
        setHeatmapData(optimisticHeatmap);
        if (selectedHabitForHeatmap === 'all' && cachePrefix) {
          writeCachedJson(`${cachePrefix}_heatmap`, optimisticHeatmap);
        }
      }
    }

    try {
      await api.habits.checkIn(habitId, today, completed, note);
      // Sync full summary & heatmap in background without blocking the check button
      void Promise.all([loadData(), loadHeatmap()]);
    } catch (err: any) {
      setSummary(previousSummary);
      setHeatmapData(previousHeatmap);
      if (cachePrefix && previousSummary) {
        writeCachedJson(`${cachePrefix}_summary`, previousSummary);
      }
      alert(err.message || 'Check-in failed');
    }
  };

  const handleRetroactiveCheckIn = async (habitId: number, date: string, completed: boolean) => {
    try {
      await api.habits.checkIn(habitId, date, completed);
      await Promise.all([loadData(), loadHeatmap()]);
      setClickedDay(null);
    } catch (err: any) {
      alert(err.message || 'Retroactive check-in failed');
    }
  };

  const handleSaveHabit = async (habitData: any) => {
    if (editingHabit) {
      await api.habits.update(editingHabit.id, habitData);
    } else {
      await api.habits.create(habitData);
    }
    setEditingHabit(null);
    await Promise.all([loadData(), loadHeatmap()]);
  };

  const handleArchive = async (habitId: number, archive: boolean) => {
    await api.habits.archive(habitId, archive);
    await Promise.all([loadData(), loadHeatmap()]);
  };

  const handleDelete = async (habitId: number) => {
    if (window.confirm('Are you sure you want to delete this habit and all its logs?')) {
      await api.habits.delete(habitId);
      await Promise.all([loadData(), loadHeatmap()]);
    }
  };

  const openCreateModal = () => {
    setEditingHabit(null);
    setIsModalOpen(true);
  };

  const openEditModal = (habit: Habit) => {
    setEditingHabit(habit);
    setIsModalOpen(true);
  };

  const displayedHabits =
    activeTab === 'today'
      ? summary?.todayHabits || []
      : habits.map((h) => {
          const todayMatch = summary?.todayHabits.find((th) => th.habit.id === h.id);
          return {
            habit: h,
            completedToday: todayMatch ? todayMatch.completedToday : false,
            noteToday: todayMatch?.noteToday,
            currentStreak: todayMatch ? todayMatch.currentStreak : 0,
          };
        });

  const maxStreak =
    summary?.todayHabits.reduce(
      (max, item) => Math.max(max, item.currentStreak),
      0
    ) || 0;

  const activeHabitForColor =
    selectedHabitForHeatmap !== 'all'
      ? habits.find((h) => h.id === selectedHabitForHeatmap)
      : null;

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 dark:bg-slate-900 dark:text-slate-100 flex flex-col font-sans transition-colors duration-150">
      <Navbar
        onNewHabit={openCreateModal}
        onOpenBackup={() => setIsBackupModalOpen(true)}
        isDark={isDark}
        onToggleTheme={onToggleTheme}
        activeView="habits"
        onSwitchView={onSwitchView}
      />

      <main className="flex-1 max-w-5xl mx-auto w-full p-4 sm:p-6 space-y-6">
        {loadError && (
          <div className="p-4 bg-amber-50 dark:bg-amber-500/10 border border-amber-200 dark:border-amber-500/30 rounded-2xl flex items-center justify-between gap-4">
            <div className="flex items-center gap-2.5 text-sm text-amber-800 dark:text-amber-300">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>
                {isLoadingData
                  ? 'Connecting to server to load your saved habits...'
                  : `${loadError} Retrying automatically...`}
              </span>
            </div>
            <button
              onClick={() => {
                retryAttemptRef.current = 0;
                loadData();
                loadHeatmap();
              }}
              disabled={isLoadingData}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-amber-500 hover:bg-amber-600 disabled:opacity-50 text-white text-xs font-semibold rounded-xl transition shrink-0"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${isLoadingData ? 'animate-spin' : ''}`} />
              <span>Retry</span>
            </button>
          </div>
        )}

        {/* KPI Summary Cards */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div className="p-5 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-2xl shadow-sm">
            <div className="flex items-center justify-between text-slate-500 dark:text-slate-400">
              <span className="text-xs font-semibold uppercase tracking-wider">Today's Progress</span>
              <CheckCircle2 className="w-4 h-4 text-emerald-500" />
            </div>
            <p className="text-2xl font-bold mt-2">
              {summary ? `${summary.todayCompletedCount} / ${summary.todayScheduledCount}` : '0 / 0'}
            </p>
            <p className="text-xs text-slate-400 mt-1">habits completed today</p>
          </div>

          <div className="p-5 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-2xl shadow-sm">
            <div className="flex items-center justify-between text-slate-500 dark:text-slate-400">
              <span className="text-xs font-semibold uppercase tracking-wider">Top Active Streak</span>
              <Flame className="w-4 h-4 text-orange-500 fill-orange-500" />
            </div>
            <p className="text-2xl font-bold mt-2">
              {maxStreak} <span className="text-sm font-normal text-slate-400">days</span>
            </p>
            <p className="text-xs text-slate-400 mt-1">current best habit run</p>
          </div>

          <div className="p-5 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-2xl shadow-sm">
            <div className="flex items-center justify-between text-slate-500 dark:text-slate-400">
              <span className="text-xs font-semibold uppercase tracking-wider">Today's Rate</span>
              <TrendingUp className="w-4 h-4 text-blue-500" />
            </div>
            <p className="text-2xl font-bold mt-2">
              {summary ? `${summary.overallCompletionRate}%` : '0%'}
            </p>
            <p className="text-xs text-slate-400 mt-1">daily completion percentage</p>
          </div>
        </div>

        {/* GitHub-Style Contribution Heatmap */}
        {heatmapData && (
          <div>
            <div className="flex items-center justify-between mb-2">
              <div className="flex items-center gap-1.5 text-xs text-slate-500 dark:text-slate-400 font-semibold uppercase tracking-wider">
                <Grid className="w-3.5 h-3.5 text-emerald-500" />
                <span>Habit Heatmap Matrix</span>
              </div>

              {/* View Selector (Overall or specific habit) */}
              <select
                value={selectedHabitForHeatmap}
                onChange={(e) => {
                  const val = e.target.value;
                  setSelectedHabitForHeatmap(val === 'all' ? 'all' : Number(val));
                }}
                className="px-2.5 py-1 text-xs bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-slate-700 dark:text-slate-300 focus:outline-none focus:ring-1 focus:ring-emerald-500"
              >
                <option value="all">Overall Consistency (All Habits)</option>
                {habits.map((h) => (
                  <option key={h.id} value={h.id}>
                    {h.name}
                  </option>
                ))}
              </select>
            </div>

            <HeatmapGrid
              days={heatmapData.days}
              colorBase={activeHabitForColor?.color || '#10B981'}
              title={
                activeHabitForColor
                  ? `${activeHabitForColor.name} Consistency`
                  : 'Overall Habit Consistency'
              }
              year={heatmapYear}
              onYearChange={(y) => setHeatmapYear(y)}
              onDayClick={(day) => setClickedDay(day)}
            />
          </div>
        )}

        {/* 7-Day Activity Chart */}
        {summary && summary.weeklyOverview && summary.weeklyOverview.length > 0 && (
          <WeeklyChart data={summary.weeklyOverview} />
        )}

        {/* Habits Header & Tabs */}
        <div className="flex items-center justify-between border-b border-slate-200 dark:border-slate-800 pb-3">
          <div className="flex items-center gap-2">
            <button
              onClick={() => setActiveTab('today')}
              className={`px-3.5 py-1.5 text-xs font-bold rounded-xl transition ${
                activeTab === 'today'
                  ? 'bg-emerald-500 text-white shadow-sm'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              Today's Habits
            </button>
            <button
              onClick={() => setActiveTab('all')}
              className={`px-3.5 py-1.5 text-xs font-bold rounded-xl transition ${
                activeTab === 'all'
                  ? 'bg-emerald-500 text-white shadow-sm'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              All Habits
            </button>
            <button
              onClick={() => setActiveTab('archived')}
              className={`px-3.5 py-1.5 text-xs font-bold rounded-xl transition ${
                activeTab === 'archived'
                  ? 'bg-emerald-500 text-white shadow-sm'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              Archived
            </button>
          </div>

          <span className="text-xs text-slate-400 font-medium">
            {displayedHabits.length} {displayedHabits.length === 1 ? 'habit' : 'habits'}
          </span>
        </div>

        {/* Habits List */}
        {isLoadingData && !summary ? (
          <div className="p-12 text-center bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-3xl">
            <div className="inline-flex p-3 bg-emerald-50 dark:bg-emerald-500/10 text-emerald-500 rounded-2xl mb-3">
              <RefreshCw className="w-6 h-6 animate-spin" />
            </div>
            <h3 className="text-base font-semibold text-slate-900 dark:text-white">
              Loading your saved habits...
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400 max-w-sm mx-auto mt-1">
              Syncing your routines, streaks, and activity history.
            </p>
          </div>
        ) : displayedHabits.length > 0 ? (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {displayedHabits.map((item) => (
              <HabitCard
                key={item.habit.id}
                habit={item.habit}
                completedToday={item.completedToday}
                currentStreak={item.currentStreak}
                noteToday={item.noteToday}
                onToggleCheckIn={handleToggleCheckIn}
                onEdit={openEditModal}
                onArchive={handleArchive}
                onDelete={handleDelete}
              />
            ))}
          </div>
        ) : (
          <div className="p-12 text-center bg-white dark:bg-slate-800 border border-dashed border-slate-300 dark:border-slate-700 rounded-3xl">
            <div className="inline-flex p-3 bg-emerald-50 dark:bg-emerald-500/10 text-emerald-500 rounded-2xl mb-3">
              <Sparkles className="w-6 h-6" />
            </div>
            <h3 className="text-base font-semibold text-slate-900 dark:text-white">
              {activeTab === 'archived' ? 'No archived habits' : 'No habits scheduled for today'}
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400 max-w-sm mx-auto mt-1 mb-4">
              {activeTab === 'archived'
                ? 'Habits you archive will appear here.'
                : 'Create your first habit to begin building daily routines and tracking streaks.'}
            </p>
            {activeTab !== 'archived' && (
              <button
                onClick={openCreateModal}
                className="inline-flex items-center gap-1.5 px-4 py-2 bg-emerald-500 hover:bg-emerald-600 text-white text-xs font-semibold rounded-xl shadow-md shadow-emerald-500/20 transition"
              >
                <Plus className="w-3.5 h-3.5" />
                Create Habit
              </button>
            )}
          </div>
        )}
      </main>

      <HabitModal
        isOpen={isModalOpen}
        onClose={() => setIsModalOpen(false)}
        onSave={handleSaveHabit}
        initialHabit={editingHabit}
      />

      <DayCheckInModal
        day={clickedDay}
        habits={habits}
        onClose={() => setClickedDay(null)}
        onCheckIn={handleRetroactiveCheckIn}
      />

      <BackupRestoreModal
        isOpen={isBackupModalOpen}
        onClose={() => setIsBackupModalOpen(false)}
        onDataRestored={async () => {
          await Promise.all([loadData(), loadHeatmap()]);
        }}
      />
    </div>
  );
};

export function App() {
  const { isAuthenticated, isAdmin } = useAuth();
  const [activeView, setActiveView] = useState<'admin' | 'habits'>(() =>
    isAdmin ? 'admin' : 'habits'
  );
  const [isDark, setIsDark] = useState<boolean>(() => {
    return (
      localStorage.getItem('theme') === 'dark' ||
      (!('theme' in localStorage) && window.matchMedia('(prefers-color-scheme: dark)').matches)
    );
  });

  useEffect(() => {
    if (isDark) {
      document.documentElement.classList.add('dark');
      localStorage.setItem('theme', 'dark');
    } else {
      document.documentElement.classList.remove('dark');
      localStorage.setItem('theme', 'light');
    }
  }, [isDark]);

  useEffect(() => {
    setActiveView(isAdmin ? 'admin' : 'habits');
  }, [isAdmin]);

  if (!isAuthenticated) {
    return <AuthPage />;
  }

  if (isAdmin && activeView === 'admin') {
    return (
      <AdminDashboard
        isDark={isDark}
        onToggleTheme={() => setIsDark((prev) => !prev)}
        onSwitchView={setActiveView}
      />
    );
  }

  return (
    <DashboardContent
      isDark={isDark}
      onToggleTheme={() => setIsDark((prev) => !prev)}
      onSwitchView={isAdmin ? setActiveView : undefined}
    />
  );
}

export default function Root() {
  return (
    <AuthProvider>
      <App />
    </AuthProvider>
  );
}
