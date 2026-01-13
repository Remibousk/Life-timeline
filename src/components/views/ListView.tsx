'use client';

import { useTimeline } from '@/contexts/TimelineContext';
import { useUI } from '@/contexts/UIContext';
import { useView } from '@/contexts/ViewContext';
import { GoalWithMilestones } from '@/types/goals';
import { Plus, ChevronUp, ChevronDown, ChevronsUpDown } from 'lucide-react';
import { Button } from '@/components/Button';
import { useState, useMemo } from 'react';

type SortField = 'title' | 'startDate' | 'targetDate' | 'milestones';
type SortDirection = 'asc' | 'desc';

export function ListView() {
  const { getGoalsWithMilestones } = useTimeline();
  const { openAddEventModal, selectGoal } = useUI();
  const { filters } = useView();
  
  const [sortField, setSortField] = useState<SortField>('startDate');
  const [sortDirection, setSortDirection] = useState<SortDirection>('desc');
  
  const goals = getGoalsWithMilestones();
  
  // Apply filters
  const filteredGoals = useMemo(() => {
    return goals.filter(goal => {
      if (filters.searchQuery && !goal.title.toLowerCase().includes(filters.searchQuery.toLowerCase())) {
        return false;
      }
      return true;
    });
  }, [goals, filters]);
  
  // Sort goals
  const sortedGoals = useMemo(() => {
    const sorted = [...filteredGoals].sort((a, b) => {
      let comparison = 0;
      
      switch (sortField) {
        case 'title':
          comparison = a.title.localeCompare(b.title);
          break;
        case 'startDate':
          comparison = new Date(a.startDate).getTime() - new Date(b.startDate).getTime();
          break;
        case 'targetDate':
          comparison = new Date(a.targetDate).getTime() - new Date(b.targetDate).getTime();
          break;
        case 'milestones':
          comparison = a.milestones.length - b.milestones.length;
          break;
      }
      
      return sortDirection === 'asc' ? comparison : -comparison;
    });
    
    return sorted;
  }, [filteredGoals, sortField, sortDirection]);
  
  const handleSort = (field: SortField) => {
    if (sortField === field) {
      setSortDirection(prev => prev === 'asc' ? 'desc' : 'asc');
    } else {
      setSortField(field);
      setSortDirection('asc');
    }
  };
  
  const handleGoalClick = (goal: GoalWithMilestones) => {
    selectGoal(goal.id);
    openAddEventModal(goal.id);
  };
  
  const SortIcon = ({ field }: { field: SortField }) => {
    if (sortField !== field) {
      return <ChevronsUpDown size={14} className="text-[var(--theme-icon-disabled)]" />;
    }
    return sortDirection === 'asc' 
      ? <ChevronUp size={14} className="text-[var(--theme-icon-default)]" />
      : <ChevronDown size={14} className="text-[var(--theme-icon-default)]" />;
  };
  
  const formatDate = (dateString: string) => {
    return new Date(dateString).toLocaleDateString('en-US', {
      month: 'short',
      day: 'numeric',
      year: 'numeric',
    });
  };

  return (
    <div className="flex flex-col h-full p-6">
      <div className="bg-[var(--theme-elevation-low)] rounded-lg border border-[var(--theme-border-neutral-default)] shadow-sm overflow-hidden flex flex-col flex-1">
        {/* Table header */}
        <div className="bg-[var(--theme-background-neutral-default)] border-b border-[var(--theme-border-neutral-default)]">
          <div className="grid grid-cols-[1fr_140px_140px_100px] gap-4 px-4 py-3 text-xs font-semibold text-[var(--theme-text-low)] uppercase tracking-wide">
            <button
              onClick={() => handleSort('title')}
              className="flex items-center gap-1.5 hover:text-[var(--theme-text-default)] transition-colors text-left"
            >
              Title <SortIcon field="title" />
            </button>
            <button
              onClick={() => handleSort('startDate')}
              className="flex items-center gap-1.5 hover:text-[var(--theme-text-default)] transition-colors"
            >
              Start Date <SortIcon field="startDate" />
            </button>
            <button
              onClick={() => handleSort('targetDate')}
              className="flex items-center gap-1.5 hover:text-[var(--theme-text-default)] transition-colors"
            >
              Target Date <SortIcon field="targetDate" />
            </button>
            <button
              onClick={() => handleSort('milestones')}
              className="flex items-center gap-1.5 hover:text-[var(--theme-text-default)] transition-colors"
            >
              Milestones <SortIcon field="milestones" />
            </button>
          </div>
        </div>
        
        {/* Table body */}
        <div className="flex-1 overflow-auto">
          {sortedGoals.length === 0 ? (
            <div className="flex flex-col items-center justify-center h-64 text-[var(--theme-text-low)]">
              <p className="mb-4">No goals found</p>
              <Button
                onClick={() => openAddEventModal()}
                variant="secondary"
                size="small"
                icon={<Plus size={16} />}
              >
                Add your first goal
              </Button>
            </div>
          ) : (
            <div className="divide-y divide-[var(--theme-border-neutral-low)]">
              {sortedGoals.map(goal => {
                const completedMilestones = goal.milestones.filter(m => m.status === 'completed').length;
                const totalMilestones = goal.milestones.length;
                
                return (
                  <div
                    key={goal.id}
                    onClick={() => handleGoalClick(goal)}
                    className="grid grid-cols-[1fr_140px_140px_100px] gap-4 px-4 py-3 hover:bg-[var(--theme-background-neutral-hover)] cursor-pointer transition-colors items-center"
                  >
                    {/* Title with color indicator */}
                    <div className="flex items-center gap-3 min-w-0">
                      <div
                        className="w-3 h-3 rounded-full flex-shrink-0"
                        style={{ backgroundColor: goal.color || '#6b7280' }}
                      />
                      <div className="min-w-0">
                        <p className="font-medium text-[var(--theme-text-default)] truncate">{goal.title}</p>
                        {goal.description && (
                          <p className="text-xs text-[var(--theme-text-low)] truncate">{goal.description}</p>
                        )}
                      </div>
                    </div>
                    
                    {/* Start Date */}
                    <div className="text-sm text-[var(--theme-text-low)]">
                      {formatDate(goal.startDate)}
                    </div>
                    
                    {/* Target Date */}
                    <div className="text-sm text-[var(--theme-text-low)]">
                      {formatDate(goal.targetDate)}
                    </div>
                    
                    {/* Milestones */}
                    <div className="text-sm text-[var(--theme-text-low)]">
                      {totalMilestones > 0 ? (
                        <span>
                          <span className="font-medium">{completedMilestones}</span>
                          <span className="text-[var(--theme-text-disabled)]">/{totalMilestones}</span>
                        </span>
                      ) : (
                        <span className="text-[var(--theme-text-disabled)]">—</span>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
        
        {/* Footer with add button */}
        <div className="border-t border-[var(--theme-border-neutral-default)] px-4 py-3 bg-[var(--theme-background-neutral-default)]">
          <Button
            onClick={() => openAddEventModal()}
            variant="tertiary"
            size="small"
            className="text-[var(--theme-text-low)] hover:text-[var(--theme-text-default)]"
            icon={<Plus size={16} />}
          >
            Add Goal
          </Button>
        </div>
      </div>
    </div>
  );
}
