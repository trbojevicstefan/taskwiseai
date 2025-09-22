// src/components/dashboard/explore/DayColumn.tsx
import React from 'react';
import type { DayData, ChatSession } from './types';
import { Badge } from '@/components/ui/badge';
import { ScrollArea } from '@/components/ui/scroll-area';
import { format, isToday, isFuture, isSameDay } from 'date-fns';
import { cn } from '@/lib/utils';
import { motion } from 'framer-motion';
import { Flame } from 'lucide-react';
import type { ExtractedTaskSchema } from '@/types/chat';
import SessionCard from './SessionCard';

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
  onViewDetails: (task: ExtractedTaskSchema, session: ChatSession) => void;
  onHover: (date: Date | null) => void;
  width: string;
}

const getHeatLevel = (taskCount: number) => {
    if (taskCount === 0) return 0;
    if (taskCount <= 2) return 1;
    if (taskCount <= 5) return 2;
    if (taskCount <= 10) return 3;
    if (taskCount <= 20) return 4;
    return 5;
};

const DayColumn: React.FC<DayColumnProps> = ({ day, selectedTaskIds, onToggleTask, onToggleSession, onToggleDay, onViewDetails, onHover, width }) => {
  const isFutureDay = isFuture(day.date) && !isSameDay(day.date, new Date());
  const isTodayDay = isToday(day.date);

  const allTaskIdsInDay = day.sessions.flatMap(session => session.suggestedTasks.flatMap(getTaskAndAllDescendantIds));
  const areAllTasksInDaySelected = allTaskIdsInDay.length > 0 && allTaskIdsInDay.every(id => selectedTaskIds.has(id));
  
  const heatLevel = getHeatLevel(day.totalTasks);

  return (
    <motion.div
      layout
      onHoverStart={() => onHover(day.date)}
      onHoverEnd={() => onHover(null)}
      animate={{ width }}
      transition={{ type: "spring", stiffness: 400, damping: 30 }}
      className={cn(
        "h-full flex flex-col rounded-xl transition-all duration-300 group relative border z-10",
        isTodayDay ? "border-primary/60 shadow-lg" : "border-border/50 shadow-md",
        day.isEmpty && "bg-muted/10 opacity-70",
        !day.isEmpty && "bg-card/50"
      )}
    >
      <div 
        className={cn("flex items-center justify-between p-3 border-b transition-all",
           `heat-level-${heatLevel}-header`
        )}
      >
        <div className="flex items-center gap-2 overflow-hidden">
            <div className="flex flex-col items-center">
              <h3 className={cn("font-semibold text-sm", isFutureDay && "text-muted-foreground")}>{format(day.date, 'E')}</h3>
              <p className={cn("text-2xl font-bold", isFutureDay && "text-muted-foreground")}>{format(day.date, 'd')}</p>
            </div>
            {day.totalTasks > 0 && <Badge variant="destructive" className={cn("transition-opacity border-none", `heat-level-${heatLevel}-badge`)}>{day.totalTasks} Tasks</Badge>}
        </div>
         {day.totalTasks > 0 && (
            <button
                onClick={() => onToggleDay(day, !areAllTasksInDaySelected)}
                className={cn(
                    "flame-button",
                    areAllTasksInDaySelected && "is-lit",
                )}
                aria-label="Select all tasks in day"
            >
                <Flame className={cn("flame-icon", `heat-level-${heatLevel}-icon`)} />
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
                  onViewDetails={onViewDetails}
              />
            ))}
            {day.isEmpty && (
                <div className="text-center text-xs text-muted-foreground py-10">
                    <p>No activity</p>
                </div>
            )}
          </div>
        </ScrollArea>
    </motion.div>
  );
};

export default DayColumn;
