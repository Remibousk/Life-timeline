"use client";

import dynamic from "next/dynamic";
import { useState, useRef, useEffect, FormEvent } from "react";
import { X, Calendar, Clock, ListChecks, AlertCircle, Trash2 } from "lucide-react";
import { useUI } from "@/contexts/UIContext";
import { useTimeline } from "@/contexts/TimelineContext";
import { Button } from "@/components/Button";
import { EditorLoadingSkeleton } from "@/components/LoadingState";
import { goalsApi, syncApi, ApiError } from "@/lib/api";
import { ConfirmDialog } from "./ConfirmDialog";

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

export function AddEventModal() {
  const { isAddEventModalOpen, closeAddEventModal, editingEventId, defaultDate } = useUI();
  const { goals, getGoalById, refreshData } = useTimeline();
  
  const editingEvent = editingEventId ? getGoalById(editingEventId) : null;
  const isEditing = !!editingEventId;
  
  const titleRef = useRef<HTMLTextAreaElement>(null);
  
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [startDate, setStartDate] = useState<string>("");
  const [targetDate, setTargetDate] = useState<string>("");
  const [dependencyId, setDependencyId] = useState<string>("");
  const [showStartPicker, setShowStartPicker] = useState(false);
  const [showTargetPicker, setShowTargetPicker] = useState(false);
  const [showDependencyPicker, setShowDependencyPicker] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false);
  const [syncToGoogle, setSyncToGoogle] = useState(false);
  const [isSyncing, setIsSyncing] = useState(false);

  // Reset/populate form when modal opens
  useEffect(() => {
    if (isAddEventModalOpen) {
      if (editingEvent) {
        // Populate form with existing event data
        setTitle(editingEvent.title);
        setDescription(editingEvent.description || "");
        setStartDate(editingEvent.startDate.split('T')[0]);
        setTargetDate(editingEvent.targetDate.split('T')[0]);
        setDependencyId(editingEvent.dependencies?.[0] || "");
        setSyncToGoogle(editingEvent.googleCalendarSync || false);
      } else {
        // Reset form for new event
        setTitle("");
        setDescription("");
        // Use default date from calendar if provided
        if (defaultDate) {
          const dateStr = defaultDate.split('T')[0];
          setStartDate(dateStr);
          setTargetDate(dateStr);
        } else {
          setStartDate("");
          setTargetDate("");
        }
        setDependencyId("");
        setSyncToGoogle(false);
      }
      setShowStartPicker(false);
      setShowTargetPicker(false);
      setShowDependencyPicker(false);
      setError(null);
      setShowDeleteConfirm(false);
      // Focus title on open
      setTimeout(() => titleRef.current?.focus(), 100);
    }
  }, [isAddEventModalOpen, editingEvent, defaultDate]);

  // Auto-resize title textarea
  useEffect(() => {
    if (titleRef.current) {
      titleRef.current.style.height = 'auto';
      titleRef.current.style.height = `${titleRef.current.scrollHeight}px`;
    }
  }, [title]);

  if (!isAddEventModalOpen) return null;

  const formatDate = (dateStr: string) => {
    if (!dateStr) return null;
    const date = new Date(dateStr);
    return date.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    
    if (!title.trim()) {
      setError("Please enter an event name");
      return;
    }
    
    setError(null);
    setIsSubmitting(true);
    
    // Default dates if not provided
    const now = new Date();
    const defaultStart = now.toISOString();
    const defaultTarget = new Date(now.getTime() + 90 * 24 * 60 * 60 * 1000).toISOString();
    
    const payload = {
      title: title.trim(),
      description: description.trim(),
      startDate: startDate ? new Date(startDate).toISOString() : defaultStart,
      targetDate: targetDate ? new Date(targetDate).toISOString() : defaultTarget,
      dependencies: dependencyId ? [dependencyId] : [],
      tags: [],
      googleCalendarSync: syncToGoogle,
    };
    
    try {
      let savedGoal;
      if (isEditing && editingEventId) {
        savedGoal = await goalsApi.update(editingEventId, payload);
      } else {
        savedGoal = await goalsApi.create(payload);
      }
      
      // If sync is enabled, push to Google Calendar
      if (syncToGoogle && savedGoal.id) {
        setIsSyncing(true);
        try {
          await syncApi.pushToGoogle([savedGoal.id]);
        } catch (syncErr) {
          console.error('Failed to sync to Google Calendar:', syncErr);
          // Don't fail the whole operation if sync fails
        } finally {
          setIsSyncing(false);
        }
      }
      
      await refreshData();
      closeAddEventModal();
    } catch (err) {
      if (err instanceof ApiError) {
        setError(err.message);
      } else if (err instanceof Error) {
        setError(err.message);
      } else {
        setError(`Failed to ${isEditing ? 'update' : 'create'} event. Please try again.`);
      }
      console.error('Error saving event:', err);
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleDelete = async () => {
    if (!editingEventId) return;
    
    setError(null);
    setIsSubmitting(true);
    
    try {
      await goalsApi.delete(editingEventId);
      await refreshData();
      setShowDeleteConfirm(false);
      closeAddEventModal();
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
    } finally {
      setIsSubmitting(false);
    }
  };

  // Filter out current event from dependency options
  const availableDependencies = goals.filter(g => g.id !== editingEventId);
  const dependencyGoal = dependencyId ? goals.find(g => g.id === dependencyId) : null;

  return (
    <div 
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-0 md:p-4"
      onClick={(e) => {
        if (e.target === e.currentTarget) closeAddEventModal();
      }}
    >
      <div className="w-full h-full md:h-[90vh] md:min-h-[460px] md:w-[1024px] md:max-w-[calc(100%-2rem)] flex flex-col bg-[var(--theme-elevation-low)] md:rounded-xl md:shadow-2xl overflow-hidden">
        <form onSubmit={handleSubmit} className="flex flex-col flex-1 min-h-0">
          {/* Header */}
          <div className="flex items-center justify-end border-b border-[var(--theme-border-neutral-default)] px-4 sm:px-6 py-3 sm:py-4 flex-shrink-0">
            <Button
              kind="icon-button"
              size="small"
              variant="text-subtle"
              htmlType="button"
              onClick={closeAddEventModal}
              className="hover:bg-[var(--theme-background-neutral-hover)] transition-colors"
              icon={<X size={20} className="text-[var(--theme-text-default)]" />}
              aria-label="Close"
            />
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

                {/* Google Calendar Sync Toggle */}
                <button
                  type="button"
                  onClick={() => setSyncToGoogle(!syncToGoogle)}
                  className={`flex items-center gap-1.5 px-3 py-1.5 rounded-xl border text-sm transition-colors ${
                    syncToGoogle 
                      ? 'border-[var(--theme-border-brand)] bg-[var(--theme-background-brand-default)] text-[var(--theme-text-brand)]' 
                      : 'border-[var(--theme-border-neutral-default)] bg-[var(--theme-background-neutral-default)] hover:bg-[var(--theme-background-neutral-hover)] text-[var(--theme-text-default)]'
                  }`}
                >
                  <GoogleCalendarIcon size={16} />
                  <span>{syncToGoogle ? 'Synced to Google' : 'Sync to Google'}</span>
                </button>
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
          
          {/* Footer */}
          <div className="flex items-center justify-between border-t border-[var(--theme-border-neutral-default)] px-4 sm:px-6 py-3 sm:py-4 flex-shrink-0">
            <div>
              {isEditing && (
                <Button
                  htmlType="button"
                  variant="danger"
                  size="small"
                  onClick={() => setShowDeleteConfirm(true)}
                  disabled={isSubmitting}
                  icon={<Trash2 size={16} />}
                >
                  Delete
                </Button>
              )}
            </div>
            <div className="flex items-center gap-2">
              <Button
                htmlType="button"
                variant="secondary"
                size="small"
                onClick={closeAddEventModal}
                disabled={isSubmitting}
              >
                Cancel
              </Button>
              <Button
                htmlType="submit"
                variant="primary"
                size="small"
                disabled={isSubmitting || isSyncing}
              >
                {isSyncing ? 'Syncing...' : isSubmitting ? 'Saving...' : isEditing ? 'Save' : 'Create'}
              </Button>
            </div>
          </div>
        </form>
      </div>
      
      <ConfirmDialog
        isOpen={showDeleteConfirm}
        title="Delete Event"
        message={`Are you sure you want to delete "${editingEvent?.title}"? This action cannot be undone.`}
        confirmLabel="Delete"
        cancelLabel="Cancel"
        onConfirm={handleDelete}
        onCancel={() => setShowDeleteConfirm(false)}
        variant="danger"
      />
    </div>
  );
}
