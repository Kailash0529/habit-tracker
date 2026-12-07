import React, { useState, useEffect, useRef } from 'react';
import { api, Habit, BackupPayload, BackupRestoreSummary } from '../../api/client';
import { X, Download, Upload, RotateCcw, Trash2, CheckCircle2, AlertCircle } from 'lucide-react';

interface BackupRestoreModalProps {
  isOpen: boolean;
  onClose: () => void;
  onDataRestored: () => Promise<void>;
}

export const BackupRestoreModal: React.FC<BackupRestoreModalProps> = ({
  isOpen,
  onClose,
  onDataRestored,
}) => {
  const [deletedHabits, setDeletedHabits] = useState<Habit[]>([]);
  const [isLoadingDeleted, setIsLoadingDeleted] = useState(false);
  const [isExporting, setIsExporting] = useState(false);
  const [isImporting, setIsImporting] = useState(false);
  const [restoringId, setRestoringId] = useState<number | null>(null);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (!isOpen) return;
    setStatusMessage(null);
    setErrorMessage(null);
    setIsLoadingDeleted(true);
    api.habits
      .deleted()
      .then((list) => setDeletedHabits(list))
      .catch((err: unknown) =>
        setErrorMessage(err instanceof Error ? err.message : 'Failed to load deleted habits')
      )
      .finally(() => setIsLoadingDeleted(false));
  }, [isOpen]);

  if (!isOpen) return null;

  const handleExport = async () => {
    setIsExporting(true);
    setErrorMessage(null);
    setStatusMessage(null);
    try {
      const payload = await api.backup.export();
      const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      const today = new Date().toISOString().split('T')[0];
      a.href = url;
      a.download = `habit-tracker-backup-${today}.json`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
      setStatusMessage(`Exported ${payload.habits.length} habits and check-in history.`);
    } catch (err: unknown) {
      setErrorMessage(err instanceof Error ? err.message : 'Failed to export backup');
    } finally {
      setIsExporting(false);
    }
  };

  const handleImportFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setIsImporting(true);
    setErrorMessage(null);
    setStatusMessage(null);

    try {
      const text = await file.text();
      const payload = JSON.parse(text) as BackupPayload;
      if (!payload || !Array.isArray(payload.habits)) {
        throw new Error('Invalid backup file format.');
      }
      const summary: BackupRestoreSummary = await api.backup.import(payload);
      await onDataRestored();
      setStatusMessage(
        `Restored ${summary.habitsCreated} new habits, matched ${summary.habitsMatched}, and recovered ${summary.logsRestored} check-ins.`
      );
    } catch (err: unknown) {
      setErrorMessage(err instanceof Error ? err.message : 'Failed to restore backup file');
    } finally {
      setIsImporting(false);
      if (fileInputRef.current) {
        fileInputRef.current.value = '';
      }
    }
  };

  const handleRestoreHabit = async (habitId: number) => {
    setRestoringId(habitId);
    setErrorMessage(null);
    setStatusMessage(null);
    try {
      await api.habits.restore(habitId);
      setDeletedHabits((prev) => prev.filter((h) => h.id !== habitId));
      await onDataRestored();
      setStatusMessage('Habit and its check-in history restored.');
    } catch (err: unknown) {
      setErrorMessage(err instanceof Error ? err.message : 'Failed to restore habit');
    } finally {
      setRestoringId(null);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm">
      <div className="w-full max-w-lg bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-2xl shadow-2xl overflow-hidden">
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-200 dark:border-slate-700">
          <div>
            <h2 className="text-base font-bold text-slate-900 dark:text-white">
              Backup & Data Recovery
            </h2>
            <p className="text-xs text-slate-400">
              Export, restore, or recover accidentally deleted habits anytime.
            </p>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-700 transition"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-6 space-y-5 max-h-[80vh] overflow-y-auto">
          {statusMessage && (
            <div className="p-3 rounded-xl bg-emerald-500/10 border border-emerald-500/20 text-emerald-600 dark:text-emerald-400 text-xs flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 shrink-0" />
              <span>{statusMessage}</span>
            </div>
          )}

          {errorMessage && (
            <div className="p-3 rounded-xl bg-rose-500/10 border border-rose-500/20 text-rose-600 dark:text-rose-400 text-xs flex items-center gap-2">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{errorMessage}</span>
            </div>
          )}

          {/* JSON Backup Actions */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <button
              onClick={handleExport}
              disabled={isExporting}
              className="flex items-center justify-center gap-2 px-4 py-2.5 bg-emerald-500 hover:bg-emerald-600 disabled:opacity-50 text-white text-xs font-semibold rounded-xl shadow-sm transition"
            >
              <Download className="w-4 h-4" />
              <span>{isExporting ? 'Exporting...' : 'Download JSON Backup'}</span>
            </button>

            <button
              onClick={() => fileInputRef.current?.click()}
              disabled={isImporting}
              className="flex items-center justify-center gap-2 px-4 py-2.5 bg-slate-100 dark:bg-slate-700 hover:bg-slate-200 dark:hover:bg-slate-600 disabled:opacity-50 text-slate-800 dark:text-white text-xs font-semibold rounded-xl transition"
            >
              <Upload className="w-4 h-4" />
              <span>{isImporting ? 'Restoring...' : 'Restore from JSON'}</span>
            </button>
            <input
              ref={fileInputRef}
              type="file"
              accept="application/json,.json"
              onChange={handleImportFile}
              className="hidden"
            />
          </div>

          {/* Soft-deleted Habits Recovery */}
          <div className="pt-3 border-t border-slate-200 dark:border-slate-700">
            <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-3">
              <Trash2 className="w-3.5 h-3.5" />
              <span>Deleted Habits (Recoverable)</span>
            </div>

            {isLoadingDeleted ? (
              <p className="text-xs text-slate-400 py-4 text-center">Loading deleted habits...</p>
            ) : deletedHabits.length === 0 ? (
              <p className="text-xs text-slate-400 py-4 text-center bg-slate-50 dark:bg-slate-900/40 rounded-xl border border-dashed border-slate-200 dark:border-slate-700">
                No deleted habits in trash.
              </p>
            ) : (
              <div className="space-y-2">
                {deletedHabits.map((h) => (
                  <div
                    key={h.id}
                    className="flex items-center justify-between gap-3 p-3 rounded-xl bg-slate-50 dark:bg-slate-900/50 border border-slate-200 dark:border-slate-700"
                  >
                    <div className="min-w-0">
                      <p className="text-sm font-semibold text-slate-800 dark:text-white truncate">
                        {h.name}
                      </p>
                      <p className="text-[11px] text-slate-400">
                        {h.frequencyType} · Deleted{' '}
                        {h.deletedAt ? new Date(h.deletedAt).toLocaleDateString() : ''}
                      </p>
                    </div>
                    <button
                      onClick={() => handleRestoreHabit(h.id)}
                      disabled={restoringId === h.id}
                      className="inline-flex items-center gap-1 px-3 py-1.5 bg-emerald-500/15 hover:bg-emerald-500 text-emerald-600 dark:text-emerald-400 hover:text-white text-xs font-semibold rounded-lg transition shrink-0"
                    >
                      <RotateCcw className="w-3.5 h-3.5" />
                      <span>{restoringId === h.id ? 'Restoring...' : 'Restore'}</span>
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
