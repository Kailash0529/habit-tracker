import React from 'react';
import { useAuth } from '../../context/AuthContext';
import { Activity, Plus, LogOut, Moon, Sun, ShieldCheck, LayoutDashboard, HardDriveDownload } from 'lucide-react';

interface NavbarProps {
  onNewHabit?: () => void;
  onOpenBackup?: () => void;
  isDark: boolean;
  onToggleTheme: () => void;
  activeView?: 'admin' | 'habits';
  onSwitchView?: (view: 'admin' | 'habits') => void;
}

export const Navbar: React.FC<NavbarProps> = ({
  onNewHabit,
  onOpenBackup,
  isDark,
  onToggleTheme,
  activeView = 'habits',
  onSwitchView,
}) => {
  const { user, isAdmin, logout } = useAuth();

  return (
    <header className="sticky top-0 z-40 bg-white/80 dark:bg-slate-900/80 backdrop-blur-md border-b border-slate-200 dark:border-slate-800 transition-colors">
      <div className="max-w-5xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-4">
        {/* Brand */}
        <div className="flex items-center gap-2.5">
          <div className="p-2 bg-emerald-500 rounded-xl text-white shadow-md shadow-emerald-500/20">
            <Activity className="w-5 h-5" />
          </div>
          <div className="flex items-center gap-2">
            <span className="font-bold text-slate-900 dark:text-white tracking-tight text-lg">
              Habit Tracker
            </span>
            {isAdmin && (
              <span className="px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider rounded-md bg-indigo-500/15 text-indigo-600 dark:text-indigo-400 border border-indigo-500/20">
                Admin
              </span>
            )}
          </div>
        </div>

        {/* Actions */}
        <div className="flex items-center gap-2 sm:gap-3">
          {isAdmin && onSwitchView && (
            <div className="flex items-center bg-slate-100 dark:bg-slate-800 p-1 rounded-xl border border-slate-200 dark:border-slate-700">
              <button
                onClick={() => onSwitchView('admin')}
                className={`flex items-center gap-1.5 px-2.5 py-1 text-xs font-semibold rounded-lg transition ${
                  activeView === 'admin'
                    ? 'bg-indigo-500 text-white shadow-sm'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                <ShieldCheck className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">Admin Console</span>
              </button>
              <button
                onClick={() => onSwitchView('habits')}
                className={`flex items-center gap-1.5 px-2.5 py-1 text-xs font-semibold rounded-lg transition ${
                  activeView === 'habits'
                    ? 'bg-emerald-500 text-white shadow-sm'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                <LayoutDashboard className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">My Habits</span>
              </button>
            </div>
          )}

          <button
            onClick={onToggleTheme}
            className="p-2 text-slate-500 dark:text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 rounded-xl hover:bg-slate-100 dark:hover:bg-slate-800 transition"
            title={isDark ? 'Switch to light mode' : 'Switch to dark mode'}
          >
            {isDark ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
          </button>

          {activeView === 'habits' && onOpenBackup && (
            <button
              onClick={onOpenBackup}
              className="p-2 text-slate-500 dark:text-slate-400 hover:text-emerald-600 dark:hover:text-emerald-400 rounded-xl hover:bg-slate-100 dark:hover:bg-slate-800 transition"
              title="Backup & Data Recovery"
            >
              <HardDriveDownload className="w-4 h-4" />
            </button>
          )}

          {activeView === 'habits' && onNewHabit && (
            <button
              onClick={onNewHabit}
              className="flex items-center gap-1.5 px-3.5 py-2 bg-emerald-500 hover:bg-emerald-600 text-white text-sm font-semibold rounded-xl shadow-md shadow-emerald-500/20 transition active:scale-95"
            >
              <Plus className="w-4 h-4" />
              <span className="hidden sm:inline">New Habit</span>
            </button>
          )}

          <div className="h-5 w-px bg-slate-200 dark:bg-slate-700 mx-1" />

          {/* User info and Logout */}
          <div className="flex items-center gap-2.5">
            <span className="text-xs font-medium text-slate-700 dark:text-slate-300 hidden md:inline">
              {user?.name}
            </span>
            <button
              onClick={logout}
              className="p-2 text-slate-400 hover:text-rose-500 rounded-xl hover:bg-slate-100 dark:hover:bg-slate-800 transition"
              title="Log out"
            >
              <LogOut className="w-4 h-4" />
            </button>
          </div>
        </div>
      </div>
    </header>
  );
};
