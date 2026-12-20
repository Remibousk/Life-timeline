'use client';

import { useTimeline } from '@/contexts/TimelineContext';
import { useUI } from '@/contexts/UIContext';
import { useView } from '@/contexts/ViewContext';
import { Task, Section } from '@/types/goals';
import { Plus, ChevronDown, ChevronRight, Lock, Calendar, Pencil, Trash2, ListTodo } from 'lucide-react';
import {
  Button,
  Checkbox,
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
  ConfirmDialog,
  EmptyState,
  IconButton,
  Input,
  Tooltip,
  cn,
} from '@remos/ui';
import { useState, useMemo, useCallback, useEffect, useRef } from 'react';
import { formatRelativeDueDate, isDateOverdue } from '@/lib/dates';
import { matchesTaskFilters } from '@/lib/filters';

export function ListView() {
  const {
    getRootTasks,
    getSections,
    getChildTasks,
    isTaskBlocked,
    getBlockingTasks,
    toggleTaskComplete,
    createSection,
    updateSection,
    deleteSection,
  } = useTimeline();
  const { openAddEventModal, openEventFullScreen, selectTask } = useUI();
  const { filters } = useView();

  const [expandedTasks, setExpandedTasks] = useState<Set<string>>(() => new Set());
  const [completingTasks, setCompletingTasks] = useState<Set<string>>(() => new Set());
  const [isAddingSection, setIsAddingSection] = useState(false);
  const [newSectionTitle, setNewSectionTitle] = useState('');
  const [editingSectionId, setEditingSectionId] = useState<string | null>(null);
  const [editingSectionTitle, setEditingSectionTitle] = useState('');
  const [deletingSection, setDeletingSection] = useState<Section | null>(null);

  const timersRef = useRef<Set<ReturnType<typeof setTimeout>>>(new Set());

  useEffect(() => {
    const timers = timersRef.current;
    return () => {
      for (const timer of timers) {
        clearTimeout(timer);
      }
      timers.clear();
    };
  }, []);

  const tasks = getRootTasks();
  const sections = getSections();

  const filteredTasks = useMemo(() => {
    return tasks.filter((task) => !task.completed && matchesTaskFilters(task, filters));
  }, [tasks, filters]);

  const tasksBySection = useMemo(() => {
    const validSectionIds = new Set(sections.map((s) => s.id));
    const grouped = new Map<string | null, Task[]>();
    grouped.set(null, []);
    sections.forEach((section) => grouped.set(section.id, []));

    filteredTasks.forEach((task) => {
      const sectionId =
        task.sectionId && validSectionIds.has(task.sectionId) ? task.sectionId : null;
      const existing = grouped.get(sectionId) ?? [];
      existing.push(task);
      grouped.set(sectionId, existing);
    });

    grouped.forEach((sectionTasks, key) => {
      grouped.set(
        key,
        [...sectionTasks].sort((a, b) => a.order - b.order)
      );
    });

    return grouped;
  }, [filteredTasks, sections]);

  const toggleSection = useCallback(
    async (section: Section) => {
      try {
        await updateSection(section.id, { collapsed: !section.collapsed });
      } catch (error) {
        console.error('Failed to update section collapsed state:', error);
      }
    },
    [updateSection]
  );

  const setTaskExpanded = (taskId: string, expanded: boolean) => {
    setExpandedTasks((prev) => {
      const next = new Set(prev);
      if (expanded) next.add(taskId);
      else next.delete(taskId);
      return next;
    });
  };

  const handleTaskComplete = useCallback(
    async (taskId: string) => {
      if (isTaskBlocked(taskId)) return;

      setCompletingTasks((prev) => new Set(prev).add(taskId));

      try {
        await toggleTaskComplete(taskId);
        const timer = setTimeout(() => {
          timersRef.current.delete(timer);
          setCompletingTasks((prev) => {
            const next = new Set(prev);
            next.delete(taskId);
            return next;
          });
        }, 300);
        timersRef.current.add(timer);
      } catch {
        setCompletingTasks((prev) => {
          const next = new Set(prev);
          next.delete(taskId);
          return next;
        });
      }
    },
    [isTaskBlocked, toggleTaskComplete]
  );

  const handleSubtaskComplete = useCallback(
    async (subtaskId: string) => {
      try {
        await toggleTaskComplete(subtaskId);
      } catch (error) {
        console.error('Failed to toggle subtask:', error);
      }
    },
    [toggleTaskComplete]
  );

  const handleTaskClick = (task: Task) => {
    selectTask(task.id);
    openEventFullScreen(task.id);
  };

  const handleAddSection = async () => {
    if (!newSectionTitle.trim()) return;

    try {
      await createSection({
        title: newSectionTitle.trim(),
        order: sections.length,
        collapsed: false,
      });
      setNewSectionTitle('');
      setIsAddingSection(false);
    } catch (error) {
      console.error('Failed to create section:', error);
    }
  };

  const handleSaveRenameSection = async (sectionId: string) => {
    const trimmed = editingSectionTitle.trim();
    if (!trimmed) {
      setEditingSectionId(null);
      return;
    }
    try {
      await updateSection(sectionId, { title: trimmed });
    } catch (error) {
      console.error('Failed to rename section:', error);
    } finally {
      setEditingSectionId(null);
      setEditingSectionTitle('');
    }
  };

  const handleConfirmDeleteSection = async () => {
    if (!deletingSection) return;
    try {
      await deleteSection(deletingSection.id);
    } catch (error) {
      console.error('Failed to delete section:', error);
    } finally {
      setDeletingSection(null);
    }
  };

  const renderSubtaskRow = (subtask: Task, parentId: string) => {
    return (
      <div
        key={subtask.id}
        className="flex items-center gap-3 px-4 transition-colors hover:bg-gray-a3"
      >
        <Checkbox
          size="sm"
          checked={subtask.completed}
          onCheckedChange={() => handleSubtaskComplete(subtask.id)}
          aria-label={subtask.completed ? 'Mark milestone incomplete' : 'Mark milestone complete'}
        />
        <button
          type="button"
          onClick={() => openEventFullScreen(subtask.id, parentId)}
          className={cn(
            'min-w-0 flex-1 truncate rounded py-2 text-left text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus',
            subtask.completed ? 'text-secondary line-through' : 'text-primary'
          )}
        >
          {subtask.title}
        </button>
      </div>
    );
  };

  const renderTaskRow = (task: Task) => {
    const childTasks = getChildTasks(task.id);
    const completedChildren = childTasks.filter((c) => c.completed).length;
    const totalChildren = childTasks.length;
    const hasChildren = totalChildren > 0;
    const isExpanded = expandedTasks.has(task.id);
    const isBlocked = isTaskBlocked(task.id);
    const blockingTasks = getBlockingTasks(task.id);
    const blockedLabel = `Blocked by: ${blockingTasks.map((t) => t.title).join(', ')}`;
    const isCompleting = completingTasks.has(task.id);
    const dueDate = formatRelativeDueDate(task.targetDate);
    const overdue = isDateOverdue(task.targetDate);

    const checkbox = (
      <Checkbox
        variant="circle"
        checked={isCompleting}
        disabled={isBlocked}
        onCheckedChange={() => handleTaskComplete(task.id)}
        aria-label={isBlocked ? 'Task is blocked' : `Mark ${task.title} as complete`}
      />
    );

    return (
      <Collapsible
        key={task.id}
        open={hasChildren && isExpanded}
        onOpenChange={(open) => setTaskExpanded(task.id, open)}
      >
        <div
          className={cn(
            'group flex items-center gap-3 px-4 transition-all duration-200 hover:bg-gray-a3',
            isCompleting && 'opacity-50',
            isBlocked && 'opacity-60'
          )}
        >
          {isBlocked ? (
            // Disabled controls swallow pointer events, so the tooltip hangs off a wrapper.
            <Tooltip content={blockedLabel}>
              <span className="inline-flex">{checkbox}</span>
            </Tooltip>
          ) : (
            <Tooltip content="Mark as complete">{checkbox}</Tooltip>
          )}

          <button
            type="button"
            onClick={() => handleTaskClick(task)}
            className="flex min-w-0 flex-1 items-center justify-between gap-3 rounded py-3 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus"
          >
            <span className="flex min-w-0 flex-1 items-center gap-3">
              <span
                className={cn('truncate font-medium text-primary', isCompleting && 'line-through')}
              >
                {task.title}
              </span>
              {isBlocked && (
                <Lock aria-label={blockedLabel} size={12} className="flex-shrink-0 text-secondary" />
              )}
            </span>

            {(dueDate || hasChildren) && (
              <span className="flex flex-shrink-0 items-center gap-3">
                {dueDate && (
                  <span
                    className={cn(
                      'flex items-center gap-1 text-xs',
                      overdue ? 'text-danger-text' : 'text-secondary'
                    )}
                  >
                    <Calendar aria-hidden size={12} />
                    {dueDate}
                  </span>
                )}
                {hasChildren && (
                  <span className="text-xs tabular-nums text-secondary">
                    {completedChildren}/{totalChildren}
                  </span>
                )}
              </span>
            )}
          </button>

          {hasChildren && (
            <CollapsibleTrigger asChild>
              <IconButton
                variant="ghost"
                size="sm"
                aria-label={isExpanded ? 'Collapse milestones' : 'Expand milestones'}
                className="flex-shrink-0 text-secondary"
              >
                {isExpanded ? <ChevronDown aria-hidden /> : <ChevronRight aria-hidden />}
              </IconButton>
            </CollapsibleTrigger>
          )}
        </div>

        {hasChildren && (
          <CollapsibleContent>
            <div className="ml-6 border-l-2 border-subtle pl-12">
              {childTasks.map((child) => renderSubtaskRow(child, task.id))}
            </div>
          </CollapsibleContent>
        )}
      </Collapsible>
    );
  };

  const renderTaskList = (sectionId: string | null, sectionTasks: Task[]) => (
    <div className="divide-y divide-subtle">
      {sectionTasks.map((task) => renderTaskRow(task))}
      <div className="px-4 py-2">
        <Button
          variant="ghost"
          size="sm"
          className="text-secondary"
          onClick={() => openAddEventModal(sectionId, true)}
        >
          <Plus aria-hidden className="size-4" />
          Add task
        </Button>
      </div>
    </div>
  );

  const renderSection = (section: Section | null) => {
    const sectionId = section?.id || null;
    const sectionTasks = tasksBySection.get(sectionId) || [];
    const taskCount = sectionTasks.length;

    if (!section) {
      if (taskCount === 0) return null;
      return (
        <div key="unsectioned" className="mb-4">
          {renderTaskList(null, sectionTasks)}
        </div>
      );
    }

    const isCollapsed = section.collapsed;
    const isEditing = editingSectionId === section.id;

    return (
      <Collapsible
        key={section.id}
        open={!isCollapsed}
        onOpenChange={() => toggleSection(section)}
        className="mb-4"
      >
        <div className="group/section flex items-center gap-2 px-4 py-2 transition-colors hover:bg-gray-a3">
          {isEditing ? (
            <div className="flex min-w-0 flex-1 items-center gap-2">
              <ChevronDown aria-hidden size={16} className="flex-shrink-0 text-secondary" />
              <Input
                size="sm"
                value={editingSectionTitle}
                aria-label="Section name"
                onChange={(e) => setEditingSectionTitle(e.target.value)}
                onBlur={() => handleSaveRenameSection(section.id)}
                onKeyDown={(e) => {
                  e.stopPropagation();
                  if (e.key === 'Enter') handleSaveRenameSection(section.id);
                  if (e.key === 'Escape') {
                    setEditingSectionId(null);
                    setEditingSectionTitle('');
                  }
                }}
                autoFocus
                className="font-semibold"
              />
            </div>
          ) : (
            <CollapsibleTrigger className="flex min-w-0 flex-1 items-center gap-2 rounded text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus">
              {isCollapsed ? (
                <ChevronRight aria-hidden size={16} className="flex-shrink-0 text-secondary" />
              ) : (
                <ChevronDown aria-hidden size={16} className="flex-shrink-0 text-secondary" />
              )}
              <span className="truncate font-semibold text-primary">{section.title}</span>
            </CollapsibleTrigger>
          )}

          <div className="flex items-center gap-1 opacity-0 transition-opacity group-focus-within/section:opacity-100 group-hover/section:opacity-100">
            <IconButton
              variant="ghost"
              size="sm"
              aria-label={`Rename section ${section.title}`}
              className="text-secondary"
              onClick={() => {
                setEditingSectionId(section.id);
                setEditingSectionTitle(section.title);
              }}
            >
              <Pencil aria-hidden />
            </IconButton>
            <IconButton
              variant="ghost"
              size="sm"
              aria-label={`Delete section ${section.title}`}
              className="text-secondary hover:bg-danger-bg hover:text-danger-text"
              onClick={() => setDeletingSection(section)}
            >
              <Trash2 aria-hidden />
            </IconButton>
          </div>
          <span className="ml-1 text-xs tabular-nums text-secondary">{taskCount}</span>
        </div>

        <CollapsibleContent>{renderTaskList(sectionId, sectionTasks)}</CollapsibleContent>
      </Collapsible>
    );
  };

  const totalTasks = filteredTasks.length;

  return (
    <div className="flex h-full flex-col">
      <div className="border-b border-subtle px-6 py-4">
        <h1 className="text-xl font-semibold text-primary">Tasks</h1>
        <p className="text-sm text-secondary">
          {totalTasks} task{totalTasks !== 1 ? 's' : ''}
        </p>
      </div>

      <div className="flex-1 overflow-auto">
        {totalTasks === 0 && sections.length === 0 ? (
          <EmptyState
            icon={<ListTodo aria-hidden />}
            title="No tasks yet"
            action={
              <Button variant="secondary" size="sm" onClick={() => openAddEventModal()}>
                <Plus aria-hidden className="size-4" />
                Add your first task
              </Button>
            }
          />
        ) : (
          <div className="py-2">
            {renderSection(null)}
            {sections.map((section) => renderSection(section))}
            <div className="border-t border-subtle px-4 py-4">
              {isAddingSection ? (
                <div className="flex items-center gap-2">
                  <Input
                    size="sm"
                    value={newSectionTitle}
                    aria-label="New section name"
                    onChange={(e) => setNewSectionTitle(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') handleAddSection();
                      if (e.key === 'Escape') {
                        setIsAddingSection(false);
                        setNewSectionTitle('');
                      }
                    }}
                    placeholder="Section name..."
                    wrapperClassName="flex-1"
                    autoFocus
                  />
                  <Button size="sm" onClick={handleAddSection}>
                    Add
                  </Button>
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => {
                      setIsAddingSection(false);
                      setNewSectionTitle('');
                    }}
                  >
                    Cancel
                  </Button>
                </div>
              ) : (
                <Button
                  variant="ghost"
                  size="sm"
                  className="text-secondary"
                  onClick={() => setIsAddingSection(true)}
                >
                  <Plus aria-hidden className="size-4" />
                  Add section
                </Button>
              )}
            </div>
          </div>
        )}
      </div>

      <ConfirmDialog
        open={Boolean(deletingSection)}
        onOpenChange={(open) => {
          if (!open) setDeletingSection(null);
        }}
        tone="danger"
        title="Delete Section"
        description={`Are you sure you want to delete "${deletingSection?.title}"? Tasks in this section will be moved to Unsectioned.`}
        confirmLabel="Delete"
        cancelLabel="Cancel"
        onConfirm={handleConfirmDeleteSection}
      />
    </div>
  );
}
