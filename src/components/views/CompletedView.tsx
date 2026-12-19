'use client';

import { useMemo } from 'react';
import { CheckCircle2 } from 'lucide-react';
import { useTimeline } from '@/contexts/TimelineContext';
import { useUI } from '@/contexts/UIContext';
import { useView } from '@/contexts/ViewContext';
import { toDateKey, formatDisplayDate } from '@/lib/dates';
import { matchesTaskFilters } from '@/lib/filters';

type CompletedItem = {
  id: string;
  type: 'task' | 'milestone';
  title: string;
  completedTimestamp: string;
  dateKey: string;
  parentId?: string;
  parentTitle?: string;
};

export function CompletedView() {
  const { tasks } = useTimeline();
  const { openEventFullScreen, selectTask } = useUI();
  const { filters } = useView();

  const completedItems = useMemo<CompletedItem[]>(() => {
    const taskTitleMap = new Map(tasks.map((t) => [t.id, t.title]));

    return tasks
      .filter((t) => t.completed && matchesTaskFilters(t, filters))
      .map((t) => {
        const timestamp = t.completedAt || t.updatedAt;
        const parsedDate = new Date(timestamp);
        const dateKey =
          toDateKey(Number.isNaN(parsedDate.getTime()) ? new Date() : parsedDate) ||
          '1970-01-01';
        return {
          id: t.id,
          type: (t.parentId ? 'milestone' : 'task') as 'task' | 'milestone',
          title: t.title,
          completedTimestamp: timestamp,
          dateKey,
          parentId: t.parentId || undefined,
          parentTitle: t.parentId ? taskTitleMap.get(t.parentId) : undefined,
        };
      })
      .sort(
        (a, b) =>
          new Date(b.completedTimestamp).getTime() - new Date(a.completedTimestamp).getTime()
      );
  }, [tasks, filters]);

  const groupedItems = useMemo(() => {
    const groups = new Map<string, CompletedItem[]>();
    for (const item of completedItems) {
      const existing = groups.get(item.dateKey);
      if (existing) existing.push(item);
      else groups.set(item.dateKey, [item]);
    }
    return groups;
  }, [completedItems]);

  // ISO YYYY-MM-DD keys sort lexicographically in reverse chronological order
  const sortedGroupKeys = useMemo(
    () => Array.from(groupedItems.keys()).sort((a, b) => b.localeCompare(a)),
    [groupedItems]
  );

  const formatTime = (dateString: string) => {
    const d = new Date(dateString);
    if (Number.isNaN(d.getTime())) return '';
    return d.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' });
  };

  const handleOpen = (item: CompletedItem) => {
    if (item.type === 'task') {
      selectTask(item.id);
      openEventFullScreen(item.id);
    } else {
      openEventFullScreen(item.id, item.parentId);
    }
  };

  if (completedItems.length === 0) {
    return (
      <div className="flex items-center justify-center h-full">
        <div className="text-center text-[var(--theme-text-low)]">
          <CheckCircle2 className="mx-auto mb-3" size={32} />
          <p className="text-sm">No completed items yet.</p>
        </div>
      </div>
    );
  }

  return (
    <div className="h-full overflow-auto bg-[var(--theme-elevation-default)]">
      <div className="max-w-4xl mx-auto px-4 sm:px-6 py-6 space-y-6">
        {sortedGroupKeys.map((dateKey) => (
          <div key={dateKey} className="space-y-2">
            <div className="text-xs font-semibold uppercase tracking-wide text-[var(--theme-text-low)]">
              {formatDisplayDate(dateKey, 'MMM d, yyyy')}
            </div>
            <div className="space-y-1.5">
              {(groupedItems.get(dateKey) ?? []).map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => handleOpen(item)}
                  className="w-full text-left grid grid-cols-[minmax(0,1fr)_120px_90px] gap-4 px-4 py-3 rounded-md hover:bg-[var(--theme-background-neutral-hover)] transition-colors"
                >
                  <div className="min-w-0">
                    <div className="text-sm font-medium text-[var(--theme-text-default)] truncate">
                      {item.title}
                    </div>
                    {item.parentTitle && (
                      <div className="text-xs text-[var(--theme-text-low)] truncate">
                        {item.parentTitle}
                      </div>
                    )}
                  </div>
                  <div className="flex items-center">
                    <span className="text-xs font-semibold px-2 py-0.5 rounded-full bg-[var(--theme-background-neutral-hover)] text-[var(--theme-text-low)]">
                      {item.type === 'task' ? 'Task' : 'Milestone'}
                    </span>
                  </div>
                  <div className="flex items-center justify-end text-xs text-[var(--theme-text-low)] text-right">
                    {formatTime(item.completedTimestamp)}
                  </div>
                </button>
              ))}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
