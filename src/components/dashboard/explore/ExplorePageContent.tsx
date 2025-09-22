// src/components/dashboard/explore/ExplorePageContent.tsx
"use client";

import React, { useState, useMemo, useCallback } from 'react';
import { motion, AnimatePresence, PanInfo } from 'framer-motion';
import { startOfWeek, endOfWeek, eachDayOfInterval, format, isSameDay, addWeeks, subWeeks, isToday } from 'date-fns';
import { useChatHistory } from '@/contexts/ChatHistoryContext';
import { useAuth } from '@/contexts/AuthContext';
import { Loader2, Calendar, ChevronLeft, ChevronRight, ToggleRight, ToggleLeft, ListFilter, Lightbulb } from 'lucide-react';
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from '@/components/ui/tooltip';
import { Button } from '@/components/ui/button';
import { DropdownMenu, DropdownMenuTrigger, DropdownMenuContent, DropdownMenuRadioGroup, DropdownMenuRadioItem } from '@/components/ui/dropdown-menu';
import DashboardHeader from '../DashboardHeader';
import DayColumn from './DayColumn';
import type { ChatSession } from '@/types/chat';
import type { ExtractedTaskSchema } from '@/types/chat';
import SelectionToolbar from './SelectionToolbar';
import { cn } from '@/lib/utils';
import type { DayData } from './types';
import { useToast } from "@/hooks/use-toast";
import TaskDetailDialog from '@/components/dashboard/planning/TaskDetailDialog';
import { useIsMobile } from '@/hooks/use-mobile';


const getTaskAndAllDescendantIds = (task: ExtractedTaskSchema): string[] => {
  const ids = [task.id];
  if (task.subtasks) {
    task.subtasks.forEach(sub => ids.push(...getTaskAndAllDescendantIds(sub)));
  }
  return ids;
};

const EmptyDaysBlock: React.FC<{ style: React.CSSProperties }> = ({ style }) => {
  return (
    <motion.div
      layout
      style={style}
      transition={{ type: "spring", stiffness: 400, damping: 30 }}
      className="h-full flex flex-col rounded-lg bg-muted/20 border border-border/20 opacity-60"
    >
    </motion.div>
  );
};


type ContentFilter = 'all' | 'chats' | 'meetings' | 'people';

export default function ExplorePageContent() {
  const { user } = useAuth();
  const { sessions: chatSessions, isLoadingHistory, updateSession } = useChatHistory();
  const [currentDate, setCurrentDate] = useState(new Date());
  const [selectedTaskIds, setSelectedTaskIds] = useState<Set<string>>(new Set());
  const [showWeekends, setShowWeekends] = useState(true);
  const [contentFilter, setContentFilter] = useState<ContentFilter>('all');
  const [spotlightDay, setSpotlightDay] = useState<Date | null>(null);

  const [isTaskDetailDialogVisible, setIsTaskDetailDialogVisible] = useState(false);
  const [taskForDetailView, setTaskForDetailView] = useState<ExtractedTaskSchema | null>(null);
  const { toast } = useToast();
  const isMobile = useIsMobile();


  const weekData = useMemo(() => {
    if (!chatSessions) return [];
    
    const start = startOfWeek(currentDate, { weekStartsOn: 1 }); // Monday start
    const end = endOfWeek(currentDate, { weekStartsOn: 1 });
    let weekDays = eachDayOfInterval({ start, end });

    if (!showWeekends) {
      weekDays = weekDays.filter(day => day.getDay() !== 0 && day.getDay() !== 6);
    }
    
    return weekDays.map(day => {
      const sessionsForDay = chatSessions.filter(session => {
        const hasTasks = session.suggestedTasks && session.suggestedTasks.length > 0;
        if (!hasTasks) return false;

        const isSame = session.lastActivityAt && isSameDay(session.lastActivityAt.toDate(), day);
        if (!isSame) return false;

        if (contentFilter === 'people') {
            return session.people && session.people.length > 0;
        }
        
        return true;
      });

      const totalTasks = sessionsForDay.reduce((acc, session) => {
        const countTasks = (tasks: ExtractedTaskSchema[]): number => 
          tasks.reduce((taskAcc, task) => taskAcc + 1 + (task.subtasks ? countTasks(task.subtasks) : 0), 0);
        return acc + (session.suggestedTasks ? countTasks(session.suggestedTasks) : 0);
      }, 0);

      return {
        date: day,
        sessions: sessionsForDay,
        totalTasks,
        isEmpty: sessionsForDay.length === 0,
      };
    });

  }, [chatSessions, currentDate, showWeekends, contentFilter]);

  const activeDays = useMemo(() => weekData.filter(d => !d.isEmpty), [weekData]);

  const handleWeekChange = (direction: 'next' | 'prev') => {
      setCurrentDate(prev => direction === 'next' ? addWeeks(prev, 1) : subWeeks(prev, 1));
  }

  const handleSwipeToNextActiveDay = (direction: 'next' | 'prev') => {
      const today = new Date();
      const currentActiveDayIndex = activeDays.findIndex(d => isSameDay(d.date, isToday(currentDate) ? today : currentDate));
      
      let nextIndex = currentActiveDayIndex;
      if (direction === 'next') {
        nextIndex = (currentActiveDayIndex + 1) % activeDays.length;
      } else {
        nextIndex = (currentActiveDayIndex - 1 + activeDays.length) % activeDays.length;
      }
      
      const nextDay = activeDays[nextIndex];
      if (nextDay) setCurrentDate(nextDay.date);
  };

  const handleToggleTaskSelection = useCallback((taskId: string, isSelected: boolean) => {
    setSelectedTaskIds(prev => {
      const newSet = new Set(prev);
      const findTaskRecursive = (tasks: ExtractedTaskSchema[], idToFind: string): ExtractedTaskSchema | null => {
        for (const task of tasks) {
            if (task.id === idToFind) return task;
            if (task.subtasks) {
                const found = findTaskRecursive(task.subtasks, idToFind);
                if (found) return found;
            }
        }
        return null;
      };

      const task = findTaskRecursive(chatSessions.flatMap(s => s.suggestedTasks), taskId);
      if (!task) return newSet;
      
      const allIds = getTaskAndAllDescendantIds(task);
      if (isSelected) {
        allIds.forEach(id => newSet.add(id));
      } else {
        allIds.forEach(id => newSet.delete(id));
      }
      return newSet;
    });
  }, [chatSessions]);

  const handleToggleSessionSelection = useCallback((session: ChatSession, isSelected: boolean) => {
    setSelectedTaskIds(prev => {
      const newSet = new Set(prev);
      const allTaskIdsInSession = session.suggestedTasks.flatMap(getTaskAndAllDescendantIds);
      if (isSelected) {
        allTaskIdsInSession.forEach(id => newSet.add(id));
      } else {
        allTaskIdsInSession.forEach(id => newSet.delete(id));
      }
      return newSet;
    });
  }, []);

  const handleToggleDaySelection = useCallback((day: DayData, isSelected: boolean) => {
    setSelectedTaskIds(prev => {
        const newSet = new Set(prev);
        const allTaskIdsInDay = day.sessions.flatMap(session => session.suggestedTasks.flatMap(getTaskAndAllDescendantIds));
        if (isSelected) {
            allTaskIdsInDay.forEach(id => newSet.add(id));
        } else {
            allTaskIdsInDay.forEach(id => newSet.delete(id));
        }
        return newSet;
    });
  }, []);

  const handleViewDetails = (task: ExtractedTaskSchema, session: ChatSession) => {
    setTaskForDetailView({ ...task, sourceSessionId: session.id });
    setIsTaskDetailDialogVisible(true);
  };
  
  const handleSaveTaskDetails = (updatedTask: ExtractedTaskSchema) => {
      const { sourceSessionId, ...taskToSave } = updatedTask;
      if (!sourceSessionId) {
        toast({ title: "Save Error", description: "Cannot save task without a session reference.", variant: "destructive" });
        return;
      }
  
      const sessionToUpdate = chatSessions.find(s => s.id === sourceSessionId);
      if (!sessionToUpdate) return;
  
      const updateRecursively = (tasks: ExtractedTaskSchema[]): ExtractedTaskSchema[] => {
        return tasks.map(t => {
          if (t.id === taskToSave.id) return taskToSave;
          if (t.subtasks) return { ...t, subtasks: updateRecursively(t.subtasks) };
          return t;
        });
      };
      
      const updatedTasks = updateRecursively(sessionToUpdate.suggestedTasks);
      updateSession(sourceSessionId, { suggestedTasks: updatedTasks });
      
      setIsTaskDetailDialogVisible(false);
      setTaskForDetailView(null);
      toast({ title: "Task Updated", description: "Your changes have been saved." });
  };

  const handleDragEnd = (event: MouseEvent | TouchEvent | PointerEvent, info: PanInfo) => {
    if (isMobile) {
      if (info.offset.x > 100) {
        handleSwipeToNextActiveDay('prev');
      } else if (info.offset.x < -100) {
        handleSwipeToNextActiveDay('next');
      }
    }
  };


  const renderWeekContent = () => {
    const content = [];
    const activeDaysCount = weekData.filter(d => !d.isEmpty).length;
    
    let i = 0;
    while (i < weekData.length) {
      if (weekData[i].isEmpty) {
        const style = { flexGrow: 0, flexShrink: 0, flexBasis: '2.25rem' };
        content.push(<EmptyDaysBlock key={`empty-${weekData[i].date.toString()}`} style={style} />);
        i++;
      } else {
        const dayItem = weekData[i];
        const isSpotlight = isMobile ? isSameDay(dayItem.date, currentDate) : spotlightDay?.getTime() === dayItem.date.getTime();
        
        let flexBasis = '1fr';
        if (isMobile) {
            flexBasis = '100%';
        } else if (spotlightDay) {
            flexBasis = isSpotlight ? '70%' : `${30 / Math.max(1, activeDaysCount -1)}%`;
        }

        const style = {
            flexBasis,
            flexGrow: isSpotlight ? 70 : (spotlightDay ? 10 : 1),
            flexShrink: 1,
        };

        content.push(
          <DayColumn
            key={dayItem.date.toString()}
            day={dayItem}
            selectedTaskIds={selectedTaskIds}
            onToggleTask={handleToggleTaskSelection}
            onToggleSession={handleToggleSessionSelection}
            onToggleDay={handleToggleDaySelection}
            onViewDetails={handleViewDetails}
            onHover={isMobile ? () => {} : setSpotlightDay}
            isSpotlight={isSpotlight}
            style={style}
          />
        );
        i++;
      }
    }
    return content;
  }

  if (isLoadingHistory) {
    return (
      <div className="flex items-center justify-center h-full">
        <Loader2 className="h-10 w-10 animate-spin text-primary" />
        <p className="ml-3 text-muted-foreground">Loading your weekly exploration...</p>
      </div>
    );
  }

  const weekRangeText = `${format(startOfWeek(currentDate, { weekStartsOn: 1 }), 'MMM d')} - ${format(endOfWeek(currentDate, { weekStartsOn: 1 }), 'MMM d, yyyy')}`;
  
  return (
    <div className="flex flex-col h-full bg-background overflow-hidden">
        <DashboardHeader
          pageIcon={Calendar}
          pageTitle={
            <div className="flex items-center gap-2">
                <h1 className="text-xl font-bold font-headline">Weekly Exploration</h1>
            </div>
          }
        >
            <div className="flex items-center gap-1">
                 <DropdownMenu>
                  <DropdownMenuTrigger asChild>
                    <Button variant="outline" size="sm" className="h-8">
                      <ListFilter className="mr-2 h-4 w-4" />
                       <span className="capitalize">{contentFilter}</span>
                    </Button>
                  </DropdownMenuTrigger>
                  <DropdownMenuContent>
                    <DropdownMenuRadioGroup value={contentFilter} onValueChange={(v) => setContentFilter(v as ContentFilter)}>
                      <DropdownMenuRadioItem value="all">All</DropdownMenuRadioItem>
                      <DropdownMenuRadioItem value="chats">Chats</DropdownMenuRadioItem>
                      <DropdownMenuRadioItem value="meetings">Meetings</DropdownMenuRadioItem>
                      <DropdownMenuRadioItem value="people">People</DropdownMenuRadioItem>
                    </DropdownMenuRadioGroup>
                  </DropdownMenuContent>
                </DropdownMenu>

                <Button variant="outline" size="icon" className="h-8 w-8" onClick={() => handleWeekChange('prev')}>
                    <ChevronLeft size={16} />
                </Button>
                <Button variant="outline" className="h-8 px-3 text-xs" onClick={() => setCurrentDate(new Date())}>Today</Button>
                 <Button variant="outline" size="icon" className="h-8 w-8" onClick={() => handleWeekChange('next')}>
                    <ChevronRight size={16} />
                </Button>
                 <TooltipProvider>
                    <Tooltip>
                        <TooltipTrigger asChild>
                            <Button variant="outline" size="icon" className="h-8 w-8" onClick={() => setShowWeekends(!showWeekends)}>
                                {showWeekends ? <ToggleRight size={16}/> : <ToggleLeft size={16}/>}
                            </Button>
                        </TooltipTrigger>
                        <TooltipContent>
                            <p>{showWeekends ? 'Hide Weekends' : 'Show Weekends'}</p>
                        </TooltipContent>
                    </Tooltip>
                 </TooltipProvider>
                 <span className="text-sm font-medium text-muted-foreground hidden lg:inline-block ml-4">{weekRangeText}</span>
            </div>
        </DashboardHeader>
      
      <motion.div 
        className="flex-grow w-full overflow-hidden p-4"
        drag={isMobile ? "x" : false}
        dragConstraints={{ left: 0, right: 0 }}
        dragElastic={0.1}
        onDragEnd={handleDragEnd}
      >
        <AnimatePresence>
            <motion.div
              key={currentDate.toISOString()}
              className="flex h-full gap-2"
              initial={{ opacity: 0, x: 20 }}
              animate={{ opacity: 1, x: 0 }}
              transition={{ duration: 0.5, ease: 'easeInOut' }}
            >
              {renderWeekContent()}
            </motion.div>
        </AnimatePresence>
      </motion.div>
       <SelectionToolbar
        selectedCount={selectedTaskIds.size}
        onClear={() => setSelectedTaskIds(new Set())}
        onCopy={() => console.log('Copy')}
        onSend={() => console.log('Send')}
        onAssign={() => console.log('Assign')}
        onDelete={() => console.log('Delete')}
      />
       <TaskDetailDialog
        isOpen={isTaskDetailDialogVisible}
        onClose={() => setIsTaskDetailDialogVisible(false)}
        task={taskForDetailView}
        onSave={handleSaveTaskDetails}
      />
    </div>
  );
}
