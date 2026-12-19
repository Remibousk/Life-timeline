'use client';

import { useTimeline } from '@/contexts/TimelineContext';
import { useUI } from '@/contexts/UIContext';
import { useView } from '@/contexts/ViewContext';
import { Task, Section } from '@/types/goals';
import {
  Plus,
  ChevronDown,
  ChevronRight,
  Lock,
  Calendar,
  Check,
  Pencil,
  Trash2,
} from 'lucide-react';
import { Button } from '@/components/Button';
import { ConfirmDialog } from '@/components/modals/ConfirmDialog';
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

  const toggleTaskExpand = (taskId: string) => {
    setExpandedTasks((prev) => {
      const next = new Set(prev);
      if (next.has(taskId)) next.delete(taskId);
      else next.add(taskId);
      return next;
    });
  };

  const handleTaskComplete = useCallback(
    async (e: React.MouseEvent, taskId: string) => {
      e.stopPropagation();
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
    async (e: React.MouseEvent, subtaskId: string) => {
      e.stopPropagation();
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
        onClick={() => openEventFullScreen(subtask.id, parentId)}
        className="flex items-center gap-3 px-4 py-2 hover:bg-[var(--theme-background-neutral-hover)] cursor-pointer transition-colors"
      >
        <button
          type="button"
          onClick={(e) => handleSubtaskComplete(e, subtask.id)}
          aria-label={subtask.completed ? 'Mark milestone incomplete' : 'Mark milestone complete'}
          className={`flex-shrink-0 w-4 h-4 rounded border-2 flex items-center justify-center transition-all ${
            subtask.completed
              ? 'bg-green-500 border-green-500'
              : 'border-[var(--theme-border-neutral-default)] hover:border-[var(--theme-border-neutral-high)]'
          }`}
        >
          {subtask.completed && <Check size={10} className="text-white" />}
        </button>
        <span
          className={`text-sm text-[var(--theme-text-default)] ${
            subtask.completed ? 'line-through text-[var(--theme-text-low)]' : ''
          }`}
        >
          {subtask.title}
        </span>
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
    const isCompleting = completingTasks.has(task.id);
    const dueDate = formatRelativeDueDate(task.targetDate);
    const overdue = isDateOverdue(task.targetDate);

    return (
      <div key={task.id}>
        <div
          onClick={() => handleTaskClick(task)}
          className={`group flex items-center gap-3 px-4 py-3 hover:bg-[var(--theme-background-neutral-hover)] cursor-pointer transition-all duration-200 ${
            isCompleting ? 'opacity-50' : ''
          } ${isBlocked ? 'opacity-60' : ''}`}
        >
          <button
            type="button"
            onClick={(e) => handleTaskComplete(e, task.id)}
            disabled={isBlocked}
            aria-label={isBlocked ? 'Task is blocked' : `Mark ${task.title} as complete`}
            className={`flex-shrink-0 w-5 h-5 rounded-full border-2 flex items-center justify-center transition-all ${
              isBlocked
                ? 'border-[var(--theme-border-neutral-low)] bg-[var(--theme-background-neutral-default)] cursor-not-allowed'
                : 'border-[var(--theme-border-neutral-default)] hover:border-[var(--theme-border-neutral-high)] hover:bg-[var(--theme-background-neutral-hover)]'
            } ${isCompleting ? 'bg-green-500 border-green-500' : ''}`}
            title={
              isBlocked
                ? `Blocked by: ${blockingTasks.map((t) => t.title).join(', ')}`
                : 'Mark as complete'
            }
          >
            {isCompleting && <Check size={12} className="text-white" />}
          </button>

          <div className="flex-1 min-w-0 flex items-center gap-3">
            <span
              className={`font-medium text-[var(--theme-text-default)] truncate ${
                isCompleting ? 'line-through' : ''
              }`}
            >
              {task.title}
            </span>
            {isBlocked && (
              <span
                className="flex items-center gap-1 text-xs text-[var(--theme-text-low)]"
                title={`Blocked by: ${blockingTasks.map((t) => t.title).join(', ')}`}
              >
                <Lock size={12} />
              </span>
            )}
          </div>

          <div className="flex items-center gap-3 flex-shrink-0">
            {dueDate && (
              <span
                className={`flex items-center gap-1 text-xs ${
                  overdue ? 'text-[var(--theme-text-danger)]' : 'text-[var(--theme-text-low)]'
                }`}
              >
                <Calendar size={12} />
                {dueDate}
              </span>
            )}
            {hasChildren && (
              <span className="text-xs text-[var(--theme-text-low)]">
                {completedChildren}/{totalChildren}
              </span>
            )}
            {hasChildren && (
              <button
                type="button"
                aria-label={isExpanded ? 'Collapse milestones' : 'Expand milestones'}
                onClick={(e) => {
                  e.stopPropagation();
                  toggleTaskExpand(task.id);
                }}
                className="p-1 rounded hover:bg-[var(--theme-background-neutral-pressed)] transition-colors"
              >
                {isExpanded ? (
                  <ChevronDown size={16} className="text-[var(--theme-text-low)]" />
                ) : (
                  <ChevronRight size={16} className="text-[var(--theme-text-low)]" />
                )}
              </button>
            )}
          </div>
        </div>

        {hasChildren && isExpanded && (
          <div className="pl-12 border-l-2 border-[var(--theme-border-neutral-low)] ml-6">
            {childTasks.map((child) => renderSubtaskRow(child, task.id))}
          </div>
        )}
      </div>
    );
  };

  const renderSection = (section: Section | null) => {
    const sectionId = section?.id || null;
    const sectionTasks = tasksBySection.get(sectionId) || [];
    const isCollapsed = section ? section.collapsed : false;
    const taskCount = sectionTasks.length;

    if (!section && taskCount === 0) return null;

    const isEditing = section !== null && editingSectionId === section.id;

    return (
      <div key={sectionId || 'unsectioned'} className="mb-4">
        {section && (
          <div className="group/section flex items-center gap-2 px-4 py-2 hover:bg-[var(--theme-background-neutral-hover)] transition-colors">
            <button
              type="button"
              onClick={() => toggleSection(section)}
              className="flex items-center gap-2 flex-1 min-w-0 text-left"
              aria-expanded={!isCollapsed}
            >
              {isCollapsed ? (
                <ChevronRight size={16} className="text-[var(--theme-text-low)] flex-shrink-0" />
              ) : (
                <ChevronDown size={16} className="text-[var(--theme-text-low)] flex-shrink-0" />
              )}
              {isEditing ? (
                <input
                  type="text"
                  value={editingSectionTitle}
                  onClick={(e) => e.stopPropagation()}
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
                  className="flex-1 px-2 py-0.5 text-sm font-semibold rounded border border-[var(--theme-border-brand)] bg-[var(--theme-background-input-default)] text-[var(--theme-text-default)] focus:outline-none"
                />
              ) : (
                <span className="font-semibold text-[var(--theme-text-default)] truncate">
                  {section.title}
                </span>
              )}
            </button>

            <div className="flex items-center gap-1 opacity-0 group-hover/section:opacity-100 transition-opacity">
              <button
                type="button"
                aria-label={`Rename section ${section.title}`}
                onClick={() => {
                  setEditingSectionId(section.id);
                  setEditingSectionTitle(section.title);
                }}
                className="p-1 rounded hover:bg-[var(--theme-background-neutral-pressed)] text-[var(--theme-text-low)] hover:text-[var(--theme-text-default)]"
              >
                <Pencil size={13} />
              </button>
              <button
                type="button"
                aria-label={`Delete section ${section.title}`}
                onClick={() => setDeletingSection(section)}
                className="p-1 rounded hover:bg-[var(--theme-background-danger-default)] text-[var(--theme-text-low)] hover:text-[var(--theme-text-danger)]"
              >
                <Trash2 size={13} />
              </button>
            </div>
            <span className="text-xs text-[var(--theme-text-low)] ml-1">{taskCount}</span>
          </div>
        )}

        {!isCollapsed && (
          <div className="divide-y divide-[var(--theme-border-neutral-low)]">
            {sectionTasks.map((task) => renderTaskRow(task))}
            <div className="px-4 py-2">
              <Button
                onClick={() => openAddEventModal(sectionId, true)}
                variant="text-subtle"
                size="small"
                className="text-[var(--theme-text-low)] hover:text-[var(--theme-text-default)]"
                icon={<Plus size={16} />}
              >
                Add task
              </Button>
            </div>
          </div>
        )}
      </div>
    );
  };

  const totalTasks = filteredTasks.length;

  return (
    <div className="flex flex-col h-full bg-[var(--theme-elevation-default)]">
      <div className="px-6 py-4 border-b border-[var(--theme-border-neutral-default)]">
        <h1 className="text-xl font-semibold text-[var(--theme-text-default)]">Tasks</h1>
        <p className="text-sm text-[var(--theme-text-low)]">
          {totalTasks} task{totalTasks !== 1 ? 's' : ''}
        </p>
      </div>

      <div className="flex-1 overflow-auto">
        {totalTasks === 0 && sections.length === 0 ? (
          <div className="flex flex-col items-center justify-center h-64 text-[var(--theme-text-low)]">
            <p className="mb-4">No tasks yet</p>
            <Button
              onClick={() => openAddEventModal()}
              variant="secondary"
              size="small"
              icon={<Plus size={16} />}
            >
              Add your first task
            </Button>
          </div>
        ) : (
          <div className="py-2">
            {renderSection(null)}
            {sections.map((section) => renderSection(section))}
            <div className="px-4 py-4 border-t border-[var(--theme-border-neutral-low)]">
              {isAddingSection ? (
                <div className="flex items-center gap-2">
                  <input
                    type="text"
                    value={newSectionTitle}
                    onChange={(e) => setNewSectionTitle(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') handleAddSection();
                      if (e.key === 'Escape') {
                        setIsAddingSection(false);
                        setNewSectionTitle('');
                      }
                    }}
                    placeholder="Section name..."
                    className="flex-1 px-3 py-1.5 text-sm border border-[var(--theme-border-neutral-default)] rounded-lg bg-[var(--theme-background-input-default)] text-[var(--theme-text-default)] placeholder:text-[var(--theme-text-low)] focus:outline-none focus:ring-2 focus:ring-[var(--theme-border-brand)]"
                    autoFocus
                  />
                  <Button onClick={handleAddSection} variant="primary" size="small">
                    Add
                  </Button>
                  <Button
                    onClick={() => {
                      setIsAddingSection(false);
                      setNewSectionTitle('');
                    }}
                    variant="text-subtle"
                    size="small"
                  >
                    Cancel
                  </Button>
                </div>
              ) : (
                <Button
                  onClick={() => setIsAddingSection(true)}
                  variant="text-subtle"
                  size="small"
                  className="text-[var(--theme-text-low)] hover:text-[var(--theme-text-default)]"
                  icon={<Plus size={16} />}
                >
                  Add section
                </Button>
              )}
            </div>
          </div>
        )}
      </div>

      <ConfirmDialog
        isOpen={Boolean(deletingSection)}
        title="Delete Section"
        message={`Are you sure you want to delete "${deletingSection?.title}"? Tasks in this section will be moved to Unsectioned.`}
        confirmLabel="Delete"
        cancelLabel="Cancel"
        onConfirm={handleConfirmDeleteSection}
        onCancel={() => setDeletingSection(null)}
        variant="danger"
      />
    </div>
  );
}
