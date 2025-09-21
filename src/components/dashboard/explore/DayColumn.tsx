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

const TaskItem = ({ task, level = 0, selectedIds, onToggle }: { task: ExtractedTaskSchema, level?: number, selectedIds: Set<string>, onToggle: (id: string, selected: boolean) => void }) => {
  const allSubTaskIds = useMemo(() => task.subtasks ? task.subtasks.flatMap(getTaskAndAllDescendantIds) : [], [task.subtasks]);
  const selectedSubTasksCount = useMemo(() => allSubTaskIds.filter(id => selectedIds.has(id)).length, [allSubTaskIds, selectedIds]);

  const checkboxState = useMemo(() => {
    if (allSubTaskIds.length > 0) {
      if (selectedSubTasksCount === 0 && !selectedIds.has(task.id)) return 'unchecked';
      if (selectedSubTasksCount === allSubTaskIds.length && selectedIds.has(task.id)) return 'checked';
      return 'indeterminate';
    }
    return selectedIds.has(task.id) ? 'checked' : 'unchecked';
  }, [task.id, allSubTaskIds, selectedSubTasksCount, selectedIds]);

  return (
    <div style={{ marginLeft: `${level * 1.5}rem` }}>
      <div className="flex items-center space-x-2 py-1">
        <Checkbox
          id={`task-${task.id}`}
          checked={checkboxState}
          onCheckedChange={(checked) => onToggle(task.id, checked === 'indeterminate' ? true : !!checked)}
          className="border-primary data-[state=checked]:bg-primary data-[state=indeterminate]:bg-primary/50"
        />
        <Label htmlFor={`task-${task.id}`} className="text-sm font-medium leading-none peer-disabled:cursor-not-allowed peer-disabled:opacity-70">
          {task.title}
        </Label>
      </div>
      {task.subtasks && task.subtasks.map(subtask => (
        <TaskItem key={subtask.id} task={subtask} level={level + 1} selectedIds={selectedIds} onToggle={onToggle} />
      ))}
    </div>
  );
};

interface DayColumnProps {
  day: DayData;
  selectedTaskIds: Set<string>;
  onToggleTask: (taskId: string, isSelected: boolean) => void;
  onToggleSession: (session: ChatSession, isSelected: boolean) => void;
}

const DayColumn: React.FC<DayColumnProps> = ({ day, selectedTaskIds, onToggleTask, onToggleSession }) => {
  const [isExpanded, setIsExpanded] = useState(day.sessions.length > 0);
  const isFutureDay = isFuture(day.date) && !isSameDay(day.date, new Date());
  const isTodayDay = isToday(day.date);
  const hasSessions = day.sessions.length > 0;

  return (
    <motion.div
      layout
      whileHover={{ scale: 1.05, zIndex: 10 }}
      transition={{ type: "spring", stiffness: 300, damping: 20 }}
      className={cn(
        "flex-shrink-0 h-full flex flex-col rounded-lg transition-all duration-300 group",
        !hasSessions && "opacity-60 hover:opacity-100",
        isTodayDay ? "border-2 border-primary shadow-lg" : "border border-border",
        isFutureDay ? "bg-muted/30" : "bg-card/50",
      )}
    >
      <div 
        className="flex items-center justify-between p-3 border-b cursor-pointer"
        onClick={() => hasSessions && setIsExpanded(!isExpanded)}
      >
        <div className="flex items-center gap-2">
            <div className="flex flex-col items-center">
              <h3 className={cn("font-semibold text-sm", isFutureDay && "text-muted-foreground")}>{format(day.date, 'E')}</h3>
              <p className={cn("text-2xl font-bold", isFutureDay && "text-muted-foreground")}>{format(day.date, 'd')}</p>
            </div>
            {day.totalTasks > 0 && <Badge variant={isTodayDay ? "default" : "secondary"}>{day.totalTasks} Tasks</Badge>}
        </div>
      </div>
      <AnimatePresence>
        {isExpanded && (
          <motion.div
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: 'auto' }}
            exit={{ opacity: 0, height: 0 }}
            transition={{ duration: 0.3, ease: 'easeInOut' }}
            className="overflow-hidden"
          >
            <ScrollArea className="flex-1">
              <div className="p-3 space-y-3">
                {day.sessions.length > 0 ? (
                  day.sessions.map(session => {
                    const allTaskIdsInSession = session.suggestedTasks.flatMap(getTaskAndAllDescendantIds);
                    const areAllTasksInSessionSelected = allTaskIdsInSession.every(id => selectedTaskIds.has(id));

                    return (
                        <Card key={session.id} className="shadow-md bg-background/70">
                        <CardHeader className="p-3 flex flex-row items-center justify-between space-y-0">
                            <CardTitle className="text-sm font-semibold truncate">{session.title}</CardTitle>
                             <div className="flex items-center space-x-2">
                                <Label htmlFor={`session-${session.id}`} className="text-xs">All</Label>
                                <Checkbox
                                    id={`session-${session.id}`}
                                    checked={areAllTasksInSessionSelected}
                                    onCheckedChange={(checked) => onToggleSession(session, !!checked)}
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
                  })
                ) : (
                  <div className="text-center text-xs text-muted-foreground py-10 px-4">
                    {isFutureDay ? "Plan future tasks or meetings here." : "No sessions or tasks for this day."}
                  </div>
                )}
              </div>
            </ScrollArea>
          </motion.div>
        )}
      </AnimatePresence>
    </motion.div>
  );
};

export default DayColumn;
