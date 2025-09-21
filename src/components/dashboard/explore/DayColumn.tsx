// src/components/dashboard/explore/DayColumn.tsx
import React, { useState, useMemo } from 'react';
import type { ChatSession, ExtractedTaskSchema } from '@/types/chat';
import { Card, CardHeader, CardTitle, CardContent } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Checkbox } from '@/components/ui/checkbox';
import { Label } from '@/components/ui/label';
import { format, isToday, isFuture, isSameDay } from 'date-fns';
import { cn } from '@/lib/utils';
import { AnimatePresence, motion } from 'framer-motion';
import TaskItem from './TaskItem'; // We will create this new component

interface DayData {
  date: Date;
  sessions: ChatSession[];
  totalTasks: number;
}

const getTaskAndAllDescendantIds = (task: ExtractedTaskSchema): string[] => {
  const ids = [task.id];
  if (task.subtasks) {
    task.subtasks.forEach(sub => ids.push(...getTaskAndAllDescendantIds(sub)));
  }
  return ids;
};

interface DayColumnProps {
  day: DayData;
  selectedTaskIds: Set<string>;
  onToggleTask: (taskId: string, isSelected: boolean) => void;
  onToggleSession: (session: ChatSession, isSelected: boolean) => void;
  isExpanded: boolean;
  onExpand: (date: Date | null) => void;
}

const DayColumn: React.FC<DayColumnProps> = ({ day, selectedTaskIds, onToggleTask, onToggleSession, isExpanded, onExpand }) => {
  const isFutureDay = isFuture(day.date) && !isSameDay(day.date, new Date());
  const isTodayDay = isToday(day.date);
  const hasSessions = day.sessions.length > 0;
  const isEmptyAndNotToday = !hasSessions && !isTodayDay;

  const handleToggleSession = (session: ChatSession) => {
    const allTaskIdsInSession = session.suggestedTasks.flatMap(getTaskAndAllDescendantIds);
    const areAllSelected = allTaskIdsInSession.every(id => selectedTaskIds.has(id));
    onToggleSession(session, !areAllSelected);
  };

  const variants = {
    collapsed: { width: '4rem', flexShrink: 0 },
    normal: { width: '14rem', flexShrink: 0 },
    expanded: { width: '32rem', flexShrink: 0 },
  };

  const getVariant = () => {
    if (isExpanded) return 'expanded';
    if (isEmptyAndNotToday) return 'collapsed';
    return 'normal';
  };
  
  return (
    <motion.div
      layout
      variants={variants}
      animate={getVariant()}
      transition={{ type: "spring", stiffness: 400, damping: 40 }}
      className={cn(
        "h-full flex flex-col rounded-lg transition-all duration-300 group relative border",
        !hasSessions && "bg-background/20",
        isTodayDay ? "border-primary/60 shadow-lg" : "border-border/50",
        isFutureDay ? "bg-muted/30" : "bg-card/50",
      )}
      onMouseEnter={() => hasSessions && onExpand(day.date)}
      onMouseLeave={() => onExpand(null)}
    >
      <div 
        className="flex items-center justify-between p-3 border-b cursor-pointer"
      >
        <div className="flex items-center gap-2 overflow-hidden">
            <div className="flex flex-col items-center">
              <h3 className={cn("font-semibold text-sm", isFutureDay && "text-muted-foreground", isExpanded && "text-base")}>{format(day.date, 'E')}</h3>
              <p className={cn("text-2xl font-bold", isFutureDay && "text-muted-foreground", isExpanded && "text-3xl")}>{format(day.date, 'd')}</p>
            </div>
            {day.totalTasks > 0 && <Badge variant={isTodayDay ? "default" : "secondary"} className={cn("transition-opacity", !isExpanded && getVariant() === 'normal' && "opacity-100", isExpanded || getVariant() !== 'normal' ? 'opacity-0' : 'opacity-100')}>{day.totalTasks} Tasks</Badge>}
        </div>
      </div>
      <AnimatePresence>
        {isExpanded && (
          <motion.div
            key="content"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.2, delay: 0.1 }}
            className="overflow-hidden flex-1"
          >
            <ScrollArea className="h-full">
              <div className="p-3 space-y-4">
                {day.sessions.map(session => {
                    const allTaskIdsInSession = session.suggestedTasks.flatMap(getTaskAndAllDescendantIds);
                    const areAllTasksInSessionSelected = allTaskIdsInSession.every(id => selectedTaskIds.has(id));

                    return (
                        <Card key={session.id} className="shadow-md bg-background/70 backdrop-blur-sm">
                            <CardHeader className="p-3 flex flex-row items-center justify-between space-y-0">
                                <CardTitle className="text-sm font-semibold truncate" title={session.title}>
                                    {`Chat: ${session.title}`}
                                </CardTitle>
                                <div className="flex items-center space-x-2">
                                    <Label htmlFor={`session-${session.id}`} className="text-xs">All</Label>
                                    <Checkbox
                                        id={`session-${session.id}`}
                                        checked={areAllTasksInSessionSelected}
                                        onCheckedChange={() => handleToggleSession(session)}
                                    />
                                </div>
                            </CardHeader>
                            {session.suggestedTasks && session.suggestedTasks.length > 0 && (
                                <CardContent className="p-3 border-t">
                                <div className="space-y-1 text-sm">
                                    {session.suggestedTasks.map((task) => (
                                    <TaskItem key={task.id} task={task} selectedIds={selectedTaskIds} onToggle={onToggleTask} />
                                    ))}
                                </div>
                                </CardContent>
                            )}
                        </Card>
                    )
                })}
              </div>
            </ScrollArea>
          </motion.div>
        )}
      </AnimatePresence>
    </motion.div>
  );
};

export default DayColumn;
