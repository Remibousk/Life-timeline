'use client';

import { useView } from '@/contexts/ViewContext';
import { ViewType } from '@/types/goals';
import { List, Calendar, GanttChart } from 'lucide-react';
import type { LucideIcon } from 'lucide-react';
import { Button } from '@/components/Button';

const VIEWS: { type: ViewType; label: string; icon: LucideIcon }[] = [
  { type: 'timeline', label: 'Timeline', icon: GanttChart },
  { type: 'list', label: 'List', icon: List },
  { type: 'calendar', label: 'Calendar', icon: Calendar },
];

export function ViewSwitcher() {
  const { currentView, setCurrentView } = useView();
  
  return (
    <div className="flex gap-2 bg-[var(--theme-background-neutral-default)] p-1 rounded-lg">
      {VIEWS.map(({ type, label, icon: Icon }) => (
        <Button
          key={type}
          onClick={() => setCurrentView(type)}
          variant={currentView === type ? 'primary' : 'text-subtle'}
          size="small"
          className={`flex items-center gap-2 px-4 py-2 rounded-md transition-all ${
            currentView === type
              ? 'bg-[var(--theme-elevation-low)] shadow-sm text-[var(--theme-text-default)] font-semibold'
              : 'text-[var(--theme-text-low)] hover:text-[var(--theme-text-default)] hover:bg-[var(--theme-background-neutral-hover)]'
          }`}
          icon={<Icon size={18} />}
        >
          <span className="text-sm">{label}</span>
        </Button>
      ))}
    </div>
  );
}
