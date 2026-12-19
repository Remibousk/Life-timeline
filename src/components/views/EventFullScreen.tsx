"use client";

import { useState, useRef, useEffect, useCallback, useMemo, FormEvent } from "react";
import {
  ListChecks,
  AlertCircle,
  Trash2,
  MoreVertical,
  X,
  CheckCircle2,
  RotateCcw,
  ChevronRight,
  Plus,
} from "lucide-react";
import { useUI } from "@/contexts/UIContext";
import { useTimeline } from "@/contexts/TimelineContext";
import { Button } from "@/components/Button";
import { DatePicker } from "@/components/DatePicker";
import { DateInput } from "@/components/DateInput";
import { MarkdownEditor } from "@/components/MarkdownEditor";
import {
  ColorPicker,
  EventColorId,
  DEFAULT_EVENT_COLOR,
  hexToColorId,
  colorIdToHex,
} from "@/components/ColorPicker";
import { syncApi, ApiError } from "@/lib/api";
import { TaskUpdate } from "@/lib/schemas";
import { ConfirmDialog } from "@/components/modals/ConfirmDialog";
import { Task } from "@/types/goals";

function GoogleCalendarIcon({ size = 16 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
      <path d="M18 4H17V2H15V4H9V2H7V4H6C4.9 4 4 4.9 4 6V20C4 21.1 4.9 22 6 22H18C19.1 22 20 21.1 20 20V6C20 4.9 19.1 4 18 4ZM18 20H6V9H18V20ZM18 7H6V6H18V7Z" fill="currentColor" />
      <path d="M8 11H10V13H8V11Z" fill="#4285F4" />
      <path d="M11 11H13V13H11V11Z" fill="#EA4335" />
      <path d="M14 11H16V13H14V11Z" fill="#FBBC05" />
      <path d="M8 14H10V16H8V14Z" fill="#34A853" />
      <path d="M11 14H13V16H11V14Z" fill="#4285F4" />
      <path d="M14 14H16V16H14V14Z" fill="#EA4335" />
    </svg>
  );
}

function toIsoDateOrNull(dateStr: string): string | null {
  if (!dateStr) return null;
  const parsed = new Date(`${dateStr}T00:00:00.000Z`);
  if (Number.isNaN(parsed.getTime())) return null;
  return parsed.toISOString();
}

function wouldCreateDependencyCycle(
  tasks: Task[],
  taskId: string,
  candidateDepId: string
): boolean {
  if (taskId === candidateDepId) return true;
  const taskById = new Map(tasks.map((t) => [t.id, t]));
  const visited = new Set<string>();
  const stack = [candidateDepId];

  while (stack.length > 0) {
    const currentId = stack.pop()!;
    if (currentId === taskId) return true;
    if (visited.has(currentId)) continue;
    visited.add(currentId);

    const current = taskById.get(currentId);
    if (!current) continue;
    for (const depId of current.dependencies) {
      if (!visited.has(depId)) {
        stack.push(depId);
      }
    }
  }
  return false;
}

export function EventFullScreen() {
  const {
    viewingEventId,
    isCreatingEvent,
    defaultDate,
    defaultParentId,
    defaultSectionId,
    closeEventFullScreen,
    openEventFullScreen,
  } = useUI();
  const { getTaskById } = useTimeline();

  const isCreateMode = isCreatingEvent && !viewingEventId;
  const event = viewingEventId ? getTaskById(viewingEventId) ?? null : null;

  if (!isCreateMode && (!viewingEventId || !event)) {
    return null;
  }

  const modalKey = isCreateMode
    ? `create:${defaultSectionId ?? ""}:${defaultParentId ?? ""}:${defaultDate ?? ""}`
    : `edit:${viewingEventId}`;

  return (
    <EventFullScreenContent
      key={modalKey}
      isCreateMode={isCreateMode}
      viewingEventId={viewingEventId}
      event={event}
      defaultDate={defaultDate}
      defaultParentId={defaultParentId}
      defaultSectionId={defaultSectionId}
      closeEventFullScreen={closeEventFullScreen}
      openEventFullScreen={openEventFullScreen}
    />
  );
}

interface EventFullScreenContentProps {
  isCreateMode: boolean;
  viewingEventId: string | null;
  event: Task | null;
  defaultDate: string | null;
  defaultParentId: string | null;
  defaultSectionId: string | null;
  closeEventFullScreen: () => void;
  openEventFullScreen: (eventId: string, parentId?: string) => void;
}

function EventFullScreenContent({
  isCreateMode,
  viewingEventId,
  event,
  defaultDate,
  defaultParentId,
  defaultSectionId,
  closeEventFullScreen,
  openEventFullScreen,
}: EventFullScreenContentProps) {
  const {
    tasks,
    getTaskById,
    getChildTasks,
    getRootTasks,
    createTask,
    updateTask,
    deleteTask,
    toggleTaskComplete,
  } = useTimeline();

  const isMilestone = event ? !!event.parentId : false;
  const isGoal = !isMilestone;
  const isEditMode = !isCreateMode;

  const parentTask = event?.parentId ? getTaskById(event.parentId) : null;
  const childTasks = viewingEventId && isGoal ? getChildTasks(viewingEventId) : [];

  const initialDefaultDateStr = defaultDate ? defaultDate.slice(0, 10) : "";

  const titleRef = useRef<HTMLTextAreaElement>(null);
  const moreMenuRef = useRef<HTMLDivElement>(null);
  const saveTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const isDirtyRef = useRef(false);
  const draftVersionRef = useRef(0);
  const saveSeqRef = useRef(0);

  const [title, setTitle] = useState(() => (event ? event.title : ""));
  const [description, setDescription] = useState(() => (event ? event.description || "" : ""));
  const [startDate, setStartDate] = useState<string>(() => {
    if (event) return isGoal && event.startDate ? event.startDate.slice(0, 10) : "";
    return initialDefaultDateStr;
  });
  const [targetDate, setTargetDate] = useState<string>(() => {
    if (event) return event.targetDate ? event.targetDate.slice(0, 10) : "";
    return initialDefaultDateStr;
  });
  const [dependencyId, setDependencyId] = useState<string>(() =>
    event && isGoal ? event.dependencies?.[0] || "" : ""
  );
  const [extraDependencies] = useState<string[]>(() =>
    event && isGoal && event.dependencies.length > 1 ? event.dependencies.slice(1) : []
  );
  const [hasEndDate, setHasEndDate] = useState<boolean>(() => {
    if (!event) return true;
    if (!isGoal) return false;
    return event.startDate && event.targetDate
      ? event.startDate.slice(0, 10) !== event.targetDate.slice(0, 10)
      : Boolean(event.targetDate);
  });
  const [syncToGoogle, setSyncToGoogle] = useState<boolean>(() =>
    event && isGoal ? Boolean(event.googleCalendarSync) : false
  );
  const [eventColor, setEventColor] = useState<EventColorId>(() =>
    event && isGoal ? hexToColorId(event.color) : DEFAULT_EVENT_COLOR
  );

  const [showDependencyPicker, setShowDependencyPicker] = useState(false);
  const [showMoreMenu, setShowMoreMenu] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState(false);
  const [isCompleting, setIsCompleting] = useState(false);
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false);
  const [isSyncingToGoogle, setIsSyncingToGoogle] = useState(false);

  const [showMilestoneForm, setShowMilestoneForm] = useState(false);
  const [newMilestoneTitle, setNewMilestoneTitle] = useState("");
  const [newMilestoneDate, setNewMilestoneDate] = useState("");
  const [isCreatingMilestone, setIsCreatingMilestone] = useState(false);

  // Keep latest draft in a ref so saveChanges never re-creates when `event` updates
  const draftRef = useRef({
    title,
    description,
    startDate,
    targetDate,
    hasEndDate,
    dependencyId,
    extraDependencies,
    syncToGoogle,
    eventColor,
    tags: event?.tags ?? [],
  });

  useEffect(() => {
    draftRef.current = {
      title,
      description,
      startDate,
      targetDate,
      hasEndDate,
      dependencyId,
      extraDependencies,
      syncToGoogle,
      eventColor,
      tags: event?.tags ?? [],
    };
  }, [
    title,
    description,
    startDate,
    targetDate,
    hasEndDate,
    dependencyId,
    extraDependencies,
    syncToGoogle,
    eventColor,
    event?.tags,
  ]);

  // Focus title input on create
  useEffect(() => {
    if (isCreateMode) {
      const timer = setTimeout(() => titleRef.current?.focus(), 50);
      return () => clearTimeout(timer);
    }
  }, [isCreateMode]);

  const saveChanges = useCallback(async (): Promise<boolean> => {
    if (!viewingEventId || isCreateMode) return true;
    const draft = draftRef.current;
    const trimmedTitle = draft.title.trim();
    if (!trimmedTitle) {
      setError("Event title cannot be empty.");
      titleRef.current?.focus();
      return false;
    }

    if (saveTimeoutRef.current) {
      clearTimeout(saveTimeoutRef.current);
      saveTimeoutRef.current = null;
    }

    const capturedDraftVersion = draftVersionRef.current;
    const seq = ++saveSeqRef.current;
    setError(null);
    setIsSaving(true);

    try {
      if (isGoal) {
        const nextDependencies = draft.dependencyId
          ? [draft.dependencyId, ...draft.extraDependencies.filter((d) => d !== draft.dependencyId)]
          : [...draft.extraDependencies];

        const payload: TaskUpdate = {
          title: trimmedTitle,
          description: draft.description.trim(),
          startDate: toIsoDateOrNull(draft.startDate),
          targetDate: draft.hasEndDate ? toIsoDateOrNull(draft.targetDate) : null,
          dependencies: nextDependencies,
          tags: draft.tags,
          googleCalendarSync: draft.syncToGoogle,
          color: colorIdToHex(draft.eventColor),
        };
        await updateTask(viewingEventId, payload);

        if (draft.syncToGoogle && saveSeqRef.current === seq) {
          setIsSyncingToGoogle(true);
          try {
            await syncApi.pushToGoogle([viewingEventId]);
          } catch (syncErr) {
            console.error("Failed to sync to Google Calendar:", syncErr);
          } finally {
            setIsSyncingToGoogle(false);
          }
        }
      } else {
        const payload: TaskUpdate = {
          title: trimmedTitle,
          description: draft.description.trim(),
          targetDate: toIsoDateOrNull(draft.targetDate),
        };
        await updateTask(viewingEventId, payload);
      }

      // Only clear dirty flag if user hasn't typed newer changes while this save was in flight
      if (draftVersionRef.current === capturedDraftVersion) {
        isDirtyRef.current = false;
      }
      return true;
    } catch (err) {
      isDirtyRef.current = true;
      if (saveSeqRef.current === seq) {
        if (err instanceof ApiError) {
          setError(err.message);
        } else if (err instanceof Error) {
          setError(err.message);
        } else {
          setError("Failed to save changes.");
        }
      }
      console.error("Error saving event:", err);
      return false;
    } finally {
      if (saveSeqRef.current === seq) {
        setIsSaving(false);
      }
    }
  }, [viewingEventId, isCreateMode, isGoal, updateTask]);

  const updateDraft = useCallback(
    (patch: Partial<typeof draftRef.current>) => {
      draftRef.current = { ...draftRef.current, ...patch };
    },
    []
  );

  const scheduleAutoSave = useCallback(
    (patch?: Partial<typeof draftRef.current>) => {
      if (patch) updateDraft(patch);
      if (isCreateMode) return;
      draftVersionRef.current += 1;
      isDirtyRef.current = true;
      if (saveTimeoutRef.current) {
        clearTimeout(saveTimeoutRef.current);
      }
      saveTimeoutRef.current = setTimeout(() => {
        saveChanges();
      }, 800);
    },
    [isCreateMode, saveChanges, updateDraft]
  );

  // Clear pending debounce timer on unmount
  useEffect(() => {
    return () => {
      if (saveTimeoutRef.current) {
        clearTimeout(saveTimeoutRef.current);
      }
    };
  }, []);

  const handleClose = useCallback(async () => {
    if (isEditMode && isDirtyRef.current) {
      const saved = await saveChanges();
      if (!saved) return;
    }
    closeEventFullScreen();
  }, [isEditMode, saveChanges, closeEventFullScreen]);

  // Escape closes innermost open layer first before closing the modal
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key !== "Escape" || e.defaultPrevented || showDeleteConfirm) return;
      if (showMoreMenu) {
        e.preventDefault();
        setShowMoreMenu(false);
        return;
      }
      if (showDependencyPicker) {
        e.preventDefault();
        setShowDependencyPicker(false);
        return;
      }
      if (showMilestoneForm) {
        e.preventDefault();
        setShowMilestoneForm(false);
        setNewMilestoneTitle("");
        setNewMilestoneDate("");
        return;
      }
      handleClose();
    };
    document.addEventListener("keydown", handleKeyDown);
    return () => document.removeEventListener("keydown", handleKeyDown);
  }, [handleClose, showDeleteConfirm, showMoreMenu, showDependencyPicker, showMilestoneForm]);

  useEffect(() => {
    if (titleRef.current) {
      titleRef.current.style.height = "auto";
      titleRef.current.style.height = `${titleRef.current.scrollHeight}px`;
    }
  }, [title]);

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (moreMenuRef.current && !moreMenuRef.current.contains(e.target as Node)) {
        setShowMoreMenu(false);
      }
    };
    if (showMoreMenu) {
      document.addEventListener("mousedown", handleClickOutside);
    }
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, [showMoreMenu]);

  const handleCreate = async (e: React.MouseEvent | FormEvent) => {
    e.preventDefault();

    if (!title.trim()) {
      setError("Please enter an event name");
      return;
    }

    setError(null);
    setIsSaving(true);

    const now = new Date();
    const defaultStart = now.toISOString();
    const defaultTarget = new Date(now.getTime() + 90 * 24 * 60 * 60 * 1000).toISOString();

    const resolvedStart = startDate ? toIsoDateOrNull(startDate) : defaultStart;
    const resolvedTarget = hasEndDate
      ? targetDate
        ? toIsoDateOrNull(targetDate)
        : defaultTarget
      : null;

    try {
      const savedTask = await createTask({
        title: title.trim(),
        description: description.trim(),
        startDate: resolvedStart,
        targetDate: resolvedTarget,
        dependencies: dependencyId ? [dependencyId] : [],
        tags: [],
        googleCalendarSync: syncToGoogle,
        color: colorIdToHex(eventColor),
        parentId: defaultParentId || null,
        sectionId: defaultSectionId || null,
      });

      if (syncToGoogle && savedTask.id) {
        setIsSyncingToGoogle(true);
        try {
          await syncApi.pushToGoogle([savedTask.id]);
        } catch (syncErr) {
          console.error("Failed to sync to Google Calendar:", syncErr);
        } finally {
          setIsSyncingToGoogle(false);
        }
      }

      openEventFullScreen(savedTask.id);
    } catch (err) {
      if (err instanceof ApiError) {
        setError(err.message);
      } else if (err instanceof Error) {
        setError(err.message);
      } else {
        setError("Failed to create event. Please try again.");
      }
      console.error("Error creating event:", err);
    } finally {
      setIsSaving(false);
    }
  };

  const handleDelete = async () => {
    if (!viewingEventId) return;

    if (saveTimeoutRef.current) {
      clearTimeout(saveTimeoutRef.current);
      saveTimeoutRef.current = null;
    }
    isDirtyRef.current = false;
    setError(null);

    try {
      await deleteTask(viewingEventId);
      setShowDeleteConfirm(false);
      closeEventFullScreen();
    } catch (err) {
      if (err instanceof ApiError) {
        setError(err.message);
      } else if (err instanceof Error) {
        setError(err.message);
      } else {
        setError("Failed to delete event. Please try again.");
      }
      console.error("Error deleting event:", err);
      setShowDeleteConfirm(false);
    }
  };

  const isCompleted = event?.completed ?? false;

  const handleCompletionToggle = async () => {
    if (!viewingEventId || !event) return;

    setError(null);
    setIsCompleting(true);

    try {
      await toggleTaskComplete(viewingEventId);

      if (syncToGoogle) {
        try {
          await syncApi.pushToGoogle([viewingEventId]);
        } catch (syncErr) {
          console.error("Failed to sync completion status to Google Calendar:", syncErr);
        }
      }
    } catch (err) {
      if (err instanceof ApiError) {
        setError(err.message);
      } else if (err instanceof Error) {
        setError(err.message);
      } else {
        setError("Failed to update completion status.");
      }
      console.error("Error updating completion status:", err);
    } finally {
      setIsCompleting(false);
    }
  };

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
      await createTask({
        parentId: viewingEventId,
        title: newMilestoneTitle.trim(),
        description: "",
        targetDate: toIsoDateOrNull(newMilestoneDate),
        completed: false,
        order: childTasks.length,
        tags: [],
        dependencies: [],
      });

      setNewMilestoneTitle("");
      setNewMilestoneDate("");
      setShowMilestoneForm(false);
    } catch (err) {
      if (err instanceof ApiError) {
        setError(err.message);
      } else if (err instanceof Error) {
        setError(err.message);
      } else {
        setError("Failed to create milestone");
      }
      console.error("Error creating milestone:", err);
    } finally {
      setIsCreatingMilestone(false);
    }
  };

  const availableDependencies = useMemo(() => {
    if (!isGoal) return [];
    const roots = getRootTasks();
    if (!viewingEventId) return roots;
    return roots.filter(
      (t) =>
        t.id !== viewingEventId && !wouldCreateDependencyCycle(tasks, viewingEventId, t.id)
    );
  }, [isGoal, getRootTasks, viewingEventId, tasks]);

  const dependencyTask = dependencyId ? tasks.find((t) => t.id === dependencyId) : null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-0 md:p-4"
      role="dialog"
      aria-modal="true"
      aria-label={isCreateMode ? "Create event" : title || "Event details"}
      onClick={(e) => {
        if (e.target === e.currentTarget) handleClose();
      }}
    >
      <div className="w-full h-full md:h-[90vh] md:min-h-[460px] flex flex-col bg-[var(--theme-elevation-low)] md:rounded-xl md:shadow-2xl overflow-hidden md:w-[1024px] md:max-w-[calc(100%-2rem)]">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-[var(--theme-border-neutral-default)] px-4 sm:px-6 py-3 sm:py-4 flex-shrink-0">
          <div className="flex items-center gap-2 min-w-0 flex-1">
            {isEditMode && isMilestone && parentTask && (
              <div className="flex items-center gap-1.5 text-sm min-w-0">
                <button
                  type="button"
                  onClick={async () => {
                    if (isDirtyRef.current) {
                      const saved = await saveChanges();
                      if (!saved) return;
                    }
                    openEventFullScreen(parentTask.id);
                  }}
                  className="text-[var(--theme-text-low)] hover:text-[var(--theme-text-default)] transition-colors truncate max-w-[200px]"
                >
                  {parentTask.title}
                </button>
                <ChevronRight size={14} className="text-[var(--theme-text-low)] flex-shrink-0" />
                <span className="text-[var(--theme-text-default)] font-medium truncate">
                  {title || "Milestone"}
                </span>
              </div>
            )}
          </div>

          <div className="flex items-center gap-2 sm:gap-3 flex-shrink-0">
            {isEditMode && isSaving && (
              <span className="text-xs text-[var(--theme-text-low)]">Saving...</span>
            )}
            {isEditMode && (
              <div className="relative" ref={moreMenuRef}>
                <Button
                  kind="icon-button"
                  htmlType="button"
                  variant="text-subtle"
                  size="small"
                  onClick={() => setShowMoreMenu(!showMoreMenu)}
                  className={`transition-colors active:!bg-[var(--theme-background-neutral-pressed)] ${showMoreMenu ? "bg-[var(--theme-background-neutral-pressed)] border border-[var(--theme-border-neutral-default)]" : "hover:bg-[var(--theme-background-neutral-hover)]"}`}
                  icon={<MoreVertical size={20} className="text-[var(--theme-text-default)]" />}
                  aria-label="More options"
                />
                {showMoreMenu && (
                  <div className="absolute right-0 top-full mt-1 px-1 py-1 bg-[var(--theme-elevation-low)] border border-[var(--theme-border-neutral-default)] rounded-lg shadow-lg z-10 min-w-[180px]">
                    <button
                      type="button"
                      onClick={() => {
                        setShowMoreMenu(false);
                        handleCompletionToggle();
                      }}
                      disabled={isCompleting}
                      className="w-full flex items-center gap-2 px-3 py-2 text-sm text-[var(--theme-text-default)] hover:bg-[var(--theme-background-neutral-hover)] rounded transition-colors disabled:opacity-50"
                    >
                      {isCompleted ? <RotateCcw size={16} /> : <CheckCircle2 size={16} />}
                      {isCompleting ? "Updating..." : isCompleted ? "Restore" : "Mark Completed"}
                    </button>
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
            )}
            <Button
              kind="icon-button"
              size="small"
              variant="text-subtle"
              htmlType="button"
              onClick={handleClose}
              className="hover:bg-[var(--theme-background-neutral-hover)] transition-colors"
              icon={<X size={20} className="text-[var(--theme-text-default)]" />}
              aria-label="Close"
            />
          </div>
        </div>

        {/* Content */}
        <div className="flex-1 flex min-h-0 overflow-hidden">
          <div className="flex-1 overflow-auto min-h-0">
            <div className="px-4 sm:px-6 py-6 sm:py-8">
              {error && (
                <div className="flex items-start gap-2 p-3 mb-6 bg-[var(--theme-background-danger-default)] border border-[var(--theme-border-danger)] rounded-lg">
                  <AlertCircle className="text-[var(--theme-icon-danger)] flex-shrink-0 mt-0.5" size={16} />
                  <p className="text-[var(--theme-text-danger)] text-sm">{error}</p>
                </div>
              )}

              <div className="mb-4 sm:mb-6">
                <textarea
                  ref={titleRef}
                  value={title}
                  onChange={(e) => {
                    const nextTitle = e.target.value;
                    setTitle(nextTitle);
                    scheduleAutoSave({ title: nextTitle });
                  }}
                  placeholder={isMilestone ? "Milestone name" : "Event name"}
                  rows={1}
                  className="w-full bg-transparent text-2xl sm:text-3xl font-semibold text-[var(--theme-text-default)] placeholder:text-[var(--theme-text-low)] resize-none outline-none border-none leading-relaxed overflow-hidden"
                  style={{ minHeight: "40px" }}
                />
              </div>

              <div className="flex items-center gap-2 mb-6 sm:mb-8 flex-wrap">
                {(isGoal || isCreateMode) && (
                  <DatePicker
                    startDate={startDate}
                    endDate={targetDate}
                    hasEndDate={hasEndDate}
                    onStartDateChange={(val) => {
                      setStartDate(val);
                      scheduleAutoSave({ startDate: val });
                    }}
                    onEndDateChange={(val) => {
                      setTargetDate(val);
                      scheduleAutoSave({ targetDate: val });
                    }}
                    onHasEndDateChange={(val) => {
                      setHasEndDate(val);
                      scheduleAutoSave({ hasEndDate: val });
                    }}
                  />
                )}

                {isMilestone && !isCreateMode && (
                  <DatePicker
                    startDate={targetDate}
                    endDate=""
                    hasEndDate={false}
                    onStartDateChange={(val) => {
                      setTargetDate(val);
                      scheduleAutoSave({ targetDate: val });
                    }}
                    onEndDateChange={() => {}}
                    onHasEndDateChange={() => {}}
                    showEndDateToggle={false}
                    pillPlaceholder="Due Date"
                  />
                )}

                {(isGoal || isCreateMode) && (
                  <ColorPicker
                    value={eventColor}
                    onChange={(color) => {
                      setEventColor(color);
                      scheduleAutoSave({ eventColor: color });
                    }}
                  />
                )}

                {(isGoal || isCreateMode) && (
                  <div className="relative">
                    <button
                      type="button"
                      onClick={() => setShowDependencyPicker(!showDependencyPicker)}
                      className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-[var(--theme-border-neutral-default)] bg-[var(--theme-background-neutral-default)] hover:bg-[var(--theme-background-neutral-hover)] text-sm text-[var(--theme-text-default)] transition-colors"
                    >
                      <ListChecks size={16} />
                      <span>{dependencyTask ? dependencyTask.title : "Dependency"}</span>
                    </button>
                    {showDependencyPicker && (
                      <div className="absolute top-full left-0 mt-2 p-2 bg-[var(--theme-elevation-low)] border border-[var(--theme-border-neutral-default)] rounded-lg shadow-lg z-10 min-w-[200px] max-h-[200px] overflow-auto">
                        <button
                          type="button"
                          onClick={() => {
                            setDependencyId("");
                            setShowDependencyPicker(false);
                            scheduleAutoSave({ dependencyId: "" });
                          }}
                          className="w-full text-left px-2 py-1.5 text-sm text-[var(--theme-text-low)] hover:bg-[var(--theme-background-neutral-hover)] rounded"
                        >
                          None
                        </button>
                        {availableDependencies.map((t) => (
                          <button
                            key={t.id}
                            type="button"
                            onClick={() => {
                              setDependencyId(t.id);
                              setShowDependencyPicker(false);
                              scheduleAutoSave({ dependencyId: t.id });
                            }}
                            className="w-full text-left px-2 py-1.5 text-sm text-[var(--theme-text-default)] hover:bg-[var(--theme-background-neutral-hover)] rounded truncate"
                          >
                            {t.title}
                          </button>
                        ))}
                        {availableDependencies.length === 0 && (
                          <p className="px-2 py-1.5 text-sm text-[var(--theme-text-low)]">No other events</p>
                        )}
                      </div>
                    )}
                  </div>
                )}

                {(isGoal || isCreateMode) && (
                  <button
                    type="button"
                    onClick={() => {
                      const next = !syncToGoogle;
                      setSyncToGoogle(next);
                      scheduleAutoSave({ syncToGoogle: next });
                    }}
                    disabled={isSyncingToGoogle}
                    className={`flex items-center gap-1.5 px-3 py-1.5 rounded-xl border text-sm transition-colors ${
                      syncToGoogle
                        ? "border-[var(--theme-border-brand)] bg-[var(--theme-background-brand-default)] text-[var(--theme-text-brand)]"
                        : "border-[var(--theme-border-neutral-default)] bg-[var(--theme-background-neutral-default)] hover:bg-[var(--theme-background-neutral-hover)] text-[var(--theme-text-default)]"
                    } ${isSyncingToGoogle ? "opacity-50 cursor-not-allowed" : ""}`}
                  >
                    <GoogleCalendarIcon size={16} />
                    <span>
                      {isSyncingToGoogle
                        ? "Syncing..."
                        : syncToGoogle
                          ? "Synced to Google"
                          : "Sync to Google"}
                    </span>
                  </button>
                )}

                {isEditMode && isGoal && childTasks.length === 0 && (
                  <div className="relative">
                    <button
                      type="button"
                      onClick={() => {
                        setShowMilestoneForm(!showMilestoneForm);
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
                          <DateInput
                            value={newMilestoneDate}
                            onChange={setNewMilestoneDate}
                            placeholder="Due date"
                          />
                          <div className="flex items-center gap-2">
                            <Button
                              htmlType="button"
                              variant="primary"
                              size="small"
                              onClick={handleCreateMilestone}
                              disabled={isCreatingMilestone}
                              className="flex-1"
                            >
                              {isCreatingMilestone ? "Adding..." : "Add"}
                            </Button>
                            <Button
                              htmlType="button"
                              variant="text-subtle"
                              size="small"
                              onClick={() => {
                                setShowMilestoneForm(false);
                                setNewMilestoneTitle("");
                                setNewMilestoneDate("");
                              }}
                            >
                              Cancel
                            </Button>
                          </div>
                        </div>
                      </div>
                    )}
                  </div>
                )}
              </div>

              <div className="min-h-[200px] sm:min-h-[300px]">
                <MarkdownEditor
                  value={description}
                  onChange={(val) => {
                    setDescription(val);
                    scheduleAutoSave({ description: val });
                  }}
                  placeholder="Add a description..."
                />
              </div>
            </div>
          </div>
        </div>

        {/* Footer */}
        <div className="flex items-center justify-end border-t border-[var(--theme-border-neutral-default)] px-4 sm:px-6 py-3 sm:py-4 flex-shrink-0">
          <div className="flex items-center gap-2">
            {isCreateMode ? (
              <>
                <Button
                  htmlType="button"
                  variant="secondary"
                  size="small"
                  onClick={closeEventFullScreen}
                  disabled={isSaving}
                >
                  Cancel
                </Button>
                <Button
                  htmlType="button"
                  variant="primary"
                  size="small"
                  disabled={isSaving || isSyncingToGoogle}
                  onClick={handleCreate}
                >
                  {isSyncingToGoogle ? "Syncing..." : isSaving ? "Creating..." : "Create"}
                </Button>
              </>
            ) : (
              <>
                <Button
                  htmlType="button"
                  variant="secondary"
                  size="small"
                  onClick={handleClose}
                  disabled={isSaving}
                >
                  Done
                </Button>
                <Button
                  htmlType="button"
                  variant="primary"
                  size="small"
                  disabled={isSaving}
                  onClick={() => saveChanges()}
                >
                  {isSaving ? "Saving..." : "Save"}
                </Button>
              </>
            )}
          </div>
        </div>
      </div>

      {isEditMode && (
        <ConfirmDialog
          isOpen={showDeleteConfirm}
          title={`Delete ${isMilestone ? "Milestone" : "Event"}`}
          message={`Are you sure you want to delete "${event?.title}"? This action cannot be undone.`}
          confirmLabel="Delete"
          cancelLabel="Cancel"
          onConfirm={handleDelete}
          onCancel={() => setShowDeleteConfirm(false)}
          variant="danger"
        />
      )}
    </div>
  );
}
