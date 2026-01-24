"use client";

import { useState } from "react";
import { Plus, CheckCircle2, Circle, Calendar, X, ChevronLeft, ChevronRight } from "lucide-react";
import { Milestone } from "@/types/goals";
import { milestonesApi, ApiError } from "@/lib/api";
import { Button } from "@/components/Button";

interface MilestoneSidebarProps {
  goalId: string;
  milestones: Milestone[];
  onMilestoneClick: (milestone: Milestone) => void;
  onMilestoneCreated: () => void;
}

export function MilestoneSidebar({
  goalId,
  milestones,
  onMilestoneClick,
  onMilestoneCreated,
}: MilestoneSidebarProps) {
  const [isAdding, setIsAdding] = useState(false);
  const [newTitle, setNewTitle] = useState("");
  const [newDueDate, setNewDueDate] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [isCollapsed, setIsCollapsed] = useState(false);

  const formatDate = (dateStr: string) => {
    const date = new Date(dateStr);
    return date.toLocaleDateString("en-US", {
      month: "short",
      day: "numeric",
    });
  };

  const handleAddMilestone = async () => {
    if (!newTitle.trim()) {
      setError("Please enter a milestone title");
      return;
    }

    if (!newDueDate) {
      setError("Please select a due date");
      return;
    }

    setError(null);
    setIsSubmitting(true);

    try {
      await milestonesApi.create({
        taskId: goalId,  // Using goalId as taskId for backward compatibility
        title: newTitle.trim(),
        description: "",
        dueDate: new Date(newDueDate).toISOString(),
        completed: false,
        order: milestones.length,
      });

      setNewTitle("");
      setNewDueDate("");
      setIsAdding(false);
      onMilestoneCreated();
    } catch (err) {
      if (err instanceof ApiError) {
        setError(err.message);
      } else if (err instanceof Error) {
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

  const sortedMilestones = [...milestones].sort((a, b) => {
    // Sort by completion status (incomplete first, completed last)
    if (a.completed && !b.completed) return 1;
    if (!a.completed && b.completed) return -1;
    // Then by due date
    return new Date(a.dueDate).getTime() - new Date(b.dueDate).getTime();
  });

  return (
    <div className={`flex flex-col h-full ${isCollapsed ? 'w-12' : 'w-[280px]'} transition-all duration-200`}>
      {/* Header */}
      <div className={`flex items-center justify-between px-4 py-3 border-b border-[var(--theme-border-neutral-default)] ${isCollapsed ? 'px-2' : ''}`}>
        {!isCollapsed && (
          <>
            <h3 className="text-sm font-semibold text-[var(--theme-text-default)]">
              Milestones
            </h3>
            <span className="text-xs text-[var(--theme-text-low)]">
              {milestones.length}
            </span>
          </>
        )}
        <button
          type="button"
          onClick={() => setIsCollapsed(!isCollapsed)}
          className={`p-1 rounded hover:bg-[var(--theme-background-neutral-hover)] transition-colors ${isCollapsed ? 'mx-auto' : ''}`}
          title={isCollapsed ? 'Expand sidebar' : 'Collapse sidebar'}
        >
          {isCollapsed ? (
            <ChevronLeft size={16} className="text-[var(--theme-text-default)]" />
          ) : (
            <ChevronRight size={16} className="text-[var(--theme-text-default)]" />
          )}
        </button>
      </div>

      {/* Milestone List */}
      {!isCollapsed && (
        <div className="flex-1 overflow-y-auto">
          {sortedMilestones.length === 0 && !isAdding ? (
            <div className="px-4 py-6 text-center">
              <p className="text-sm text-[var(--theme-text-low)]">
                No milestones yet
              </p>
            </div>
          ) : (
            <div className="py-2">
              {sortedMilestones.map((milestone) => {
                const isCompleted = milestone.completed;
                const isOverdue =
                  !isCompleted && new Date(milestone.dueDate) < new Date();

                return (
                  <button
                    key={milestone.id}
                    type="button"
                    onClick={() => onMilestoneClick(milestone)}
                    className="w-full px-4 py-2.5 flex items-start gap-3 hover:bg-[var(--theme-background-neutral-hover)] transition-colors text-left"
                  >
                    {/* Status icon */}
                    <div className="flex-shrink-0 mt-0.5">
                      {isCompleted ? (
                        <CheckCircle2
                          size={16}
                          className="text-emerald-500"
                        />
                      ) : (
                        <Circle
                          size={16}
                          className="text-[var(--theme-text-low)]"
                        />
                      )}
                    </div>

                    {/* Content */}
                    <div className="flex-1 min-w-0">
                      <p
                        className={`text-sm font-medium truncate ${
                          isCompleted
                            ? "text-[var(--theme-text-low)] line-through"
                            : "text-[var(--theme-text-default)]"
                        }`}
                      >
                        {milestone.title}
                      </p>
                      <div className="flex items-center gap-1.5 mt-1">
                        <Calendar size={12} className="text-[var(--theme-text-low)]" />
                        <span
                          className={`text-xs ${
                            isOverdue
                              ? "text-[var(--theme-text-danger)]"
                              : "text-[var(--theme-text-low)]"
                          }`}
                        >
                          {formatDate(milestone.dueDate)}
                        </span>
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>
          )}

          {/* Inline Add Form */}
          {isAdding && (
            <div className="px-4 py-3 border-t border-[var(--theme-border-neutral-default)]">
              {error && (
                <p className="text-xs text-[var(--theme-text-danger)] mb-2">
                  {error}
                </p>
              )}
              <input
                type="text"
                value={newTitle}
                onChange={(e) => setNewTitle(e.target.value)}
                placeholder="Milestone title"
                className="w-full px-3 py-2 text-sm bg-[var(--theme-background-input-default)] border border-[var(--theme-border-neutral-default)] rounded-lg text-[var(--theme-text-default)] placeholder:text-[var(--theme-text-low)] focus:outline-none focus:border-[var(--theme-border-neutral-high)]"
                autoFocus
                onKeyDown={(e) => {
                  if (e.key === "Enter" && !e.shiftKey) {
                    e.preventDefault();
                    handleAddMilestone();
                  }
                  if (e.key === "Escape") {
                    handleCancel();
                  }
                }}
              />
              <div className="mt-2">
                <input
                  type="date"
                  value={newDueDate}
                  onChange={(e) => setNewDueDate(e.target.value)}
                  className="w-full px-3 py-2 text-sm bg-[var(--theme-background-input-default)] border border-[var(--theme-border-neutral-default)] rounded-lg text-[var(--theme-text-default)] focus:outline-none focus:border-[var(--theme-border-neutral-high)]"
                />
              </div>
              <div className="flex items-center gap-2 mt-3">
                <Button
                  htmlType="button"
                  variant="primary"
                  size="small"
                  onClick={handleAddMilestone}
                  disabled={isSubmitting}
                  className="flex-1"
                >
                  {isSubmitting ? "Adding..." : "Add"}
                </Button>
                <Button
                  htmlType="button"
                  variant="secondary"
                  size="small"
                  onClick={handleCancel}
                  disabled={isSubmitting}
                  kind="icon-button"
                  icon={<X size={14} />}
                  aria-label="Cancel"
                />
              </div>
            </div>
          )}

          {/* Add Button */}
          {!isAdding && (
            <div className="px-4 py-3 border-t border-[var(--theme-border-neutral-default)]">
              <button
                type="button"
                onClick={() => setIsAdding(true)}
                className="w-full flex items-center justify-center gap-2 px-3 py-2 text-sm font-medium text-[var(--theme-text-default)] bg-[var(--theme-background-neutral-default)] hover:bg-[var(--theme-background-neutral-hover)] border border-[var(--theme-border-neutral-default)] rounded-lg transition-colors"
              >
                <Plus size={16} />
                Add milestone
              </button>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
