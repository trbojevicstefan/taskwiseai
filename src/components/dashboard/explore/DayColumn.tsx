// src/components/dashboard/explore/DayColumn.tsx
import React, { useState } from 'react';
import type { DayData } from './types';
import { Card, CardHeader, CardTitle, CardContent } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { ScrollArea } from '@/components/ui/scroll-area';
import { format, isToday, isFuture, isSameDay } from 'date-fns';
import { cn } from '@/lib/utils';
import { AnimatePresence, motion } from 'framer-motion';
import TaskItem from './TaskItem';
import { Checkbox } from '@/components/ui/checkbox';
import { Label } from '@/components/ui/label';
import { ChevronDown, Flame } from 'lucide-react';

const getTaskAndAllDescendantIds = (task: any): string[] => {
  const ids = [task.id];
  if (task.subtasks) {
    task.subtasks.forEach((sub: any) => ids.push(...getTaskAndAllDescendantIds(sub)));
  }
  return ids;
};

interface DayColumnProps {
  day: DayData;
  selectedTaskIds: Set<string>;
  onToggleTask: (taskId: string, isSelected: boolean) => void;
  onToggleSession: (session: any, isSelected: boolean) => void;
  onToggleDay: (day: DayData, isSelected: boolean) => void;
  isExpanded: boolean;
}

const SessionCard: React.FC<{
  session: DayData['sessions'][0];
  selectedTaskIds: Set<string>;
  onToggleSession: (session: any, isSelected: boolean) => void;
  onToggleTask: (taskId: string, isSelected: boolean) => void;
}> = ({ session, selectedTaskIds, onToggleSession, onToggleTask }) => {
  const [isTasksVisible, setIsTasksVisible] = useState(false); // Default to collapsed

  const allTaskIdsInSession = session.suggestedTasks.flatMap(getTaskAndAllDescendantIds);
  const areAllTasksInSessionSelected = allTaskIdsInSession.length > 0 && allTaskIdsInSession.every((id: string) => selectedTaskIds.has(id));

  const handleToggleSession = (e: React.MouseEvent) => {
    e.stopPropagation();
    onToggleSession(session, !areAllTasksInSessionSelected);
  };
  
  return (
     <Card className="shadow-md bg-background/70 backdrop-blur-sm">
      <CardHeader 
        className="p-3 flex flex-row items-center justify-between space-y-0 cursor-pointer"
        onClick={() => setIsTasksVisible(!isTasksVisible)}
      >
        <div className="flex items-center gap-2 min-w-0">
            <ChevronDown className={cn("h-4 w-4 transition-transform text-muted-foreground", !isTasksVisible && "-rotate-90")} />
            <CardTitle className="text-sm font-semibold truncate" title={session.title}>
              {`Chat: ${session.title}`}
            </CardTitle>
        </div>
        <div className="flex items-center space-x-2" onClick={handleToggleSession}>
          <button
              className={cn(
                  "flame-button",
                  areAllTasksInSessionSelected && "is-lit",
              )}
              aria-label='Select all tasks in session'
          >
              <Flame className="flame-icon" />
          </button>
        </div>
      </CardHeader>
      <AnimatePresence initial={false}>
        {isTasksVisible && (
          <motion.div
            key="content"
            initial="collapsed"
            animate="open"
            exit="collapsed"
            variants={{
              open: { opacity: 1, height: "auto" },
              collapsed: { opacity: 0, height: 0 }
            }}
            transition={{ duration: 0.3, ease: "easeInOut" }}
            className="overflow-hidden"
          >
            {session.suggestedTasks && session.suggestedTasks.length > 0 && (
              <CardContent className="p-3 border-t">
                <div className="space-y-1 text-sm">
                  {session.suggestedTasks.map((task: any) => (
                    <TaskItem key={task.id} task={task} selectedIds={selectedTaskIds} onToggle={onToggleTask} />
                  ))}
                </div>
              </CardContent>
            )}
          </motion.div>
        )}
      </AnimatePresence>
    </Card>
  );
};

const getHeatLevel = (taskCount: number) => {
    if (taskCount === 0) return 0;
    if (taskCount <= 2) return 1;
    if (taskCount <= 5) return 2;
    if (taskCount <= 10) return 3;
    if (taskCount <= 20) return 4;
    return 5;
};


const DayColumn: React.FC<DayColumnProps> = ({ day, selectedTaskIds, onToggleTask, onToggleSession, onToggleDay, isExpanded }) => {
  const isFutureDay = isFuture(day.date) && !isSameDay(day.date, new Date());
  const isTodayDay = isToday(day.date);

  const allTaskIdsInDay = day.sessions.flatMap(session => session.suggestedTasks.flatMap(getTaskAndAllDescendantIds));
  const areAllTasksInDaySelected = allTaskIdsInDay.length > 0 && allTaskIdsInDay.every(id => selectedTaskIds.has(id));
  
  const heatLevel = getHeatLevel(day.totalTasks);

  return (
    <motion.div
      layout
      transition={{ type: "spring", stiffness: 400, damping: 40 }}
      className={cn(
        "h-full flex flex-col rounded-lg transition-all duration-300 group relative border",
        isTodayDay ? "border-primary/60 shadow-lg" : "border-border/50",
        day.isEmpty && "bg-muted/10 opacity-70",
        !day.isEmpty && "bg-card/50",
        isExpanded && "shadow-2xl z-10 scale-105"
      )}
    >
      <div 
        className={cn("flex items-center justify-between p-3 border-b transition-all",
           heatLevel === 5 && 'bg-gradient-to-b from-amber-500/20 to-transparent',
           heatLevel === 4 && 'bg-gradient-to-b from-amber-500/15 to-transparent',
           heatLevel === 3 && 'bg-gradient-to-b from-amber-500/10 to-transparent',
        )}
      >
        <div className="flex items-center gap-2 overflow-hidden">
            <div className="flex flex-col items-center">
              <h3 className={cn("font-semibold text-sm", isFutureDay && "text-muted-foreground", isExpanded && "text-base")}>{format(day.date, 'E')}</h3>
              <p className={cn("text-2xl font-bold", isFutureDay && "text-muted-foreground", isExpanded && "text-3xl")}>{format(day.date, 'd')}</p>
            </div>
            {day.totalTasks > 0 && <Badge variant={isTodayDay ? "default" : "secondary"} className={cn("transition-opacity bg-chart-2/20 text-chart-2 border-chart-2/30 hover:bg-chart-2/30", `text-orange-500`)}>{day.totalTasks} Tasks</Badge>}
        </div>
         {day.totalTasks > 0 && (
            <button
                onClick={() => onToggleDay(day, !areAllTasksInDaySelected)}
                className={cn(
                    "flame-button",
                    areAllTasksInDaySelected && "is-lit",
                    `heat-level-${heatLevel}`
                )}
                aria-label="Select all tasks in day"
            >
                <Flame className={cn("flame-icon",
                    heatLevel >= 5 && 'h-6 w-6',
                    heatLevel === 4 && 'h-5 w-5',
                )} />
            </button>
        )}
      </div>
      <ScrollArea className="flex-1 overflow-hidden">
          <div className="p-3 space-y-4">
            {day.sessions.map(session => (
              <SessionCard
                  key={session.id}
                  session={session}
                  selectedTaskIds={selectedTaskIds}
                  onToggleSession={onToggleSession}
                  onToggleTask={onToggleTask}
              />
            ))}
          </div>
        </ScrollArea>
    </motion.div>
  );
};

export default DayColumn;
