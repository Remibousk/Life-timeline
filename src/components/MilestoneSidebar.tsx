"use client";

import { useState, useMemo } from "react";
import { Plus, CheckCircle2, Circle, Calendar, X, ChevronLeft, ChevronRight } from "lucide-react";
import { Task } from "@/types/goals";
import { useTimeline } from "@/contexts/TimelineContext";
import { ApiError } from "@/lib/api";
import { localEscapeProps } from "@/lib/dialog";
import { toDateKey, formatDisplayDate, isDateOverdue, parseLocalDate } from "@/lib/dates";
import { Button, DateInput, EmptyState, IconButton, Input, Tooltip, cn } from "@remos/ui";

interface MilestoneSidebarProps {
  parentId: string;
  milestones: Task[];
  onMilestoneClick: (milestone: Task) => void;
}

export function MilestoneSidebar({
  parentId,
  milestones,
  onMilestoneClick,
}: MilestoneSidebarProps) {
  const { createTask } = useTimeline();
  const [isAdding, setIsAdding] = useState(false);
  const [newTitle, setNewTitle] = useState("");
  const [newDueDate, setNewDueDate] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [isCollapsed, setIsCollapsed] = useState(false);

  const handleAddMilestone = async () => {
    if (!newTitle.trim()) {
      setError("Please enter a milestone title");
      return;
    }

    const dueKey = toDateKey(newDueDate);
    if (!dueKey) {
      setError("Please select a due date");
      return;
    }

    setError(null);
    setIsSubmitting(true);

    try {
      await createTask({
        parentId,
        title: newTitle.trim(),
        description: "",
        targetDate: dueKey,
        completed: false,
        order: milestones.length,
        tags: [],
        dependencies: [],
      });

      setNewTitle("");
      setNewDueDate("");
      setIsAdding(false);
    } catch (err) {
      if (err instanceof ApiError || err instanceof Error) {
        setError(err.message);
      } else {
        setError("Failed to create milestone");
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleCancel = () => {
    setIsAdding(false);
    setNewTitle("");
    setNewDueDate("");
    setError(null);
  };

  const sortedMilestones = useMemo(() => {
    return [...milestones].sort((a, b) => {
      if (a.completed && !b.completed) return 1;
      if (!a.completed && b.completed) return -1;
      const aKey = toDateKey(a.targetDate) ?? a.createdAt;
      const bKey = toDateKey(b.targetDate) ?? b.createdAt;
      return aKey.localeCompare(bKey);
    });
  }, [milestones]);

  return (
    <aside
      aria-label="Milestones"
      className={cn(
        "flex h-full flex-shrink-0 flex-col border-l border-subtle transition-[width] duration-200 motion-reduce:transition-none",
        isCollapsed ? "w-12" : "w-[280px]"
      )}
    >
      <div
        className={cn(
          "flex items-center justify-between border-b border-subtle py-3",
          isCollapsed ? "px-2" : "px-4"
        )}
      >
        {!isCollapsed && (
          <>
            <h3 className="text-sm font-semibold text-primary">Milestones</h3>
            <span className="ml-auto mr-2 text-xs tabular-nums text-secondary">{milestones.length}</span>
          </>
        )}
        <Tooltip content={isCollapsed ? "Expand milestones" : "Collapse milestones"}>
          <IconButton
            variant="ghost"
            size="sm"
            onClick={() => setIsCollapsed(!isCollapsed)}
            className={isCollapsed ? "mx-auto" : undefined}
            aria-label={isCollapsed ? "Expand milestones" : "Collapse milestones"}
            aria-expanded={!isCollapsed}
          >
            {isCollapsed ? <ChevronLeft aria-hidden /> : <ChevronRight aria-hidden />}
          </IconButton>
        </Tooltip>
      </div>

      {!isCollapsed && (
        <div className="flex-1 overflow-y-auto">
          {sortedMilestones.length === 0 && !isAdding ? (
            <EmptyState size="sm" description="No milestones yet" />
          ) : (
            <div className="py-2">
              {sortedMilestones.map((milestone) => {
                const isCompleted = milestone.completed;
                const overdue = !isCompleted && isDateOverdue(milestone.targetDate);
                const formattedDate = formatDisplayDate(milestone.targetDate, "MMM d");

                return (
                  <button
                    key={milestone.id}
                    type="button"
                    onClick={() => onMilestoneClick(milestone)}
                    className="flex w-full items-start gap-3 px-4 py-2.5 text-left transition-colors hover:bg-gray-a3 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-focus"
                  >
                    <div className="flex-shrink-0 mt-0.5">
                      {isCompleted ? (
                        <CheckCircle2 aria-label="Completed" size={16} className="text-success-text" />
                      ) : (
                        <Circle aria-hidden size={16} className="text-tertiary" />
                      )}
                    </div>
                    <div className="flex-1 min-w-0">
                      <p
                        className={cn(
                          "truncate text-sm font-medium",
                          isCompleted ? "text-secondary line-through" : "text-primary"
                        )}
                      >
                        {milestone.title}
                      </p>
                      {formattedDate && (
                        <div className="flex items-center gap-1.5 mt-1">
                          <Calendar aria-hidden size={12} className="text-secondary" />
                          <span
                            className={cn("text-xs", overdue ? "text-danger-text" : "text-secondary")}
                          >
                            {formattedDate}
                          </span>
                        </div>
                      )}
                    </div>
                  </button>
                );
              })}
            </div>
          )}

          {isAdding && (
            <div className="border-t border-subtle px-4 py-3">
              {error && (
                <p role="alert" className="mb-2 text-xs text-danger-text">
                  {error}
                </p>
              )}
              <Input
                {...localEscapeProps}
                size="sm"
                aria-label="Milestone title"
                type="text"
                value={newTitle}
                onChange={(e) => setNewTitle(e.target.value)}
                placeholder="Milestone title"
                autoFocus
                onKeyDown={(e) => {
                  if (e.key === "Enter" && !e.shiftKey) {
                    e.preventDefault();
                    handleAddMilestone();
                  }
                  if (e.key === "Escape") {
                    e.preventDefault();
                    e.stopPropagation();
                    handleCancel();
                  }
                }}
              />
              <div className="mt-2">
                <DateInput
                  size="sm"
                  aria-label="Due date"
                  placeholder="Due date"
                  value={parseLocalDate(newDueDate)}
                  onValueChange={(date) => setNewDueDate(toDateKey(date) ?? "")}
                />
              </div>
              <div className="flex items-center gap-2 mt-3">
                <Button
                  size="sm"
                  onClick={handleAddMilestone}
                  disabled={isSubmitting}
                  loading={isSubmitting}
                  className="flex-1"
                >
                  {isSubmitting ? "Adding..." : "Add"}
                </Button>
                <IconButton
                  size="md"
                  onClick={handleCancel}
                  disabled={isSubmitting}
                  aria-label="Cancel"
                >
                  <X aria-hidden />
                </IconButton>
              </div>
            </div>
          )}

          {!isAdding && (
            <div className="border-t border-subtle px-4 py-3">
              <Button variant="tertiary" size="sm" className="w-full" onClick={() => setIsAdding(true)}>
                <Plus aria-hidden className="size-4" />
                Add milestone
              </Button>
            </div>
          )}
        </div>
      )}
    </aside>
  );
}
