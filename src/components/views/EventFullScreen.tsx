"use client";

import dynamic from "next/dynamic";
import { useState, useRef, useEffect, useCallback } from "react";
import { Calendar, Clock, ListChecks, AlertCircle, Trash2, MoreVertical, X, CheckCircle2, RotateCcw, ChevronRight, Plus } from "lucide-react";
import { useUI } from "@/contexts/UIContext";
import { useTimeline } from "@/contexts/TimelineContext";
import { Button } from "@/components/Button";
import { EditorLoadingSkeleton } from "@/components/LoadingState";
import { MilestoneSidebar } from "@/components/MilestoneSidebar";
import { goalsApi, milestonesApi, syncApi, ApiError } from "@/lib/api";
import { ConfirmDialog } from "@/components/modals/ConfirmDialog";
import { Goal, Milestone, GoalStatus } from "@/types/goals";

const MarkdownEditor = dynamic(
  () => import("@/components/MarkdownEditor").then((module) => module.MarkdownEditor),
  {
    loading: () => <EditorLoadingSkeleton />,
  }
);

// Google Calendar icon component
function GoogleCalendarIcon({ size = 16 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
      <path d="M18 4H17V2H15V4H9V2H7V4H6C4.9 4 4 4.9 4 6V20C4 21.1 4.9 22 6 22H18C19.1 22 20 21.1 20 20V6C20 4.9 19.1 4 18 4ZM18 20H6V9H18V20ZM18 7H6V6H18V7Z" fill="currentColor"/>
      <path d="M8 11H10V13H8V11Z" fill="#4285F4"/>
      <path d="M11 11H13V13H11V11Z" fill="#EA4335"/>
      <path d="M14 11H16V13H14V11Z" fill="#FBBC05"/>
      <path d="M8 14H10V16H8V14Z" fill="#34A853"/>
      <path d="M11 14H13V16H11V14Z" fill="#4285F4"/>
      <path d="M14 14H16V16H14V14Z" fill="#EA4335"/>
    </svg>
  );
}

export function EventFullScreen() {
  const { viewingEventId, viewingEventType, closeEventFullScreen, openEventFullScreen } = useUI();
  const { goals, milestones, getGoalById, getMilestonesByGoalId, refreshData } = useTimeline();
  
  const event = viewingEventId 
    ? (viewingEventType === 'milestone' 
        ? milestones.find(m => m.id === viewingEventId) 
        : getGoalById(viewingEventId))
    : null;
  
  // Get parent goal for milestone breadcrumb
  const parentGoalForBreadcrumb = viewingEventType === 'milestone' && event 
    ? goals.find(g => g.id === (event as Milestone).taskId)
    : null;
  
  // Get milestones for current goal (when viewing a goal)
  const eventMilestones = viewingEventType === 'goal' && viewingEventId 
    ? getMilestonesByGoalId(viewingEventId)
    : [];
  
  const titleRef = useRef<HTMLTextAreaElement>(null);
  const moreMenuRef = useRef<HTMLDivElement>(null);
  
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [startDate, setStartDate] = useState<string>("");
  const [targetDate, setTargetDate] = useState<string>("");
  const [dependencyId, setDependencyId] = useState<string>("");
  const [goalId, setGoalId] = useState<string>("");
  const [status, setStatus] = useState<GoalStatus>("not-started");
  const [showStartPicker, setShowStartPicker] = useState(false);
  const [showTargetPicker, setShowTargetPicker] = useState(false);
  const [showDependencyPicker, setShowDependencyPicker] = useState(false);
  const [showMoreMenu, setShowMoreMenu] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState(false);
  const [isCompleting, setIsCompleting] = useState(false);
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false);
  const [hasInitialized, setHasInitialized] = useState(false);
  const [syncToGoogle, setSyncToGoogle] = useState(false);
  const [isSyncingToGoogle, setIsSyncingToGoogle] = useState(false);
  const saveTimeoutRef = useRef<NodeJS.Timeout | null>(null);

  // Milestone creation state (for goals without milestones)
  const [showMilestoneForm, setShowMilestoneForm] = useState(false);
  const [newMilestoneTitle, setNewMilestoneTitle] = useState("");
  const [newMilestoneDate, setNewMilestoneDate] = useState("");
  const [isCreatingMilestone, setIsCreatingMilestone] = useState(false);

  const isGoal = viewingEventType === 'goal';
  const isMilestone = viewingEventType === 'milestone';

  // Populate form when event changes
  useEffect(() => {
    if (event) {
      setTitle(event.title);
      setDescription(event.description || "");
      
      if (isGoal && 'startDate' in event) {
        setStartDate(event.startDate.split('T')[0]);
        setTargetDate(event.targetDate.split('T')[0]);
        setDependencyId(event.dependencies?.[0] || "");
        setStatus(event.status || 'not-started');
        setSyncToGoogle(event.googleCalendarSync || false);
      } else if (isMilestone && 'dueDate' in event) {
        setTargetDate(event.dueDate.split('T')[0]);
        setGoalId(event.taskId);
        setStatus(event.completed ? 'completed' : 'not-started');
      }
      
      setShowStartPicker(false);
      setShowTargetPicker(false);
      setShowDependencyPicker(false);
      setShowMilestoneForm(false);
      setNewMilestoneTitle("");
      setNewMilestoneDate("");
      setError(null);
      setShowDeleteConfirm(false);
      setHasInitialized(true);
    }
  }, [event, isGoal, isMilestone]);

  // Reset initialized flag when viewing a different event
  useEffect(() => {
    setHasInitialized(false);
  }, [viewingEventId]);

  // Auto-save function
  const saveChanges = useCallback(async () => {
    if (!viewingEventId || !event || !title.trim()) return;

    setError(null);
    setIsSaving(true);

    try {
      if (isGoal) {
        const payload = {
          title: title.trim(),
          description: description.trim(),
          startDate: startDate ? new Date(startDate).toISOString() : (event as Goal).startDate,
          targetDate: targetDate ? new Date(targetDate).toISOString() : (event as Goal).targetDate,
          dependencies: dependencyId ? [dependencyId] : [],
          tags: [],
          googleCalendarSync: syncToGoogle,
        };
        await goalsApi.update(viewingEventId, payload);
        
        // If sync is enabled, push to Google Calendar
        if (syncToGoogle) {
          setIsSyncingToGoogle(true);
          try {
            await syncApi.pushToGoogle([viewingEventId]);
          } catch (syncErr) {
            console.error('Failed to sync to Google Calendar:', syncErr);
            // Don't fail the whole operation if sync fails
          } finally {
            setIsSyncingToGoogle(false);
          }
        }
      } else if (isMilestone) {
        const payload = {
          goalId: goalId,
          title: title.trim(),
          description: description.trim(),
          dueDate: targetDate ? new Date(targetDate).toISOString() : (event as Milestone).dueDate,
          status: status,
        };
        await milestonesApi.update(viewingEventId, payload);
      }
      await refreshData();
    } catch (err) {
      if (err instanceof ApiError) {
        setError(err.message);
      } else if (err instanceof Error) {
        setError(err.message);
      } else {
        setError('Failed to save changes.');
      }
      console.error('Error saving event:', err);
    } finally {
      setIsSaving(false);
    }
  }, [viewingEventId, event, title, description, startDate, targetDate, dependencyId, goalId, status, syncToGoogle, isGoal, isMilestone, refreshData]);

  // Debounced auto-save when fields change
  useEffect(() => {
    if (!hasInitialized) return;

    if (saveTimeoutRef.current) {
      clearTimeout(saveTimeoutRef.current);
    }

    saveTimeoutRef.current = setTimeout(() => {
      saveChanges();
    }, 800);

    return () => {
      if (saveTimeoutRef.current) {
        clearTimeout(saveTimeoutRef.current);
      }
    };
  }, [title, description, startDate, targetDate, dependencyId, goalId, status, syncToGoogle, hasInitialized, saveChanges]);

  // Auto-resize title textarea
  useEffect(() => {
    if (titleRef.current) {
      titleRef.current.style.height = 'auto';
      titleRef.current.style.height = `${titleRef.current.scrollHeight}px`;
    }
  }, [title]);

  // Close more menu on click outside
  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (moreMenuRef.current && !moreMenuRef.current.contains(e.target as Node)) {
        setShowMoreMenu(false);
      }
    };
    if (showMoreMenu) {
      document.addEventListener('mousedown', handleClickOutside);
    }
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, [showMoreMenu]);

  if (!viewingEventId || !event) return null;

  const formatDate = (dateStr: string) => {
    if (!dateStr) return null;
    const date = new Date(dateStr);
    return date.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
  };

  const handleDelete = async () => {
    if (!viewingEventId) return;
    
    setError(null);
    
    try {
      if (isGoal) {
        await goalsApi.delete(viewingEventId);
      } else if (isMilestone) {
        await milestonesApi.delete(viewingEventId);
      }
      await refreshData();
      setShowDeleteConfirm(false);
      closeEventFullScreen();
    } catch (err) {
      if (err instanceof ApiError) {
        setError(err.message);
      } else if (err instanceof Error) {
        setError(err.message);
      } else {
        setError('Failed to delete event. Please try again.');
      }
      console.error('Error deleting event:', err);
      setShowDeleteConfirm(false);
    }
  };

  // Check completion status - handle both Goal (status field) and Milestone (completed boolean)
  const isCompleted = event 
    ? ('completed' in event ? event.completed : event.status === 'completed')
    : false;

  const handleCompletionToggle = async () => {
    if (!viewingEventId || !event) return;

    setError(null);
    setIsCompleting(true);

    try {
      if (isGoal) {
        if (isCompleted) {
          await goalsApi.update(viewingEventId, {
            status: 'in-progress',
            actualEndDate: null,
          });
        } else {
          await goalsApi.update(viewingEventId, {
            status: 'completed',
            actualEndDate: new Date().toISOString(),
          });
        }
        
        // If synced to Google and completing, remove from calendar
        // If synced to Google and restoring, re-add to calendar
        if (syncToGoogle) {
          try {
            await syncApi.pushToGoogle([viewingEventId]);
          } catch (syncErr) {
            console.error('Failed to sync completion status to Google Calendar:', syncErr);
          }
        }
      } else if (isMilestone) {
        if (isCompleted) {
          await milestonesApi.update(viewingEventId, {
            completed: false,
            completedDate: null,
          });
        } else {
          await milestonesApi.update(viewingEventId, {
            completed: true,
            completedDate: new Date().toISOString(),
          });
        }
      }
      await refreshData();
    } catch (err) {
      if (err instanceof ApiError) {
        setError(err.message);
      } else if (err instanceof Error) {
        setError(err.message);
      } else {
        setError('Failed to update completion status.');
      }
      console.error('Error updating completion status:', err);
    } finally {
      setIsCompleting(false);
    }
  };

  // Handler for clicking a milestone in the sidebar
  const handleMilestoneClick = (milestone: Milestone) => {
    openEventFullScreen(milestone.id, 'milestone', viewingEventId!);
  };

  // Handler for creating a new milestone
  const handleCreateMilestone = async () => {
    if (!newMilestoneTitle.trim()) {
      setError("Please enter a milestone title");
      return;
    }

    if (!newMilestoneDate) {
      setError("Please select a due date");
      return;
    }

    if (!viewingEventId) return;

    setError(null);
    setIsCreatingMilestone(true);

    try {
      await milestonesApi.create({
        taskId: viewingEventId,
        title: newMilestoneTitle.trim(),
        description: "",
        dueDate: new Date(newMilestoneDate).toISOString(),
        completed: false,
        order: 0,
      });

      setNewMilestoneTitle("");
      setNewMilestoneDate("");
      setShowMilestoneForm(false);
      await refreshData();
    } catch (err) {
      if (err instanceof ApiError) {
        setError(err.message);
      } else if (err instanceof Error) {
        setError(err.message);
      } else {
        setError("Failed to create milestone");
      }
      console.error('Error creating milestone:', err);
    } finally {
      setIsCreatingMilestone(false);
    }
  };

  // Filter out current event from dependency options
  const availableDependencies = isGoal ? goals.filter(g => g.id !== viewingEventId) : [];
  const dependencyGoal = dependencyId ? goals.find(g => g.id === dependencyId) : null;

  return (
    <div 
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-0 md:p-4"
      onClick={(e) => {
        if (e.target === e.currentTarget) closeEventFullScreen();
      }}
    >
      <div className={`w-full h-full md:h-[90vh] md:min-h-[460px] flex flex-col bg-[var(--theme-elevation-low)] md:rounded-xl md:shadow-2xl overflow-hidden ${isGoal && eventMilestones.length > 0 ? 'md:w-[1200px]' : 'md:w-[800px]'} md:max-w-[calc(100%-2rem)]`}>
        {/* Header */}
        <div className="flex items-center justify-between border-b border-[var(--theme-border-neutral-default)] px-4 sm:px-6 py-3 sm:py-4 flex-shrink-0">
          {/* Left side - Breadcrumb for milestones */}
          <div className="flex items-center gap-2 min-w-0 flex-1">
            {isMilestone && parentGoalForBreadcrumb && (
              <div className="flex items-center gap-1.5 text-sm min-w-0">
                <button
                  type="button"
                  onClick={() => {
                    // Navigate to parent event
                    openEventFullScreen(parentGoalForBreadcrumb.id, 'goal');
                  }}
                  className="text-[var(--theme-text-low)] hover:text-[var(--theme-text-default)] transition-colors truncate max-w-[200px]"
                >
                  {parentGoalForBreadcrumb.title}
                </button>
                <ChevronRight size={14} className="text-[var(--theme-text-low)] flex-shrink-0" />
                <span className="text-[var(--theme-text-default)] font-medium truncate">
                  {title || 'Milestone'}
                </span>
              </div>
            )}
          </div>

          {/* Right side - Actions */}
          <div className="flex items-center gap-2 sm:gap-3 flex-shrink-0">
            {isSaving && (
              <span className="text-xs text-[var(--theme-text-low)]">Saving...</span>
            )}
            <Button
              htmlType="button"
              variant={isCompleted ? 'secondary' : 'primary'}
              size="small"
              onClick={handleCompletionToggle}
              disabled={isCompleting}
              className="px-3"
              icon={isCompleted ? <RotateCcw size={14} /> : <CheckCircle2 size={14} />}
            >
              {isCompleting ? 'Updating...' : isCompleted ? 'Restore' : 'Mark Completed'}
            </Button>
            <div className="relative" ref={moreMenuRef}>
              <Button
                kind="icon-button"
                htmlType="button"
                variant="text-subtle"
                size="small"
                onClick={() => setShowMoreMenu(!showMoreMenu)}
                className={`transition-colors active:!bg-[var(--theme-background-neutral-pressed)] ${showMoreMenu ? 'bg-[var(--theme-background-neutral-pressed)] border border-[var(--theme-border-neutral-default)]' : 'hover:bg-[var(--theme-background-neutral-hover)]'}`}
                icon={<MoreVertical size={20} className="text-[var(--theme-text-default)]" />}
                aria-label="More options"
              />
              {showMoreMenu && (
                <div className="absolute right-0 top-full mt-1 px-1 py-1 bg-[var(--theme-elevation-low)] border border-[var(--theme-border-neutral-default)] rounded-lg shadow-lg z-10 min-w-[140px]">
                  <button
                    type="button"
                    onClick={() => {
                      setShowMoreMenu(false);
                      setShowDeleteConfirm(true);
                    }}
                    className="w-full flex items-center gap-2 px-3 py-2 text-sm text-[var(--theme-text-danger)] hover:bg-[var(--theme-background-danger-default)] rounded transition-colors"
                  >
                    <Trash2 size={16} />
                    Delete
                  </button>
                </div>
              )}
            </div>
            <Button
              kind="icon-button"
              size="small"
              variant="text-subtle"
              htmlType="button"
              onClick={closeEventFullScreen}
              className="hover:bg-[var(--theme-background-neutral-hover)] transition-colors"
              icon={<X size={20} className="text-[var(--theme-text-default)]" />}
              aria-label="Close"
            />
          </div>
        </div>
        
        {/* Content - Two column layout for goals, single column for milestones */}
        <div className="flex-1 flex min-h-0 overflow-hidden">
          {/* Main content area */}
          <div className={`flex-1 overflow-auto min-h-0 ${isGoal ? 'border-r border-[var(--theme-border-neutral-default)]' : ''}`}>
            <div className="px-4 sm:px-6 py-6 sm:py-8">
              {/* Error message */}
              {error && (
                <div className="flex items-start gap-2 p-3 mb-6 bg-[var(--theme-background-danger-default)] border border-[var(--theme-border-danger)] rounded-lg">
                  <AlertCircle className="text-[var(--theme-icon-danger)] flex-shrink-0 mt-0.5" size={16} />
                  <p className="text-[var(--theme-text-danger)] text-sm">{error}</p>
                </div>
              )}
              
              {/* Title input */}
              <div className="mb-4 sm:mb-6">
                <textarea
                  ref={titleRef}
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder={isMilestone ? "Milestone name" : "Event name"}
                  rows={1}
                  className="w-full bg-transparent text-2xl sm:text-3xl font-semibold text-[var(--theme-text-default)] placeholder:text-[var(--theme-text-low)] resize-none outline-none border-none leading-relaxed overflow-hidden"
                  style={{ minHeight: '40px' }}
                />
              </div>
              
              {/* Metadata pills */}
              <div className="flex items-center gap-2 mb-6 sm:mb-8 flex-wrap">
                {/* Start date pill (goals only) */}
                {isGoal && (
                  <div className="relative">
                    <button
                      type="button"
                      onClick={() => {
                        setShowStartPicker(!showStartPicker);
                        setShowTargetPicker(false);
                        setShowDependencyPicker(false);
                      }}
                      className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-[var(--theme-border-neutral-default)] bg-[var(--theme-background-neutral-default)] hover:bg-[var(--theme-background-neutral-hover)] text-sm text-[var(--theme-text-default)] transition-colors"
                    >
                      <Calendar size={16} />
                      <span>{startDate ? formatDate(startDate) : 'Start'}</span>
                    </button>
                    {showStartPicker && (
                      <div className="absolute top-full left-0 mt-2 p-2 bg-[var(--theme-elevation-low)] border border-[var(--theme-border-neutral-default)] rounded-lg shadow-lg z-10">
                        <input
                          type="date"
                          value={startDate}
                          onChange={(e) => {
                            setStartDate(e.target.value);
                            setShowStartPicker(false);
                          }}
                          className="px-2 py-1 border border-[var(--theme-border-neutral-default)] rounded bg-[var(--theme-background-input-default)] text-[var(--theme-text-default)] text-sm"
                          autoFocus
                        />
                      </div>
                    )}
                  </div>
                )}
                
                {/* Target/Due date pill */}
                <div className="relative">
                  <button
                    type="button"
                    onClick={() => {
                      setShowTargetPicker(!showTargetPicker);
                      setShowStartPicker(false);
                      setShowDependencyPicker(false);
                    }}
                    className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-[var(--theme-border-neutral-default)] bg-[var(--theme-background-neutral-default)] hover:bg-[var(--theme-background-neutral-hover)] text-sm text-[var(--theme-text-default)] transition-colors"
                  >
                    <Clock size={16} />
                    <span>{targetDate ? formatDate(targetDate) : (isMilestone ? 'Due Date' : 'Target')}</span>
                  </button>
                  {showTargetPicker && (
                    <div className="absolute top-full left-0 mt-2 p-2 bg-[var(--theme-elevation-low)] border border-[var(--theme-border-neutral-default)] rounded-lg shadow-lg z-10">
                      <input
                        type="date"
                        value={targetDate}
                        onChange={(e) => {
                          setTargetDate(e.target.value);
                          setShowTargetPicker(false);
                        }}
                        className="px-2 py-1 border border-[var(--theme-border-neutral-default)] rounded bg-[var(--theme-background-input-default)] text-[var(--theme-text-default)] text-sm"
                        autoFocus
                      />
                    </div>
                  )}
                </div>
                
                {/* Dependency pill (goals only) */}
                {isGoal && (
                  <div className="relative">
                    <button
                      type="button"
                      onClick={() => {
                        setShowDependencyPicker(!showDependencyPicker);
                        setShowStartPicker(false);
                        setShowTargetPicker(false);
                      }}
                      className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-[var(--theme-border-neutral-default)] bg-[var(--theme-background-neutral-default)] hover:bg-[var(--theme-background-neutral-hover)] text-sm text-[var(--theme-text-default)] transition-colors"
                    >
                      <ListChecks size={16} />
                      <span>{dependencyGoal ? dependencyGoal.title : 'Dependency'}</span>
                    </button>
                    {showDependencyPicker && (
                      <div className="absolute top-full left-0 mt-2 p-2 bg-[var(--theme-elevation-low)] border border-[var(--theme-border-neutral-default)] rounded-lg shadow-lg z-10 min-w-[200px] max-h-[200px] overflow-auto">
                        <button
                          type="button"
                          onClick={() => {
                            setDependencyId("");
                            setShowDependencyPicker(false);
                          }}
                          className="w-full text-left px-2 py-1.5 text-sm text-[var(--theme-text-low)] hover:bg-[var(--theme-background-neutral-hover)] rounded"
                        >
                          None
                        </button>
                        {availableDependencies.map((goal) => (
                          <button
                            key={goal.id}
                            type="button"
                            onClick={() => {
                              setDependencyId(goal.id);
                              setShowDependencyPicker(false);
                            }}
                            className="w-full text-left px-2 py-1.5 text-sm text-[var(--theme-text-default)] hover:bg-[var(--theme-background-neutral-hover)] rounded truncate"
                          >
                            {goal.title}
                          </button>
                        ))}
                        {availableDependencies.length === 0 && (
                          <p className="px-2 py-1.5 text-sm text-[var(--theme-text-low)]">
                            No other events
                          </p>
                        )}
                      </div>
                    )}
                  </div>
                )}

                {/* Google Calendar Sync Toggle (goals only) */}
                {isGoal && (
                  <button
                    type="button"
                    onClick={() => setSyncToGoogle(!syncToGoogle)}
                    disabled={isSyncingToGoogle}
                    className={`flex items-center gap-1.5 px-3 py-1.5 rounded-xl border text-sm transition-colors ${
                      syncToGoogle 
                        ? 'border-[var(--theme-border-brand)] bg-[var(--theme-background-brand-default)] text-[var(--theme-text-brand)]' 
                        : 'border-[var(--theme-border-neutral-default)] bg-[var(--theme-background-neutral-default)] hover:bg-[var(--theme-background-neutral-hover)] text-[var(--theme-text-default)]'
                    } ${isSyncingToGoogle ? 'opacity-50 cursor-not-allowed' : ''}`}
                  >
                    <GoogleCalendarIcon size={16} />
                    <span>{isSyncingToGoogle ? 'Syncing...' : syncToGoogle ? 'Synced to Google' : 'Sync to Google'}</span>
                  </button>
                )}

                {/* Add milestone button (goals only, when no milestones exist) */}
                {isGoal && eventMilestones.length === 0 && (
                  <div className="relative">
                    <button
                      type="button"
                      onClick={() => {
                        setShowMilestoneForm(!showMilestoneForm);
                        setShowStartPicker(false);
                        setShowTargetPicker(false);
                        setShowDependencyPicker(false);
                      }}
                      className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-[var(--theme-border-neutral-default)] bg-[var(--theme-background-neutral-default)] hover:bg-[var(--theme-background-neutral-hover)] text-sm text-[var(--theme-text-default)] transition-colors"
                    >
                      <Plus size={16} />
                      <span>Add milestone</span>
                    </button>
                    {showMilestoneForm && (
                      <div className="absolute top-full left-0 mt-2 p-3 bg-[var(--theme-elevation-low)] border border-[var(--theme-border-neutral-default)] rounded-lg shadow-lg z-10 min-w-[250px]">
                        <div className="space-y-3">
                          <input
                            type="text"
                            value={newMilestoneTitle}
                            onChange={(e) => setNewMilestoneTitle(e.target.value)}
                            placeholder="Milestone title"
                            className="w-full px-3 py-2 text-sm bg-[var(--theme-background-input-default)] border border-[var(--theme-border-neutral-default)] rounded text-[var(--theme-text-default)] placeholder:text-[var(--theme-text-low)] focus:outline-none focus:border-[var(--theme-border-neutral-high)]"
                            autoFocus
                            onKeyDown={(e) => {
                              if (e.key === "Enter" && !e.shiftKey) {
                                e.preventDefault();
                                handleCreateMilestone();
                              }
                              if (e.key === "Escape") {
                                setShowMilestoneForm(false);
                                setNewMilestoneTitle("");
                                setNewMilestoneDate("");
                              }
                            }}
                          />
                          <input
                            type="date"
                            value={newMilestoneDate}
                            onChange={(e) => setNewMilestoneDate(e.target.value)}
                            className="w-full px-3 py-2 text-sm bg-[var(--theme-background-input-default)] border border-[var(--theme-border-neutral-default)] rounded text-[var(--theme-text-default)] focus:outline-none focus:border-[var(--theme-border-neutral-high)]"
                          />
                          <div className="flex items-center gap-2">
                            <button
                              type="button"
                              onClick={handleCreateMilestone}
                              disabled={isCreatingMilestone}
                              className="flex-1 px-3 py-1.5 bg-[var(--theme-background-primary-default)] hover:bg-[var(--theme-background-primary-hover)] text-[var(--theme-text-primary)] rounded text-sm font-medium transition-colors disabled:opacity-50"
                            >
                              {isCreatingMilestone ? "Adding..." : "Add"}
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                setShowMilestoneForm(false);
                                setNewMilestoneTitle("");
                                setNewMilestoneDate("");
                              }}
                              className="px-3 py-1.5 text-sm text-[var(--theme-text-low)] hover:text-[var(--theme-text-default)] transition-colors"
                            >
                              Cancel
                            </button>
                          </div>
                        </div>
                      </div>
                    )}
                  </div>
                )}
              </div>
              
              {/* Description input */}
              <div className="min-h-[200px] sm:min-h-[300px]">
                <MarkdownEditor
                  value={description}
                  onChange={setDescription}
                  placeholder="Add a description..."
                />
              </div>
            </div>
          </div>

          {/* Right sidebar - Milestones (only for goals with milestones) */}
          {isGoal && viewingEventId && eventMilestones.length > 0 && (
            <div className="flex-shrink-0 bg-[var(--theme-elevation-base)] hidden md:flex">
              <MilestoneSidebar
                goalId={viewingEventId}
                milestones={eventMilestones}
                onMilestoneClick={handleMilestoneClick}
                onMilestoneCreated={refreshData}
              />
            </div>
          )}
        </div>
      </div>
      
      <ConfirmDialog
        isOpen={showDeleteConfirm}
        title={`Delete ${isMilestone ? 'Milestone' : 'Event'}`}
        message={`Are you sure you want to delete "${event?.title}"? This action cannot be undone.`}
        confirmLabel="Delete"
        cancelLabel="Cancel"
        onConfirm={handleDelete}
        onCancel={() => setShowDeleteConfirm(false)}
        variant="danger"
      />
    </div>
  );
}
