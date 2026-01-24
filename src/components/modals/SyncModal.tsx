'use client';

import { useState, useEffect, useMemo } from 'react';
import { X, Upload, Download, RefreshCw, Check, AlertCircle } from 'lucide-react';
import { Button } from '@/components/Button';
import { useTimeline } from '@/contexts/TimelineContext';
import { format, startOfMonth, endOfMonth, addMonths } from 'date-fns';

interface SyncModalProps {
  isOpen: boolean;
  onClose: () => void;
}

type TabType = 'push' | 'pull';

interface SyncResult {
  taskId?: string;
  googleEventId?: string;
  success: boolean;
  error?: string;
}

export function SyncModal({ isOpen, onClose }: SyncModalProps) {
  const { getTasks, refreshData } = useTimeline();
  
  const [activeTab, setActiveTab] = useState<TabType>('push');
  const [selectedTaskIds, setSelectedTaskIds] = useState<Set<string>>(new Set());
  const [pullDateRange, setPullDateRange] = useState({
    start: format(startOfMonth(new Date()), 'yyyy-MM-dd'),
    end: format(endOfMonth(addMonths(new Date(), 1)), 'yyyy-MM-dd'),
  });
  const [isSyncing, setIsSyncing] = useState(false);
  const [syncMessage, setSyncMessage] = useState<string | null>(null);
  const [syncError, setSyncError] = useState<string | null>(null);
  const [syncResults, setSyncResults] = useState<SyncResult[]>([]);

  // Get tasks that can be pushed (have dates and aren't completed)
  const pushableTasks = useMemo(() => {
    return getTasks().filter(task => 
      (task.startDate || task.targetDate) && !task.completed
    );
  }, [getTasks]);

  // Reset state when modal opens
  useEffect(() => {
    if (isOpen) {
      setSelectedTaskIds(new Set());
      setSyncMessage(null);
      setSyncError(null);
      setSyncResults([]);
    }
  }, [isOpen]);

  if (!isOpen) return null;

  const handleSelectAll = () => {
    if (selectedTaskIds.size === pushableTasks.length) {
      setSelectedTaskIds(new Set());
    } else {
      setSelectedTaskIds(new Set(pushableTasks.map(t => t.id)));
    }
  };

  const handleToggleTask = (taskId: string) => {
    const newSelected = new Set(selectedTaskIds);
    if (newSelected.has(taskId)) {
      newSelected.delete(taskId);
    } else {
      newSelected.add(taskId);
    }
    setSelectedTaskIds(newSelected);
  };

  const handlePush = async () => {
    if (selectedTaskIds.size === 0) return;

    setIsSyncing(true);
    setSyncMessage(null);
    setSyncError(null);
    setSyncResults([]);

    try {
      const response = await fetch('/api/sync/push', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ taskIds: Array.from(selectedTaskIds) }),
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error || 'Failed to sync');
      }

      setSyncMessage(data.message);
      setSyncResults(data.results || []);
      await refreshData();
    } catch (error) {
      setSyncError(error instanceof Error ? error.message : 'Sync failed');
    } finally {
      setIsSyncing(false);
    }
  };

  const handlePull = async () => {
    setIsSyncing(true);
    setSyncMessage(null);
    setSyncError(null);
    setSyncResults([]);

    try {
      const response = await fetch('/api/sync/pull', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          timeMin: new Date(pullDateRange.start).toISOString(),
          timeMax: new Date(pullDateRange.end).toISOString(),
        }),
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error || 'Failed to sync');
      }

      setSyncMessage(data.message);
      setSyncResults(data.results || []);
      await refreshData();
    } catch (error) {
      setSyncError(error instanceof Error ? error.message : 'Sync failed');
    } finally {
      setIsSyncing(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="w-full max-w-lg bg-[var(--theme-elevation-low)] rounded-xl shadow-2xl overflow-hidden">
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-[var(--theme-border-neutral-default)]">
          <h2 className="text-lg font-semibold text-[var(--theme-text-default)]">
            Sync with Google Calendar
          </h2>
          <Button
            kind="icon-button"
            size="small"
            variant="text-subtle"
            onClick={onClose}
            icon={<X size={20} />}
            aria-label="Close"
          />
        </div>

        {/* Tabs */}
        <div className="flex border-b border-[var(--theme-border-neutral-default)]">
          <button
            onClick={() => setActiveTab('push')}
            className={`flex-1 flex items-center justify-center gap-2 px-4 py-3 text-sm font-medium transition-colors
              ${activeTab === 'push'
                ? 'text-[var(--theme-text-brand)] border-b-2 border-[var(--theme-border-brand)]'
                : 'text-[var(--theme-text-low)] hover:text-[var(--theme-text-default)]'
              }`}
          >
            <Upload size={16} />
            Push to Google
          </button>
          <button
            onClick={() => setActiveTab('pull')}
            className={`flex-1 flex items-center justify-center gap-2 px-4 py-3 text-sm font-medium transition-colors
              ${activeTab === 'pull'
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
          {/* Status messages */}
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
                <button
                  onClick={handleSelectAll}
                  className="text-sm text-[var(--theme-text-brand)] hover:underline"
                >
                  {selectedTaskIds.size === pushableTasks.length ? 'Deselect all' : 'Select all'}
                </button>
              </div>

              {pushableTasks.length === 0 ? (
                <p className="text-center text-[var(--theme-text-low)] py-8">
                  No tasks with dates to sync
                </p>
              ) : (
                <div className="space-y-2">
                  {pushableTasks.map(task => (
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
                        <p className="text-sm font-medium text-[var(--theme-text-default)] truncate">
                          {task.title}
                        </p>
                        <p className="text-xs text-[var(--theme-text-low)]">
                          {task.startDate && format(new Date(task.startDate), 'MMM d')}
                          {task.startDate && task.targetDate && ' - '}
                          {task.targetDate && format(new Date(task.targetDate), 'MMM d, yyyy')}
                        </p>
                      </div>
                      {syncResults.find(r => r.taskId === task.id)?.success && (
                        <Check size={16} className="text-[var(--theme-icon-success)]" />
                      )}
                    </label>
                  ))}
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
                  <input
                    type="date"
                    value={pullDateRange.start}
                    onChange={(e) => setPullDateRange(prev => ({ ...prev, start: e.target.value }))}
                    className="w-full px-3 py-2 text-sm border border-[var(--theme-border-neutral-default)] rounded-lg bg-[var(--theme-background-input-default)] text-[var(--theme-text-default)]"
                  />
                </div>
                <div className="flex-1">
                  <label className="block text-xs font-medium text-[var(--theme-text-low)] mb-1">
                    To
                  </label>
                  <input
                    type="date"
                    value={pullDateRange.end}
                    onChange={(e) => setPullDateRange(prev => ({ ...prev, end: e.target.value }))}
                    className="w-full px-3 py-2 text-sm border border-[var(--theme-border-neutral-default)] rounded-lg bg-[var(--theme-background-input-default)] text-[var(--theme-text-default)]"
                  />
                </div>
              </div>

              <p className="text-xs text-[var(--theme-text-low)]">
                Events that are already synced will be skipped. Imported events will be tagged with &quot;imported-from-google&quot;.
              </p>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="flex items-center justify-end gap-2 px-6 py-4 border-t border-[var(--theme-border-neutral-default)]">
          <Button variant="secondary" size="small" onClick={onClose}>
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
              {isSyncing ? 'Syncing...' : `Push ${selectedTaskIds.size} task${selectedTaskIds.size !== 1 ? 's' : ''}`}
            </Button>
          ) : (
            <Button
              variant="primary"
              size="small"
              onClick={handlePull}
              disabled={isSyncing}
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
