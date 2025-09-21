// src/components/dashboard/explore/DayColumn.tsx
import React, { useState } from 'react';
import type { DayData, ChatSession } from './types';
import { Card, CardHeader, CardTitle, CardContent } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { ScrollArea } from '@/components/ui/scroll-area';
import { format, isToday, isFuture, isSameDay } from 'date-fns';
import { cn } from '@/lib/utils';
import { AnimatePresence, motion } from 'framer-motion';
import TaskItem from './TaskItem';
import { ChevronDown, Flame } from 'lucide-react';
import type { ExtractedTaskSchema } from '@/types/chat';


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
  isExpanded: boolean;
}

const SessionCard: React.FC<{
  session: DayData['sessions'][0];
  selectedTaskIds: Set<string>;
  onToggleSession: (session: any, isSelected: boolean) => void;
  onToggleTask: (taskId: string, isSelected: boolean) => void;
  onViewDetails: (task: ExtractedTaskSchema, session: ChatSession) => void;
}> = ({ session, selectedTaskIds, onToggleSession, onToggleTask, onViewDetails }) => {
  const [isTasksVisible, setIsTasksVisible] = useState(false); // Default to collapsed

  const allTaskIdsInSession = session.suggestedTasks.flatMap(getTaskAndAllDescendantIds);
  const selectedTaskCount = allTaskIdsInSession.filter(id => selectedTaskIds.has(id)).length;
  
  const areAllTasksInSessionSelected = allTaskIdsInSession.length > 0 && selectedTaskCount === allTaskIdsInSession.length;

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
            <Badge variant="secondary" className="font-mono text-xs">
              {selectedTaskCount > 0
                ? `${selectedTaskCount}/${allTaskIdsInSession.length}`
                : allTaskIdsInSession.length}
            </Badge>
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
                    <TaskItem key={task.id} task={task} selectedIds={selectedTaskIds} onToggle={onToggleTask} onViewDetails={(task) => onViewDetails(task, session)} />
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


const DayColumn: React.FC<DayColumnProps> = ({ day, selectedTaskIds, onToggleTask, onToggleSession, onToggleDay, onViewDetails, onHover, isExpanded }) => {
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
      animate={{ flexGrow: isExpanded ? 3 : 1 }}
      transition={{ type: "spring", stiffness: 400, damping: 30 }}
      className={cn(
        "h-full flex flex-col rounded-lg transition-all duration-300 group relative border z-10", // Added z-10
        isExpanded ? "shadow-2xl" : "shadow-md", // Enhanced shadow on expand
        isTodayDay ? "border-primary/60" : "border-border/50",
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
              <h3 className={cn("font-semibold text-sm", isFutureDay && "text-muted-foreground", isExpanded && "text-base")}>{format(day.date, 'E')}</h3>
              <p className={cn("text-2xl font-bold", isFutureDay && "text-muted-foreground", isExpanded && "text-3xl")}>{format(day.date, 'd')}</p>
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
