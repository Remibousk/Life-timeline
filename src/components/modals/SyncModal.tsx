'use client';

import { useState, useMemo, useRef, useCallback, useId } from 'react';
import { Upload, Download, Check, AlertCircle } from 'lucide-react';
import {
  Alert,
  Badge,
  Button,
  Checkbox,
  DateRangePicker,
  Dialog,
  DialogBody,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  EmptyState,
  Field,
  Tabs,
  TabsContent,
  TabsList,
  TabsTrigger,
  Tooltip,
} from '@remos/ui';
import { useTimeline } from '@/contexts/TimelineContext';
import { syncApi } from '@/lib/api';
import {
  formatDisplayDate,
  dateKeyToStartOfDayIso,
  dateKeyToEndOfDayIso,
  dateKeysToRange,
  rangeToDateKeys,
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
  const idPrefix = useId();

  const pushableTasks = useMemo(() => {
    return getTasks().filter(
      (task) => (task.startDate || task.targetDate) && !task.completed
    );
  }, [getTasks]);

  const handleClose = useCallback(() => {
    onClose(didSyncRef.current);
  }, [onClose]);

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

  const pullRange = dateKeysToRange(pullDateRange.start, pullDateRange.end, true);

  return (
    <Dialog
      open
      onOpenChange={(open) => {
        if (!open) handleClose();
      }}
    >
      <DialogContent aria-describedby={undefined}>
        <DialogHeader>
          <DialogTitle>Sync with Google Calendar</DialogTitle>
        </DialogHeader>

        <Tabs
          value={activeTab}
          onValueChange={(value) => setActiveTab(value as TabType)}
          className="flex min-h-0 flex-1 flex-col"
        >
          <TabsList className="mx-6 w-auto">
            <TabsTrigger value="push" className="flex-1 gap-2">
              <Upload aria-hidden className="size-4" />
              Push to Google
            </TabsTrigger>
            <TabsTrigger value="pull" className="flex-1 gap-2">
              <Download aria-hidden className="size-4" />
              Pull from Google
            </TabsTrigger>
          </TabsList>

          <DialogBody className="max-h-[400px] py-4">
            {syncMessage && (
              <Alert variant="success" className="mb-4">
                {syncMessage}
              </Alert>
            )}

            {syncError && (
              <Alert variant="danger" className="mb-4">
                {syncError}
              </Alert>
            )}

            <TabsContent value="push">
              <div className="mb-4 flex items-center justify-between">
                <p className="text-sm text-secondary">Select tasks to sync to Google Calendar</p>
                {pushableTasks.length > 0 && (
                  <Button variant="link" size="unset" className="text-sm" onClick={handleSelectAll}>
                    {selectedTaskIds.size === pushableTasks.length ? 'Deselect all' : 'Select all'}
                  </Button>
                )}
              </div>

              {pushableTasks.length === 0 ? (
                <EmptyState size="sm" description="No tasks with dates to sync" />
              ) : (
                <div className="space-y-2">
                  {pushableTasks.map((task) => {
                    const parentTask = task.parentId ? getTaskById(task.parentId) : undefined;
                    const pushResult = pushResults.find((r) => r.taskId === task.id);
                    const startText = formatDisplayDate(task.startDate, 'MMM d');
                    const endText = formatDisplayDate(task.targetDate, 'MMM d, yyyy');
                    const checkboxId = `${idPrefix}-task-${task.id}`;

                    return (
                      <label
                        key={task.id}
                        htmlFor={checkboxId}
                        className="flex cursor-pointer items-center gap-3 rounded border border-subtle p-3 transition-colors hover:bg-gray-a3"
                      >
                        <Checkbox
                          id={checkboxId}
                          size="sm"
                          checked={selectedTaskIds.has(task.id)}
                          onCheckedChange={() => handleToggleTask(task.id)}
                        />
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center gap-2">
                            <p className="truncate text-sm font-medium text-primary">{task.title}</p>
                            {parentTask && (
                              <Badge variant="neutral" size="sm" className="max-w-[140px]">
                                <span className="truncate">{parentTask.title}</span>
                              </Badge>
                            )}
                          </div>
                          <p className="text-xs text-secondary">
                            {startText}
                            {startText && endText && startText !== formatDisplayDate(task.targetDate, 'MMM d') ? ' – ' : ''}
                            {endText && (!startText || startText !== formatDisplayDate(task.targetDate, 'MMM d'))
                              ? endText
                              : formatDisplayDate(task.startDate, 'MMM d, yyyy')}
                          </p>
                        </div>
                        {pushResult?.success && (
                          <Check aria-label="Synced" size={16} className="flex-shrink-0 text-success-text" />
                        )}
                        {pushResult && !pushResult.success && (
                          <Tooltip content={pushResult.error || 'Sync failed'}>
                            <span tabIndex={0} className="inline-flex rounded focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus">
                              <AlertCircle
                                aria-label={pushResult.error || 'Sync failed'}
                                size={16}
                                className="flex-shrink-0 text-danger-text"
                              />
                            </span>
                          </Tooltip>
                        )}
                      </label>
                    );
                  })}
                </div>
              )}
            </TabsContent>

            <TabsContent value="pull">
              <p className="mb-4 text-sm text-secondary">Import events from Google Calendar as tasks</p>

              <Field label="Date range" className="mb-4">
                <DateRangePicker
                  allowSingleDateToggle={false}
                  clearable={false}
                  value={pullRange}
                  onValueChange={(range) => {
                    const { startKey, endKey } = rangeToDateKeys(range, true);
                    setPullDateRange({ start: startKey, end: endKey });
                  }}
                />
              </Field>

              {failedPulls.length > 0 && (
                <p className="mb-2 text-xs text-danger-text">
                  {failedPulls.length} event{failedPulls.length === 1 ? '' : 's'} could not be imported.
                </p>
              )}

              <p className="text-xs text-secondary">
                Events that are already synced will be skipped. Imported events will be tagged with &quot;imported-from-google&quot;.
              </p>
            </TabsContent>
          </DialogBody>
        </Tabs>

        <DialogFooter>
          <Button variant="secondary" size="sm" onClick={handleClose}>
            Close
          </Button>
          {activeTab === 'push' ? (
            <Button
              size="sm"
              onClick={handlePush}
              disabled={isSyncing || selectedTaskIds.size === 0}
              loading={isSyncing}
            >
              {!isSyncing && <Upload aria-hidden className="size-4" />}
              {isSyncing
                ? 'Syncing...'
                : `Push ${selectedTaskIds.size} task${selectedTaskIds.size !== 1 ? 's' : ''}`}
            </Button>
          ) : (
            <Button
              size="sm"
              onClick={handlePull}
              disabled={isSyncing || !pullDateRange.start || !pullDateRange.end}
              loading={isSyncing}
            >
              {!isSyncing && <Download aria-hidden className="size-4" />}
              {isSyncing ? 'Importing...' : 'Import Events'}
            </Button>
          )}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
