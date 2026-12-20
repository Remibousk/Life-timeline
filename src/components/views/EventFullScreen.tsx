"use client";

import { useState, useRef, useEffect, useCallback, useMemo, FormEvent } from "react";
import dynamic from "next/dynamic";
import { Trash2, MoreVertical, X, CheckCircle2, RotateCcw } from "lucide-react";
import {
  Alert,
  Breadcrumb,
  BreadcrumbItem,
  BreadcrumbLink,
  BreadcrumbList,
  BreadcrumbPage,
  BreadcrumbSeparator,
  Button,
  Chip,
  ColorSwatchPicker,
  Combobox,
  ConfirmDialog,
  DateInput,
  DateRangePicker,
  Dialog,
  DialogContent,
  DialogFooter,
  DialogTitle,
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
  IconButton,
  Spinner,
  Textarea,
  type ComboboxOption,
} from "@remos/ui";
import { useUI } from "@/contexts/UIContext";
import { useTimeline } from "@/contexts/TimelineContext";
import { MilestoneSidebar } from "@/components/MilestoneSidebar";
import { EditorLoadingSkeleton } from "@/components/LoadingState";

const MarkdownEditor = dynamic(
  () => import("@/components/MarkdownEditor").then((m) => m.MarkdownEditor),
  {
    ssr: false,
    loading: () => <EditorLoadingSkeleton />,
  }
);
import {
  EVENT_COLOR_SWATCHES,
  EventColorId,
  DEFAULT_EVENT_COLOR,
  hexToColorId,
  colorIdToHex,
  isEventColorId,
} from "@/lib/eventColors";
import { syncApi, ApiError } from "@/lib/api";
import { TaskUpdate } from "@/lib/schemas";
import {
  toDateKey,
  addDaysToDateKey,
  parseLocalDate,
  dateKeysToRange,
  rangeToDateKeys,
} from "@/lib/dates";
import { keepDialogOpenForLocalEscape } from "@/lib/dialog";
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

function toDateKeyOrNull(dateStr: string): string | null {
  return toDateKey(dateStr);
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

  const [error, setError] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState(false);
  const [isCompleting, setIsCompleting] = useState(false);
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false);
  const [isSyncingToGoogle, setIsSyncingToGoogle] = useState(false);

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
          startDate: toDateKeyOrNull(draft.startDate),
          targetDate: draft.hasEndDate ? toDateKeyOrNull(draft.targetDate) : null,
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
          targetDate: toDateKeyOrNull(draft.targetDate),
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

  const handleCreate = async (e: React.MouseEvent | FormEvent) => {
    e.preventDefault();

    if (!title.trim()) {
      setError("Please enter an event name");
      return;
    }

    setError(null);
    setIsSaving(true);

    const todayKey = toDateKey(new Date())!;
    const defaultStart = todayKey;
    const defaultTarget = addDaysToDateKey(todayKey, 90);

    const resolvedStart = startDate ? toDateKeyOrNull(startDate) : defaultStart;
    const resolvedTarget = hasEndDate
      ? targetDate
        ? toDateKeyOrNull(targetDate)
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

  const handleMilestoneClick = useCallback(
    async (milestone: Task) => {
      if (isDirtyRef.current) {
        const saved = await saveChanges();
        if (!saved) return;
      }
      if (viewingEventId) {
        openEventFullScreen(milestone.id, viewingEventId);
      }
    },
    [saveChanges, viewingEventId, openEventFullScreen]
  );

  const availableDependencies = useMemo(() => {
    if (!isGoal) return [];
    const roots = getRootTasks();
    if (!viewingEventId) return roots;
    return roots.filter(
      (t) =>
        t.id !== viewingEventId && !wouldCreateDependencyCycle(tasks, viewingEventId, t.id)
    );
  }, [isGoal, getRootTasks, viewingEventId, tasks]);

  const dependencyOptions = useMemo<ComboboxOption[]>(
    () => availableDependencies.map((t) => ({ value: t.id, label: t.title })),
    [availableDependencies]
  );

  const dateRange = useMemo(
    () => dateKeysToRange(startDate, targetDate, hasEndDate),
    [startDate, targetDate, hasEndDate]
  );

  const openParentTask = async () => {
    if (!parentTask) return;
    if (isDirtyRef.current) {
      const saved = await saveChanges();
      if (!saved) return;
    }
    openEventFullScreen(parentTask.id);
  };

  return (
    <Dialog
      open
      onOpenChange={(open) => {
        // Escape, overlay click and the close button all route through the
        // autosave-aware close (which keeps the dialog open if saving fails).
        if (!open) void handleClose();
      }}
    >
      <DialogContent
        size="fullscreen-responsive"
        showCloseButton={false}
        aria-describedby={undefined}
        onEscapeKeyDown={keepDialogOpenForLocalEscape}
        onOpenAutoFocus={(e) => {
          if (isCreateMode) {
            e.preventDefault();
            titleRef.current?.focus();
          }
        }}
        className="sm:h-[90dvh] sm:min-h-[460px] sm:w-[1024px] sm:max-w-[calc(100vw-2rem)]"
      >
        <DialogTitle className="sr-only">
          {isCreateMode ? "Create event" : title || "Event details"}
        </DialogTitle>

        {/* Header */}
        <div className="flex flex-shrink-0 items-center justify-between border-b border-subtle px-4 py-3 sm:px-6 sm:py-4">
          <div className="flex min-w-0 flex-1 items-center gap-2">
            {isEditMode && isMilestone && parentTask && (
              <Breadcrumb className="min-w-0">
                <BreadcrumbList className="flex-nowrap">
                  <BreadcrumbItem className="min-w-0">
                    <BreadcrumbLink asChild>
                      <button
                        type="button"
                        onClick={openParentTask}
                        className="max-w-[200px] truncate"
                      >
                        {parentTask.title}
                      </button>
                    </BreadcrumbLink>
                  </BreadcrumbItem>
                  <BreadcrumbSeparator />
                  <BreadcrumbItem className="min-w-0">
                    <BreadcrumbPage className="truncate">{title || "Milestone"}</BreadcrumbPage>
                  </BreadcrumbItem>
                </BreadcrumbList>
              </Breadcrumb>
            )}
          </div>

          <div className="flex flex-shrink-0 items-center gap-2 sm:gap-3">
            {isEditMode && isSaving && (
              <span role="status" className="flex items-center gap-1.5 text-xs text-secondary">
                <Spinner size="xs" aria-hidden />
                Saving...
              </span>
            )}
            {isEditMode && (
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <IconButton variant="ghost" aria-label="More options">
                    <MoreVertical aria-hidden />
                  </IconButton>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end" className="min-w-[180px]">
                  <DropdownMenuItem disabled={isCompleting} onSelect={() => handleCompletionToggle()}>
                    {isCompleted ? <RotateCcw aria-hidden /> : <CheckCircle2 aria-hidden />}
                    {isCompleting ? "Updating..." : isCompleted ? "Restore" : "Mark Completed"}
                  </DropdownMenuItem>
                  <DropdownMenuItem variant="destructive" onSelect={() => setShowDeleteConfirm(true)}>
                    <Trash2 aria-hidden />
                    Delete
                  </DropdownMenuItem>
                </DropdownMenuContent>
              </DropdownMenu>
            )}
            <IconButton variant="ghost" onClick={handleClose} aria-label="Close">
              <X aria-hidden />
            </IconButton>
          </div>
        </div>

        {/* Content */}
        <div className="flex min-h-0 flex-1 overflow-hidden">
          <div className="min-h-0 flex-1 overflow-auto">
            <div className="px-4 py-6 sm:px-6 sm:py-8">
              {error && (
                <Alert variant="danger" className="mb-6">
                  {error}
                </Alert>
              )}

              <div className="mb-4 sm:mb-6">
                <Textarea
                  ref={titleRef}
                  autoResize
                  value={title}
                  aria-label={isMilestone ? "Milestone name" : "Event name"}
                  onChange={(e) => {
                    const nextTitle = e.target.value;
                    setTitle(nextTitle);
                    scheduleAutoSave({ title: nextTitle });
                  }}
                  placeholder={isMilestone ? "Milestone name" : "Event name"}
                  rows={1}
                  className="min-h-10 resize-none overflow-hidden rounded-none border-none bg-transparent p-0 text-2xl font-semibold leading-relaxed text-primary shadow-none hover:border-none focus-visible:ring-0 sm:text-3xl"
                />
              </div>

              <div className="mb-6 flex flex-wrap items-center gap-2 sm:mb-8">
                {(isGoal || isCreateMode) && (
                  <DateRangePicker
                    size="sm"
                    aria-label="Dates"
                    placeholder="Date"
                    className="w-auto"
                    value={dateRange}
                    includeEndDate={hasEndDate}
                    endDateToggleLabel="End date"
                    clearable={false}
                    onIncludeEndDateChange={(next) => {
                      setHasEndDate(next);
                      // Turning the end date on starts it at the start date.
                      const nextTarget = next ? targetDate || startDate : "";
                      setTargetDate(nextTarget);
                      scheduleAutoSave({ hasEndDate: next, targetDate: nextTarget });
                    }}
                    onValueChange={(range) => {
                      const { startKey, endKey } = rangeToDateKeys(range, hasEndDate);
                      setStartDate(startKey);
                      setTargetDate(endKey);
                      scheduleAutoSave({ startDate: startKey, targetDate: endKey });
                    }}
                  />
                )}

                {isMilestone && !isCreateMode && (
                  <DateInput
                    size="sm"
                    aria-label="Due date"
                    placeholder="Due Date"
                    wrapperClassName="w-44"
                    value={parseLocalDate(targetDate)}
                    onValueChange={(date) => {
                      const val = toDateKey(date) ?? "";
                      setTargetDate(val);
                      scheduleAutoSave({ targetDate: val });
                    }}
                  />
                )}

                {(isGoal || isCreateMode) && (
                  <ColorSwatchPicker
                    size="sm"
                    aria-label="Color"
                    listboxLabel="Event color"
                    className="w-auto"
                    options={EVENT_COLOR_SWATCHES}
                    value={eventColor}
                    onValueChange={(color) => {
                      if (!isEventColorId(color)) return;
                      setEventColor(color);
                      scheduleAutoSave({ eventColor: color });
                    }}
                  />
                )}

                {(isGoal || isCreateMode) && (
                  <Combobox
                    size="sm"
                    aria-label="Dependency"
                    placeholder="Dependency"
                    searchPlaceholder="Search events..."
                    emptyMessage="No other events"
                    listboxLabel="Depends on"
                    clearable
                    clearLabel="Remove dependency"
                    wrapperClassName="w-auto min-w-[180px] max-w-[260px]"
                    options={dependencyOptions}
                    value={dependencyId || null}
                    onValueChange={(value) => {
                      const next = value ?? "";
                      setDependencyId(next);
                      scheduleAutoSave({ dependencyId: next });
                    }}
                  />
                )}

                {(isGoal || isCreateMode) && (
                  <Chip
                    selected={syncToGoogle}
                    disabled={isSyncingToGoogle}
                    onSelectedChange={(next) => {
                      setSyncToGoogle(next);
                      scheduleAutoSave({ syncToGoogle: next });
                    }}
                    leading={
                      isSyncingToGoogle ? <Spinner size="xs" aria-hidden /> : <GoogleCalendarIcon size={14} />
                    }
                    className="h-8 px-3"
                  >
                    {isSyncingToGoogle
                      ? "Syncing..."
                      : syncToGoogle
                        ? "Synced to Google"
                        : "Sync to Google"}
                  </Chip>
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

          {isEditMode && isGoal && viewingEventId && (
            <MilestoneSidebar
              parentId={viewingEventId}
              milestones={childTasks}
              onMilestoneClick={handleMilestoneClick}
            />
          )}
        </div>

        {/* Footer */}
        <DialogFooter className="px-4 py-3 sm:px-6 sm:py-4">
          {isCreateMode ? (
            <>
              <Button variant="secondary" size="sm" onClick={closeEventFullScreen} disabled={isSaving}>
                Cancel
              </Button>
              <Button
                size="sm"
                disabled={isSaving || isSyncingToGoogle}
                loading={isSaving || isSyncingToGoogle}
                onClick={handleCreate}
              >
                {isSyncingToGoogle ? "Syncing..." : isSaving ? "Creating..." : "Create"}
              </Button>
            </>
          ) : (
            <>
              <Button variant="secondary" size="sm" onClick={handleClose} disabled={isSaving}>
                Done
              </Button>
              <Button size="sm" disabled={isSaving} loading={isSaving} onClick={() => saveChanges()}>
                {isSaving ? "Saving..." : "Save"}
              </Button>
            </>
          )}
        </DialogFooter>

        {isEditMode && (
          <ConfirmDialog
            open={showDeleteConfirm}
            onOpenChange={setShowDeleteConfirm}
            tone="danger"
            title={`Delete ${isMilestone ? "Milestone" : "Event"}`}
            description={`Are you sure you want to delete "${event?.title}"? This action cannot be undone.`}
            confirmLabel="Delete"
            cancelLabel="Cancel"
            onConfirm={handleDelete}
          />
        )}
      </DialogContent>
    </Dialog>
  );
}
