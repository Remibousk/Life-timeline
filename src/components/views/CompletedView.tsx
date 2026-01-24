'use client';

import { useMemo } from 'react';
import { CheckCircle2 } from 'lucide-react';
 import { useTimeline } from '@/contexts/TimelineContext';
 import { useUI } from '@/contexts/UIContext';

 type CompletedItem = {
   id: string;
   type: 'goal' | 'milestone';
   title: string;
   completedAt: string;
   goalId?: string;
   goalTitle?: string;
 };

 export function CompletedView() {
  const { goals, milestones } = useTimeline();
   const { openEventFullScreen, selectGoal } = useUI();

   const completedItems = useMemo<CompletedItem[]>(() => {
     const goalItems = goals
       .filter(goal => goal.status === 'completed' && goal.actualEndDate)
       .map(goal => ({
         id: goal.id,
         type: 'goal' as const,
         title: goal.title,
         completedAt: goal.actualEndDate as string,
       }));

     const goalTitleMap = new Map(goals.map(goal => [goal.id, goal.title]));
     const milestoneItems = milestones
       .filter(milestone => milestone.completed && milestone.completedDate)
       .map(milestone => ({
         id: milestone.id,
         type: 'milestone' as const,
         title: milestone.title,
         completedAt: milestone.completedDate as string,
         goalId: milestone.taskId,
         goalTitle: goalTitleMap.get(milestone.taskId),
       }));

     return [...goalItems, ...milestoneItems].sort(
       (a, b) => new Date(b.completedAt).getTime() - new Date(a.completedAt).getTime()
     );
   }, [goals, milestones]);

   const groupedItems = useMemo(() => {
     return completedItems.reduce<Record<string, CompletedItem[]>>((groups, item) => {
       const dateKey = new Date(item.completedAt).toLocaleDateString('en-US', {
         month: 'short',
         day: 'numeric',
         year: 'numeric',
       });
       if (!groups[dateKey]) {
         groups[dateKey] = [];
       }
       groups[dateKey].push(item);
       return groups;
     }, {});
   }, [completedItems]);

   const sortedGroupKeys = useMemo(() => {
     return Object.keys(groupedItems).sort((a, b) => {
       const timeA = new Date(a).getTime();
       const timeB = new Date(b).getTime();
       return timeB - timeA;
     });
   }, [groupedItems]);

   const formatTime = (dateString: string) => {
     return new Date(dateString).toLocaleTimeString('en-US', {
       hour: 'numeric',
       minute: '2-digit',
     });
   };

  const handleOpen = (item: CompletedItem) => {
    if (item.type === 'goal') {
      selectGoal(item.id);
      openEventFullScreen(item.id, 'goal');
    } else {
      openEventFullScreen(item.id, 'milestone', item.goalId);
    }
  };

   if (completedItems.length === 0) {
     return (
       <div className="flex items-center justify-center h-full">
         <div className="text-center text-[var(--theme-text-low)]">
           <CheckCircle2 className="mx-auto mb-3" size={32} />
           <p className="text-sm">No completed items yet.</p>
         </div>
       </div>
     );
   }

  return (
    <div className="h-full overflow-auto bg-[var(--theme-elevation-default)]">
      <div className="max-w-4xl mx-auto px-4 sm:px-6 py-6 space-y-6">
        {sortedGroupKeys.map(dateKey => (
          <div key={dateKey} className="space-y-2">
             <div className="text-xs font-semibold uppercase tracking-wide text-[var(--theme-text-low)]">
               {dateKey}
             </div>
            <div className="space-y-1.5">
              {groupedItems[dateKey].map(item => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => handleOpen(item)}
                  className="w-full text-left grid grid-cols-[minmax(0,1fr)_120px_90px] gap-4 px-4 py-3 rounded-md hover:bg-[var(--theme-background-neutral-hover)] transition-colors"
                >
                  <div className="min-w-0">
                    <div className="text-sm font-medium text-[var(--theme-text-default)] truncate">
                      {item.title}
                    </div>
                    {item.goalTitle && (
                      <div className="text-xs text-[var(--theme-text-low)] truncate">
                        {item.goalTitle}
                      </div>
                    )}
                  </div>
                  <div className="flex items-center">
                    <span className="text-xs font-semibold px-2 py-0.5 rounded-full bg-[var(--theme-background-neutral-hover)] text-[var(--theme-text-low)]">
                      {item.type === 'goal' ? 'Goal' : 'Milestone'}
                    </span>
                  </div>
                  <div className="flex items-center justify-end text-xs text-[var(--theme-text-low)] text-right">
                    {formatTime(item.completedAt)}
                  </div>
                </button>
              ))}
            </div>
           </div>
         ))}
       </div>
     </div>
   );
 }
