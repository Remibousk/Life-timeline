'use client';

import { useView } from '@/contexts/ViewContext';
import { ViewType } from '@/types/goals';
import { ListTodo, Calendar, GanttChart, CheckCircle } from 'lucide-react';
import type { LucideIcon } from 'lucide-react';
import { Button } from '@/components/Button';

const VIEWS: { type: ViewType; label: string; icon: LucideIcon }[] = [
  { type: 'timeline', label: 'Timeline', icon: GanttChart },
  { type: 'list', label: 'Tasks', icon: ListTodo },
  { type: 'calendar', label: 'Calendar', icon: Calendar },
  { type: 'completed', label: 'Completed', icon: CheckCircle },
];

interface ViewSwitcherProps {
  orientation?: 'horizontal' | 'vertical';
}

export function ViewSwitcher({ orientation = 'vertical' }: ViewSwitcherProps) {
  const { currentView, setCurrentView } = useView();
  
  const isVertical = orientation === 'vertical';
  
  return (
    <div className={`
      flex gap-1
      ${isVertical ? 'flex-col' : 'flex-row bg-[var(--theme-background-neutral-default)] p-1 rounded-lg'}
    `}>
      {VIEWS.map(({ type, label, icon: Icon }) => (
        <Button
          key={type}
          onClick={() => setCurrentView(type)}
          variant="text-subtle"
          size="small"
          className={`
            ${isVertical ? 'w-full justify-start' : ''}
            ${currentView === type ? '!bg-[var(--theme-background-neutral-pressed)] text-[var(--theme-text-high)] font-semibold' : ''}
          `}
          icon={<Icon size={18} />}
        >
          {label}
        </Button>
      ))}
    </div>
  );
}
