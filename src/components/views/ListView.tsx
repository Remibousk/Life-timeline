'use client';

import { useTimeline } from '@/contexts/TimelineContext';
import { useUI } from '@/contexts/UIContext';
import { useView } from '@/contexts/ViewContext';
import { Task, Subtask, Section } from '@/types/goals';
import { Plus, ChevronDown, ChevronRight, Lock, Calendar, Check } from 'lucide-react';
import { Button } from '@/components/Button';
import { useState, useMemo, useCallback } from 'react';
import { sectionsApi } from '@/lib/api';

export function ListView() {
  const { 
    getTasks, 
    getSections, 
    getSubtasksByTaskId,
    isTaskBlocked, 
    getBlockingTasks,
    toggleTaskComplete,
    toggleSubtaskComplete,
    refreshData 
  } = useTimeline();
  const { openAddEventModal, openEventFullScreen, selectGoal } = useUI();
  const { filters } = useView();
  
  const [collapsedSections, setCollapsedSections] = useState<Set<string>>(new Set());
  const [expandedTasks, setExpandedTasks] = useState<Set<string>>(new Set());
  const [completingTasks, setCompletingTasks] = useState<Set<string>>(new Set());
  const [isAddingSection, setIsAddingSection] = useState(false);
  const [newSectionTitle, setNewSectionTitle] = useState('');
  
  const tasks = getTasks();
  const sections = getSections();
  
  // Apply filters
  const filteredTasks = useMemo(() => {
    return tasks.filter(task => {
      // Don't show completed tasks in main list
      if (task.completed) return false;
      
      if (filters.searchQuery && !task.title.toLowerCase().includes(filters.searchQuery.toLowerCase())) {
        return false;
      }
      return true;
    });
  }, [tasks, filters]);
  
  // Group tasks by section
  const tasksBySection = useMemo(() => {
    const grouped = new Map<string | null, Task[]>();
    
    // Initialize with null section (unsectioned tasks)
    grouped.set(null, []);
    
    // Initialize with all sections
    sections.forEach(section => {
      grouped.set(section.id, []);
    });
    
    // Group tasks
    filteredTasks.forEach(task => {
      const sectionId = task.sectionId || null;
      const existing = grouped.get(sectionId) || [];
      existing.push(task);
      grouped.set(sectionId, existing);
    });
    
    // Sort tasks within each section by order
    grouped.forEach((tasks, key) => {
      grouped.set(key, tasks.sort((a, b) => a.order - b.order));
    });
    
    return grouped;
  }, [filteredTasks, sections]);
  
  const toggleSection = (sectionId: string) => {
    setCollapsedSections(prev => {
      const next = new Set(prev);
      if (next.has(sectionId)) {
        next.delete(sectionId);
      } else {
        next.add(sectionId);
      }
      return next;
    });
  };
  
  const toggleTaskExpand = (taskId: string) => {
    setExpandedTasks(prev => {
      const next = new Set(prev);
      if (next.has(taskId)) {
        next.delete(taskId);
      } else {
        next.add(taskId);
      }
      return next;
    });
  };
  
  const handleTaskComplete = useCallback(async (e: React.MouseEvent, taskId: string) => {
    e.stopPropagation();
    
    // Check if task is blocked
    if (isTaskBlocked(taskId)) {
      return;
    }
    
    setCompletingTasks(prev => new Set(prev).add(taskId));
    
    try {
      await toggleTaskComplete(taskId);
      // Wait for animation before removing from completing state
      setTimeout(() => {
        setCompletingTasks(prev => {
          const next = new Set(prev);
          next.delete(taskId);
          return next;
        });
      }, 500);
    } catch (error) {
      setCompletingTasks(prev => {
        const next = new Set(prev);
        next.delete(taskId);
        return next;
      });
    }
  }, [isTaskBlocked, toggleTaskComplete]);
  
  const handleSubtaskComplete = useCallback(async (e: React.MouseEvent, subtaskId: string) => {
    e.stopPropagation();
    try {
      await toggleSubtaskComplete(subtaskId);
    } catch (error) {
      console.error('Failed to toggle subtask:', error);
    }
  }, [toggleSubtaskComplete]);
  
  const handleTaskClick = (task: Task) => {
    selectGoal(task.id);
    openEventFullScreen(task.id);
  };
  
  const handleAddSection = async () => {
    if (!newSectionTitle.trim()) return;
    
    try {
      await sectionsApi.create({
        title: newSectionTitle.trim(),
        order: sections.length,
        collapsed: false,
      });
      await refreshData();
      setNewSectionTitle('');
      setIsAddingSection(false);
    } catch (error) {
      console.error('Failed to create section:', error);
    }
  };
  
  const formatDate = (dateString: string | null | undefined) => {
    if (!dateString) return null;
    const date = new Date(dateString);
    const today = new Date();
    const tomorrow = new Date(today);
    tomorrow.setDate(tomorrow.getDate() + 1);
    
    if (date.toDateString() === today.toDateString()) {
      return 'Today';
    }
    if (date.toDateString() === tomorrow.toDateString()) {
      return 'Tomorrow';
    }
    
    return date.toLocaleDateString('en-US', {
      month: 'short',
      day: 'numeric',
    });
  };
  
  const isOverdue = (dateString: string | null | undefined) => {
    if (!dateString) return false;
    const date = new Date(dateString);
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    return date < today;
  };

  // Render a single task row
  const renderTaskRow = (task: Task) => {
    const subtasks = getSubtasksByTaskId(task.id);
    const completedSubtasks = subtasks.filter(s => s.completed).length;
    const totalSubtasks = subtasks.length;
    const hasSubtasks = totalSubtasks > 0;
    const isExpanded = expandedTasks.has(task.id);
    const isBlocked = isTaskBlocked(task.id);
    const blockingTasks = getBlockingTasks(task.id);
    const isCompleting = completingTasks.has(task.id);
    const dueDate = formatDate(task.targetDate);
    const overdue = isOverdue(task.targetDate);
    
    return (
      <div key={task.id}>
        {/* Task row */}
        <div
          onClick={() => handleTaskClick(task)}
          className={`
            group flex items-center gap-3 px-4 py-3 
            hover:bg-[var(--theme-background-neutral-hover)] 
            cursor-pointer transition-all duration-200
            ${isCompleting ? 'opacity-50' : ''}
            ${isBlocked ? 'opacity-60' : ''}
          `}
        >
          {/* Checkbox */}
          <button
            onClick={(e) => handleTaskComplete(e, task.id)}
            disabled={isBlocked}
            className={`
              flex-shrink-0 w-5 h-5 rounded-full border-2 
              flex items-center justify-center transition-all
              ${isBlocked 
                ? 'border-[var(--theme-border-neutral-low)] bg-[var(--theme-background-neutral-default)] cursor-not-allowed' 
                : 'border-[var(--theme-border-neutral-default)] hover:border-[var(--theme-border-neutral-high)] hover:bg-[var(--theme-background-neutral-hover)]'
              }
              ${isCompleting ? 'bg-green-500 border-green-500' : ''}
            `}
            title={isBlocked ? `Blocked by: ${blockingTasks.map(t => t.title).join(', ')}` : 'Mark as complete'}
          >
            {isCompleting && <Check size={12} className="text-white" />}
          </button>
          
          {/* Task content */}
          <div className="flex-1 min-w-0 flex items-center gap-3">
            {/* Title */}
            <span className={`
              font-medium text-[var(--theme-text-default)] truncate
              ${isCompleting ? 'line-through' : ''}
            `}>
              {task.title}
            </span>
            
            {/* Blocked indicator */}
            {isBlocked && (
              <span 
                className="flex items-center gap-1 text-xs text-[var(--theme-text-low)]"
                title={`Blocked by: ${blockingTasks.map(t => t.title).join(', ')}`}
              >
                <Lock size={12} />
              </span>
            )}
          </div>
          
          {/* Right side indicators */}
          <div className="flex items-center gap-3 flex-shrink-0">
            {/* Due date */}
            {dueDate && (
              <span className={`
                flex items-center gap-1 text-xs
                ${overdue ? 'text-red-500' : 'text-[var(--theme-text-low)]'}
              `}>
                <Calendar size={12} />
                {dueDate}
              </span>
            )}
            
            {/* Subtask progress */}
            {hasSubtasks && (
              <span className="text-xs text-[var(--theme-text-low)]">
                {completedSubtasks}/{totalSubtasks}
              </span>
            )}
            
            {/* Expand button for subtasks */}
            {hasSubtasks && (
              <button
                onClick={(e) => {
                  e.stopPropagation();
                  toggleTaskExpand(task.id);
                }}
                className="p-1 rounded hover:bg-[var(--theme-background-neutral-pressed)] transition-colors"
              >
                {isExpanded 
                  ? <ChevronDown size={16} className="text-[var(--theme-text-low)]" />
                  : <ChevronRight size={16} className="text-[var(--theme-text-low)]" />
                }
              </button>
            )}
          </div>
        </div>
        
        {/* Subtasks (expanded) */}
        {hasSubtasks && isExpanded && (
          <div className="pl-12 border-l-2 border-[var(--theme-border-neutral-low)] ml-6">
            {subtasks.map(subtask => renderSubtaskRow(subtask))}
          </div>
        )}
      </div>
    );
  };
  
  // Render a subtask row
  const renderSubtaskRow = (subtask: Subtask) => {
    return (
      <div
        key={subtask.id}
        className="flex items-center gap-3 px-4 py-2 hover:bg-[var(--theme-background-neutral-hover)] transition-colors"
      >
        {/* Checkbox */}
        <button
          onClick={(e) => handleSubtaskComplete(e, subtask.id)}
          className={`
            flex-shrink-0 w-4 h-4 rounded border-2 
            flex items-center justify-center transition-all
            ${subtask.completed 
              ? 'bg-green-500 border-green-500' 
              : 'border-[var(--theme-border-neutral-default)] hover:border-[var(--theme-border-neutral-high)]'
            }
          `}
        >
          {subtask.completed && <Check size={10} className="text-white" />}
        </button>
        
        {/* Title */}
        <span className={`
          text-sm text-[var(--theme-text-default)]
          ${subtask.completed ? 'line-through text-[var(--theme-text-low)]' : ''}
        `}>
          {subtask.title}
        </span>
      </div>
    );
  };
  
  // Render a section
  const renderSection = (section: Section | null) => {
    const sectionId = section?.id || null;
    const sectionTasks = tasksBySection.get(sectionId) || [];
    const isCollapsed = section ? collapsedSections.has(section.id) : false;
    const taskCount = sectionTasks.length;
    
    // Don't render empty unsectioned area if there are no unsectioned tasks
    if (!section && taskCount === 0) return null;
    
    return (
      <div key={sectionId || 'unsectioned'} className="mb-4">
        {/* Section header */}
        {section && (
          <button
            onClick={() => toggleSection(section.id)}
            className="w-full flex items-center gap-2 px-4 py-2 hover:bg-[var(--theme-background-neutral-hover)] transition-colors"
          >
            {isCollapsed 
              ? <ChevronRight size={16} className="text-[var(--theme-text-low)]" />
              : <ChevronDown size={16} className="text-[var(--theme-text-low)]" />
            }
            <span className="font-semibold text-[var(--theme-text-default)]">
              {section.title}
            </span>
            <span className="text-xs text-[var(--theme-text-low)] ml-auto">
              {taskCount}
            </span>
          </button>
        )}
        
        {/* Tasks in section */}
        {!isCollapsed && (
          <div className="divide-y divide-[var(--theme-border-neutral-low)]">
            {sectionTasks.map(task => renderTaskRow(task))}
            
            {/* Add task button */}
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
      {/* Header */}
      <div className="px-6 py-4 border-b border-[var(--theme-border-neutral-default)]">
        <h1 className="text-xl font-semibold text-[var(--theme-text-default)]">Tasks</h1>
        <p className="text-sm text-[var(--theme-text-low)]">
          {totalTasks} task{totalTasks !== 1 ? 's' : ''}
        </p>
      </div>
      
      {/* Task list */}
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
            {/* Unsectioned tasks first */}
            {renderSection(null)}
            
            {/* Sections */}
            {sections.map(section => renderSection(section))}
            
            {/* Add section button */}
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
                    className="flex-1 px-3 py-1.5 text-sm border border-[var(--theme-border-neutral-default)] rounded-lg bg-[var(--theme-background-input-default)] text-[var(--theme-text-default)] placeholder:text-[var(--theme-text-low)] focus:outline-none focus:ring-2 focus:ring-[var(--theme-border-focus)]"
                    autoFocus
                  />
                  <Button
                    onClick={handleAddSection}
                    variant="primary"
                    size="small"
                  >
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
    </div>
  );
}
