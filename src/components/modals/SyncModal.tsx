'use client';

import { useState, useMemo, useRef, useCallback } from 'react';
import { X, Upload, Download, RefreshCw, Check, AlertCircle } from 'lucide-react';
import { Button } from '@/components/Button';
import { DateInput } from '@/components/DateInput';
import { useTimeline } from '@/contexts/TimelineContext';
import { useDialogA11y } from '@/hooks/useDialogA11y';
import { syncApi } from '@/lib/api';
import {
  formatDisplayDate,
  dateKeyToStartOfDayIso,
  dateKeyToEndOfDayIso,
} from '@/lib/dates';
import type { SyncPushItemResult, SyncPullItemResult } from '@/types/calendar';
import { format, startOfMonth, endOfMonth, addMonths } from 'date-fns';

interface SyncModalProps {
  isOpen: boolean;
  onClose: (didSync?: boolean) => void;
}

type TabType = 'push' | 'pull';

export function SyncModal({ isOpen, onClose }: SyncModalProps) {
  if (!isOpen) return null;
  return <SyncModalContent onClose={onClose} />;
}

function SyncModalContent({ onClose }: { onClose: (didSync?: boolean) => void }) {
  const { getTasks, getTaskById, refreshData } = useTimeline();

  const [activeTab, setActiveTab] = useState<TabType>('push');
  const [selectedTaskIds, setSelectedTaskIds] = useState<Set<string>>(() => new Set());
  const [pullDateRange, setPullDateRange] = useState(() => ({
    start: format(startOfMonth(new Date()), 'yyyy-MM-dd'),
    end: format(endOfMonth(addMonths(new Date(), 1)), 'yyyy-MM-dd'),
  }));
  const [isSyncing, setIsSyncing] = useState(false);
  const [syncMessage, setSyncMessage] = useState<string | null>(null);
  const [syncError, setSyncError] = useState<string | null>(null);
  const [pushResults, setPushResults] = useState<SyncPushItemResult[]>([]);
  const [pullResults, setPullResults] = useState<SyncPullItemResult[]>([]);
  const didSyncRef = useRef(false);
  const dialogRef = useRef<HTMLDivElement>(null);

  const pushableTasks = useMemo(() => {
    return getTasks().filter(
      (task) => (task.startDate || task.targetDate) && !task.completed
    );
  }, [getTasks]);

  const handleClose = useCallback(() => {
    onClose(didSyncRef.current);
  }, [onClose]);

  useDialogA11y({
    isOpen: true,
    onClose: handleClose,
    containerRef: dialogRef,
  });

  const handleSelectAll = () => {
    if (selectedTaskIds.size === pushableTasks.length) {
      setSelectedTaskIds(new Set());
    } else {
      setSelectedTaskIds(new Set(pushableTasks.map((t) => t.id)));
    }
  };

  const handleToggleTask = (taskId: string) => {
    setSelectedTaskIds((prev) => {
      const next = new Set(prev);
      if (next.has(taskId)) next.delete(taskId);
      else next.add(taskId);
      return next;
    });
  };

  const handlePush = async () => {
    if (selectedTaskIds.size === 0) return;

    setIsSyncing(true);
    setSyncMessage(null);
    setSyncError(null);
    setPushResults([]);

    try {
      const data = await syncApi.pushToGoogle(Array.from(selectedTaskIds));
      setSyncMessage(data.message);
      setPushResults(data.results || []);
      didSyncRef.current = true;
      await refreshData();
    } catch (error) {
      setSyncError(error instanceof Error ? error.message : 'Sync failed');
    } finally {
      setIsSyncing(false);
    }
  };

  const handlePull = async () => {
    const timeMin = dateKeyToStartOfDayIso(pullDateRange.start);
    const timeMax = dateKeyToEndOfDayIso(pullDateRange.end);

    if (!timeMin || !timeMax) {
      setSyncError('Please select both a valid start and end date.');
      return;
    }

    if (pullDateRange.end < pullDateRange.start) {
      setSyncError('End date must be on or after start date.');
      return;
    }

    setIsSyncing(true);
    setSyncMessage(null);
    setSyncError(null);
    setPullResults([]);

    try {
      const data = await syncApi.pullFromGoogle(timeMin, timeMax);
      setSyncMessage(data.message);
      setPullResults(data.results || []);
      didSyncRef.current = true;
      await refreshData();
    } catch (error) {
      setSyncError(error instanceof Error ? error.message : 'Sync failed');
    } finally {
      setIsSyncing(false);
    }
  };

  const failedPulls = pullResults.filter((r) => !r.success);

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Sync with Google Calendar"
      onClick={(e) => {
        if (e.target === e.currentTarget) handleClose();
      }}
    >
      <div
        ref={dialogRef}
        className="w-full max-w-lg bg-[var(--theme-elevation-low)] rounded-xl shadow-2xl overflow-hidden"
      >
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-[var(--theme-border-neutral-default)]">
          <h2 className="text-lg font-semibold text-[var(--theme-text-default)]">
            Sync with Google Calendar
          </h2>
          <Button
            kind="icon-button"
            size="small"
            variant="text-subtle"
            onClick={handleClose}
            icon={<X size={20} />}
            aria-label="Close"
          />
        </div>

        {/* Tabs */}
        <div className="flex border-b border-[var(--theme-border-neutral-default)]">
          <button
            type="button"
            onClick={() => setActiveTab('push')}
            className={`flex-1 flex items-center justify-center gap-2 px-4 py-3 text-sm font-medium transition-colors
              ${
                activeTab === 'push'
                  ? 'text-[var(--theme-text-brand)] border-b-2 border-[var(--theme-border-brand)]'
                  : 'text-[var(--theme-text-low)] hover:text-[var(--theme-text-default)]'
              }`}
          >
            <Upload size={16} />
            Push to Google
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('pull')}
            className={`flex-1 flex items-center justify-center gap-2 px-4 py-3 text-sm font-medium transition-colors
              ${
                activeTab === 'pull'
                  ? 'text-[var(--theme-text-brand)] border-b-2 border-[var(--theme-border-brand)]'
                  : 'text-[var(--theme-text-low)] hover:text-[var(--theme-text-default)]'
              }`}
          >
            <Download size={16} />
            Pull from Google
          </button>
        </div>

        {/* Content */}
        <div className="p-6 max-h-[400px] overflow-auto">
          {syncMessage && (
            <div className="flex items-start gap-2 p-3 mb-4 bg-[var(--theme-background-success-default)] border border-[var(--theme-border-success)] rounded-lg">
              <Check size={16} className="text-[var(--theme-icon-success)] flex-shrink-0 mt-0.5" />
              <p className="text-[var(--theme-text-success)] text-sm">{syncMessage}</p>
            </div>
          )}

          {syncError && (
            <div className="flex items-start gap-2 p-3 mb-4 bg-[var(--theme-background-danger-default)] border border-[var(--theme-border-danger)] rounded-lg">
              <AlertCircle size={16} className="text-[var(--theme-icon-danger)] flex-shrink-0 mt-0.5" />
              <p className="text-[var(--theme-text-danger)] text-sm">{syncError}</p>
            </div>
          )}

          {activeTab === 'push' && (
            <div>
              <div className="flex items-center justify-between mb-4">
                <p className="text-sm text-[var(--theme-text-low)]">
                  Select tasks to sync to Google Calendar
                </p>
                {pushableTasks.length > 0 && (
                  <button
                    type="button"
                    onClick={handleSelectAll}
                    className="text-sm text-[var(--theme-text-brand)] hover:underline"
                  >
                    {selectedTaskIds.size === pushableTasks.length ? 'Deselect all' : 'Select all'}
                  </button>
                )}
              </div>

              {pushableTasks.length === 0 ? (
                <p className="text-center text-[var(--theme-text-low)] py-8">
                  No tasks with dates to sync
                </p>
              ) : (
                <div className="space-y-2">
                  {pushableTasks.map((task) => {
                    const parentTask = task.parentId ? getTaskById(task.parentId) : undefined;
                    const pushResult = pushResults.find((r) => r.taskId === task.id);
                    const startText = formatDisplayDate(task.startDate, 'MMM d');
                    const endText = formatDisplayDate(task.targetDate, 'MMM d, yyyy');

                    return (
                      <label
                        key={task.id}
                        className="flex items-center gap-3 p-3 rounded-lg border border-[var(--theme-border-neutral-default)] hover:bg-[var(--theme-background-neutral-hover)] cursor-pointer"
                      >
                        <input
                          type="checkbox"
                          checked={selectedTaskIds.has(task.id)}
                          onChange={() => handleToggleTask(task.id)}
                          className="w-4 h-4 rounded border-[var(--theme-border-neutral-default)]"
                        />
                        <div className="flex-1 min-w-0">
                          <div className="flex items-center gap-2">
                            <p className="text-sm font-medium text-[var(--theme-text-default)] truncate">
                              {task.title}
                            </p>
                            {parentTask && (
                              <span className="text-[10px] px-1.5 py-0.5 rounded bg-[var(--theme-background-neutral-hover)] text-[var(--theme-text-low)] flex-shrink-0 truncate max-w-[120px]">
                                {parentTask.title}
                              </span>
                            )}
                          </div>
                          <p className="text-xs text-[var(--theme-text-low)]">
                            {startText}
                            {startText && endText && startText !== formatDisplayDate(task.targetDate, 'MMM d') ? ' – ' : ''}
                            {endText && (!startText || startText !== formatDisplayDate(task.targetDate, 'MMM d'))
                              ? endText
                              : formatDisplayDate(task.startDate, 'MMM d, yyyy')}
                          </p>
                        </div>
                        {pushResult?.success && (
                          <Check size={16} className="text-[var(--theme-icon-success)] flex-shrink-0" />
                        )}
                        {pushResult && !pushResult.success && (
                          <span title={pushResult.error || 'Sync failed'}>
                            <AlertCircle size={16} className="text-[var(--theme-icon-danger)] flex-shrink-0" />
                          </span>
                        )}
                      </label>
                    );
                  })}
                </div>
              )}
            </div>
          )}

          {activeTab === 'pull' && (
            <div>
              <p className="text-sm text-[var(--theme-text-low)] mb-4">
                Import events from Google Calendar as tasks
              </p>

              <div className="flex gap-4 mb-4">
                <div className="flex-1">
                  <label className="block text-xs font-medium text-[var(--theme-text-low)] mb-1">
                    From
                  </label>
                  <DateInput
                    value={pullDateRange.start}
                    onChange={(val) => setPullDateRange((prev) => ({ ...prev, start: val }))}
                  />
                </div>
                <div className="flex-1">
                  <label className="block text-xs font-medium text-[var(--theme-text-low)] mb-1">
                    To
                  </label>
                  <DateInput
                    value={pullDateRange.end}
                    onChange={(val) => setPullDateRange((prev) => ({ ...prev, end: val }))}
                  />
                </div>
              </div>

              {failedPulls.length > 0 && (
                <p className="text-xs text-[var(--theme-text-danger)] mb-2">
                  {failedPulls.length} event{failedPulls.length === 1 ? '' : 's'} could not be imported.
                </p>
              )}

              <p className="text-xs text-[var(--theme-text-low)]">
                Events that are already synced will be skipped. Imported events will be tagged with &quot;imported-from-google&quot;.
              </p>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="flex items-center justify-end gap-2 px-6 py-4 border-t border-[var(--theme-border-neutral-default)]">
          <Button variant="secondary" size="small" onClick={handleClose}>
            Close
          </Button>
          {activeTab === 'push' ? (
            <Button
              variant="primary"
              size="small"
              onClick={handlePush}
              disabled={isSyncing || selectedTaskIds.size === 0}
              icon={isSyncing ? <RefreshCw size={16} className="animate-spin" /> : <Upload size={16} />}
            >
              {isSyncing
                ? 'Syncing...'
                : `Push ${selectedTaskIds.size} task${selectedTaskIds.size !== 1 ? 's' : ''}`}
            </Button>
          ) : (
            <Button
              variant="primary"
              size="small"
              onClick={handlePull}
              disabled={isSyncing || !pullDateRange.start || !pullDateRange.end}
              icon={isSyncing ? <RefreshCw size={16} className="animate-spin" /> : <Download size={16} />}
            >
              {isSyncing ? 'Importing...' : 'Import Events'}
            </Button>
          )}
        </div>
      </div>
    </div>
  );
}
