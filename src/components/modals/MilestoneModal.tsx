'use client';

import { FormEvent, useEffect, useMemo, useState } from 'react';
import { X, AlertCircle, Trash2 } from 'lucide-react';
import { useUI } from '@/contexts/UIContext';
import { useTimeline } from '@/contexts/TimelineContext';
import { GoalStatus } from '@/types/goals';
import { milestonesApi, ApiError } from '@/lib/api';
import { createMilestoneSchema, updateMilestoneSchema } from '@/lib/schemas';
import { Button } from '@/components/Button';
import { ConfirmDialog } from './ConfirmDialog';

interface MilestoneFormData {
  goalId: string;
  title: string;
  description: string;
  dueDate: string; // yyyy-mm-dd
  status: GoalStatus;
  progress: number;
}

export function MilestoneModal() {
  const {
    isMilestoneModalOpen,
    closeMilestoneModal,
    editingMilestoneId,
    selectedGoalId,
  } = useUI();
  const { goals, milestones, refreshData } = useTimeline();

  const editingMilestone = useMemo(
    () =>
      editingMilestoneId
        ? milestones.find((m) => m.id === editingMilestoneId) || null
        : null,
    [editingMilestoneId, milestones]
  );

  const defaultGoalId = useMemo(() => {
    if (editingMilestone) return editingMilestone.goalId;
    if (selectedGoalId && goals.some((g) => g.id === selectedGoalId)) {
      return selectedGoalId;
    }
    return goals[0]?.id ?? '';
  }, [editingMilestone, selectedGoalId, goals]);

  const defaultDates = useMemo(
    () => ({
      dueDate: new Date(
        new Date().getTime() + 30 * 24 * 60 * 60 * 1000
      )
        .toISOString()
        .split('T')[0],
    }),
    []
  );

  const initialFormData = useMemo<MilestoneFormData>(() => {
    if (editingMilestone) {
      return {
        goalId: editingMilestone.goalId,
        title: editingMilestone.title,
        description: editingMilestone.description,
        dueDate: editingMilestone.dueDate.split('T')[0],
        status: editingMilestone.status,
        progress: editingMilestone.progress,
      };
    }

    return {
      goalId: defaultGoalId,
      title: '',
      description: '',
      dueDate: defaultDates.dueDate,
      status: 'not-started',
      progress: 0,
    };
  }, [editingMilestone, defaultGoalId, defaultDates]);

  const [formData, setFormData] = useState<MilestoneFormData>(initialFormData);
  const [error, setError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false);

  useEffect(() => {
    setFormData(initialFormData);
    setError(null);
  }, [initialFormData]);

  if (!isMilestoneModalOpen) return null;

  const hasGoals = goals.length > 0;

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!hasGoals) return;

    setError(null);
    setIsSubmitting(true);

    const payload = {
      goalId: formData.goalId,
      title: formData.title,
      description: formData.description,
      dueDate: new Date(formData.dueDate).toISOString(),
      status: formData.status,
      progress: formData.progress,
    };

    try {
      if (editingMilestoneId) {
        updateMilestoneSchema.parse(payload);
        await milestonesApi.update(editingMilestoneId, payload);
      } else {
        // Add order for new milestones
        const goalMilestones = milestones.filter(m => m.goalId === formData.goalId);
        const createPayload = { ...payload, order: goalMilestones.length };
        createMilestoneSchema.parse(createPayload);
        await milestonesApi.create(createPayload);
      }

      await refreshData();
      closeMilestoneModal();
    } catch (err) {
      if (err instanceof ApiError) {
        setError(err.message);
      } else if (err instanceof Error) {
        setError(err.message);
      } else {
        setError('Failed to save milestone. Please try again.');
      }
      console.error('Error saving milestone:', err);
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleDelete = async () => {
    if (!editingMilestoneId) return;

    setError(null);
    setIsSubmitting(true);

    try {
      await milestonesApi.delete(editingMilestoneId);
      await refreshData();
      setShowDeleteConfirm(false);
      closeMilestoneModal();
    } catch (err) {
      if (err instanceof ApiError) {
        setError(err.message);
      } else if (err instanceof Error) {
        setError(err.message);
      } else {
        setError('Failed to delete milestone. Please try again.');
      }
      console.error('Error deleting milestone:', err);
      setShowDeleteConfirm(false);
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
      <div className="bg-[var(--theme-elevation-low)] rounded-lg shadow-2xl w-full max-w-xl max-h-[90vh] overflow-auto">
        {/* Header */}
        <div className="sticky top-0 bg-[var(--theme-elevation-low)] border-b border-[var(--theme-border-neutral-default)] px-6 py-4 flex items-center justify-between">
          <h2 className="text-xl font-bold text-[var(--theme-text-default)]">
            {editingMilestoneId ? 'Edit Milestone' : 'Create New Milestone'}
          </h2>
          <Button
            kind="icon-button"
            size="small"
            variant="text-subtle"
            onClick={closeMilestoneModal}
            className="p-1 hover:bg-[var(--theme-background-neutral-hover)] rounded-full transition-colors"
            icon={<X size={20} />}
            aria-label="Close"
          />
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-4">
          {error && (
            <div className="flex items-start gap-3 p-4 bg-[var(--theme-background-danger-default)] border border-[var(--theme-border-danger)] rounded-lg">
              <AlertCircle className="text-[var(--theme-icon-danger)] flex-shrink-0 mt-0.5" size={20} />
              <div className="flex-1">
                <h4 className="font-semibold text-[var(--theme-text-danger)] text-sm">Error</h4>
                <p className="text-[var(--theme-text-danger)] text-sm mt-1">{error}</p>
              </div>
            </div>
          )}

          {!hasGoals && (
            <div className="p-4 bg-[var(--theme-background-neutral-default)] border border-[var(--theme-border-neutral-default)] rounded-lg text-sm text-[var(--theme-text-default)]">
              You need to create a goal before adding milestones.
            </div>
          )}

          {hasGoals && (
            <>
              <div>
                <label className="block text-sm font-medium text-[var(--theme-text-default)] mb-1">
                  Goal *
                </label>
                <select
                  required
                  value={formData.goalId}
                  onChange={(e) =>
                    setFormData({ ...formData, goalId: e.target.value })
                  }
                  className="w-full px-3 py-2 border border-[var(--theme-border-neutral-default)] rounded-lg bg-[var(--theme-background-input-default)] text-[var(--theme-text-default)] focus:ring-2 focus:ring-[var(--theme-border-brand)] focus:border-transparent text-sm"
                >
                  {goals.map((goal) => (
                    <option key={goal.id} value={goal.id}>
                      {goal.title}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-sm font-medium text-[var(--theme-text-default)] mb-1">
                  Title *
                </label>
                <input
                  type="text"
                  required
                  value={formData.title}
                  onChange={(e) =>
                    setFormData({ ...formData, title: e.target.value })
                  }
                  className="w-full px-3 py-2 border border-[var(--theme-border-neutral-default)] rounded-lg bg-[var(--theme-background-input-default)] text-[var(--theme-text-default)] focus:ring-2 focus:ring-[var(--theme-border-brand)] focus:border-transparent"
                  placeholder="Enter milestone title"
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-[var(--theme-text-default)] mb-1">
                  Description
                </label>
                <textarea
                  value={formData.description}
                  onChange={(e) =>
                    setFormData({ ...formData, description: e.target.value })
                  }
                  rows={3}
                  className="w-full px-3 py-2 border border-[var(--theme-border-neutral-default)] rounded-lg bg-[var(--theme-background-input-default)] text-[var(--theme-text-default)] focus:ring-2 focus:ring-[var(--theme-border-brand)] focus:border-transparent resize-none"
                  placeholder="Describe this milestone"
                />
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium text-[var(--theme-text-default)] mb-1">
                    Due Date *
                  </label>
                  <input
                    type="date"
                    required
                    value={formData.dueDate}
                    onChange={(e) =>
                      setFormData({ ...formData, dueDate: e.target.value })
                    }
                    className="w-full px-3 py-2 border border-[var(--theme-border-neutral-default)] rounded-lg bg-[var(--theme-background-input-default)] text-[var(--theme-text-default)] focus:ring-2 focus:ring-[var(--theme-border-brand)] focus:border-transparent"
                  />
                </div>

                <div>
                  <label className="block text-sm font-medium text-[var(--theme-text-default)] mb-1">
                    Status
                  </label>
                  <select
                    value={formData.status}
                    onChange={(e) =>
                      setFormData({
                        ...formData,
                        status: e.target.value as GoalStatus,
                      })
                    }
                    className="w-full px-3 py-2 border border-[var(--theme-border-neutral-default)] rounded-lg bg-[var(--theme-background-input-default)] text-[var(--theme-text-default)] focus:ring-2 focus:ring-[var(--theme-border-brand)] focus:border-transparent capitalize"
                  >
                    <option value="not-started">Not Started</option>
                    <option value="in-progress">In Progress</option>
                    <option value="completed">Completed</option>
                    <option value="on-hold">On Hold</option>
                    <option value="cancelled">Cancelled</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-sm font-medium text-[var(--theme-text-default)] mb-1">
                  Progress ({formData.progress}%)
                </label>
                <input
                  type="range"
                  min="0"
                  max="100"
                  value={formData.progress}
                  onChange={(e) =>
                    setFormData({
                      ...formData,
                      progress: parseInt(e.target.value, 10),
                    })
                  }
                  className="w-full"
                />
              </div>
            </>
          )}

          <div className="flex gap-3 pt-4 border-t border-[var(--theme-border-neutral-default)]">
            {editingMilestoneId && (
              <Button
                htmlType="button"
                onClick={() => setShowDeleteConfirm(true)}
                disabled={isSubmitting}
                variant="danger"
                size="small"
                className="px-4 py-2 flex items-center gap-2"
                icon={<Trash2 size={16} />}
              >
                Delete
              </Button>
            )}
            <div className="flex-1" />
            <Button
              htmlType="button"
              onClick={closeMilestoneModal}
              disabled={isSubmitting}
              variant="secondary"
              size="small"
              className="px-4 py-2"
            >
              Cancel
            </Button>
            <Button
              htmlType="submit"
              disabled={isSubmitting || !hasGoals}
              variant="primary"
              size="small"
              className="px-4 py-2"
            >
              {isSubmitting
                ? 'Saving...'
                : editingMilestoneId
                  ? 'Save Changes'
                  : 'Create Milestone'}
            </Button>
          </div>
        </form>

        <ConfirmDialog
          isOpen={showDeleteConfirm}
          title="Delete Milestone"
          message={`Are you sure you want to delete "${editingMilestone?.title}"? This action cannot be undone.`}
          confirmLabel="Delete"
          cancelLabel="Cancel"
          onConfirm={handleDelete}
          onCancel={() => setShowDeleteConfirm(false)}
          variant="danger"
        />
      </div>
    </div>
  );
}
