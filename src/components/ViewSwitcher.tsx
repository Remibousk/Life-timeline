'use client';

import { AppSidebarGroup, AppSidebarItem } from '@remos/ui';
import { ListTodo, Calendar, GanttChart, CheckCircle } from 'lucide-react';
import type { LucideIcon } from 'lucide-react';
import { useView } from '@/contexts/ViewContext';
import { ViewType } from '@/types/goals';

const VIEWS: { type: ViewType; label: string; icon: LucideIcon }[] = [
  { type: 'timeline', label: 'Timeline', icon: GanttChart },
  { type: 'list', label: 'Tasks', icon: ListTodo },
  { type: 'calendar', label: 'Calendar', icon: Calendar },
  { type: 'completed', label: 'Completed', icon: CheckCircle },
];

/** View navigation items for the app sidebar (must render inside `<AppShell>`). */
export function ViewSwitcher() {
  const { currentView, setCurrentView } = useView();

  return (
    <AppSidebarGroup>
      {VIEWS.map(({ type, label, icon: Icon }) => (
        <AppSidebarItem
          key={type}
          icon={<Icon />}
          label={label}
          active={currentView === type}
          onClick={() => setCurrentView(type)}
        >
          {label}
        </AppSidebarItem>
      ))}
    </AppSidebarGroup>
  );
}
