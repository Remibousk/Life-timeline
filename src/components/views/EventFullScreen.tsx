"use client";

import { useState, useRef, useEffect, useCallback } from "react";
import { Calendar, Clock, ListChecks, AlertCircle, Trash2, MoreVertical, X } from "lucide-react";
import { useUI } from "@/contexts/UIContext";
import { useTimeline } from "@/contexts/TimelineContext";
import { Button } from "@/components/Button";
import { MarkdownEditor } from "@/components/MarkdownEditor";
import { goalsApi, ApiError } from "@/lib/api";
import { ConfirmDialog } from "@/components/modals/ConfirmDialog";

export function EventFullScreen() {
  const { viewingEventId, closeEventFullScreen } = useUI();
  const { goals, getGoalById, refreshData } = useTimeline();
  
  const event = viewingEventId ? getGoalById(viewingEventId) : null;
  
  const titleRef = useRef<HTMLTextAreaElement>(null);
  const moreMenuRef = useRef<HTMLDivElement>(null);
  
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [startDate, setStartDate] = useState<string>("");
  const [targetDate, setTargetDate] = useState<string>("");
  const [dependencyId, setDependencyId] = useState<string>("");
  const [showStartPicker, setShowStartPicker] = useState(false);
  const [showTargetPicker, setShowTargetPicker] = useState(false);
  const [showDependencyPicker, setShowDependencyPicker] = useState(false);
  const [showMoreMenu, setShowMoreMenu] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState(false);
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false);
  const [hasInitialized, setHasInitialized] = useState(false);
  const saveTimeoutRef = useRef<NodeJS.Timeout | null>(null);

  // Populate form when event changes
  useEffect(() => {
    if (event) {
      setTitle(event.title);
      setDescription(event.description || "");
      setStartDate(event.startDate.split('T')[0]);
      setTargetDate(event.targetDate.split('T')[0]);
      setDependencyId(event.dependencies?.[0] || "");
      setShowStartPicker(false);
      setShowTargetPicker(false);
      setShowDependencyPicker(false);
      setError(null);
      setShowDeleteConfirm(false);
      setHasInitialized(true);
    }
  }, [event]);

  // Reset initialized flag when viewing a different event
  useEffect(() => {
    setHasInitialized(false);
  }, [viewingEventId]);

  // Auto-save function
  const saveChanges = useCallback(async () => {
    if (!viewingEventId || !event || !title.trim()) return;

    setError(null);
    setIsSaving(true);

    const payload = {
      title: title.trim(),
      description: description.trim(),
      startDate: startDate ? new Date(startDate).toISOString() : event.startDate,
      targetDate: targetDate ? new Date(targetDate).toISOString() : event.targetDate,
      dependencies: dependencyId ? [dependencyId] : [],
      tags: [],
    };

    try {
      await goalsApi.update(viewingEventId, payload);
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
  }, [viewingEventId, event, title, description, startDate, targetDate, dependencyId, refreshData]);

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
  }, [title, description, startDate, targetDate, dependencyId, hasInitialized, saveChanges]);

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
      await goalsApi.delete(viewingEventId);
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

  // Filter out current event from dependency options
  const availableDependencies = goals.filter(g => g.id !== viewingEventId);
  const dependencyGoal = dependencyId ? goals.find(g => g.id === dependencyId) : null;

  return (
    <div 
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-0 md:p-4"
      onClick={(e) => {
        if (e.target === e.currentTarget) closeEventFullScreen();
      }}
    >
      <div className="w-full h-full md:h-[90vh] md:min-h-[460px] md:w-[1024px] md:max-w-[calc(100%-2rem)] flex flex-col bg-[var(--theme-elevation-low)] md:rounded-xl md:shadow-2xl overflow-hidden">
        {/* Header */}
        <div className="flex items-center justify-end border-b border-[var(--theme-border-neutral-default)] px-4 sm:px-6 py-3 sm:py-4 flex-shrink-0">
          <div className="flex items-center gap-2 sm:gap-3">
            {isSaving && (
              <span className="text-xs text-[var(--theme-text-low)]">Saving...</span>
            )}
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
        
        {/* Content */}
        <div className="flex-1 overflow-auto min-h-0">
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
              placeholder="Event name"
              rows={1}
              className="w-full bg-transparent text-2xl sm:text-3xl font-semibold text-[var(--theme-text-default)] placeholder:text-[var(--theme-text-low)] resize-none outline-none border-none leading-relaxed overflow-hidden"
              style={{ minHeight: '40px' }}
            />
          </div>
          
          {/* Metadata pills */}
          <div className="flex items-center gap-2 mb-6 sm:mb-8 flex-wrap">
            {/* Start date pill */}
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
            
            {/* Target date pill */}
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
                <span>{targetDate ? formatDate(targetDate) : 'Target'}</span>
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
            
            {/* Dependency pill */}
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
    </div>
      
      <ConfirmDialog
        isOpen={showDeleteConfirm}
        title="Delete Event"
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
