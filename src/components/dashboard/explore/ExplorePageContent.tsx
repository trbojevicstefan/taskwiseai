// src/components/dashboard/explore/ExplorePageContent.tsx
"use client";

import React, { useState, useMemo, useCallback } from 'react';
import { motion } from 'framer-motion';
import { startOfWeek, endOfWeek, eachDayOfInterval, format, isSameDay, addWeeks, subWeeks } from 'date-fns';
import { useChatHistory } from '@/contexts/ChatHistoryContext';
import { useAuth } from '@/contexts/AuthContext';
import { Loader2, Calendar, ChevronLeft, ChevronRight, ToggleRight, ToggleLeft, ListFilter, Users, MessageSquare, Briefcase } from 'lucide-react';
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from '@/components/ui/tooltip';
import { Button } from '@/components/ui/button';
import { DropdownMenu, DropdownMenuTrigger, DropdownMenuContent, DropdownMenuRadioGroup, DropdownMenuRadioItem } from '@/components/ui/dropdown-menu';
import DashboardHeader from '../DashboardHeader';
import DayColumn from './DayColumn';
import type { ChatSession, ExtractedTaskSchema } from '@/types/chat';
import SelectionToolbar from './SelectionToolbar';
import { cn } from '@/lib/utils';
import type { DayData } from './types';


const getTaskAndAllDescendantIds = (task: ExtractedTaskSchema): string[] => {
  const ids = [task.id];
  if (task.subtasks) {
    task.subtasks.forEach(sub => ids.push(...getTaskAndAllDescendantIds(sub)));
  }
  return ids;
};

type ContentFilter = 'all' | 'chats' | 'meetings' | 'people';

export default function ExplorePageContent() {
  const { user } = useAuth();
  const { sessions: chatSessions, isLoadingHistory } = useChatHistory();
  const [currentDate, setCurrentDate] = useState(new Date());
  const [selectedTaskIds, setSelectedTaskIds] = useState<Set<string>>(new Set());
  const [showWeekends, setShowWeekends] = useState(true);
  const [contentFilter, setContentFilter] = useState<ContentFilter>('all');
  const [expandedDay, setExpandedDay] = useState<Date | null>(null);

  const weekData = useMemo(() => {
    if (!chatSessions) return { activeDays: [], emptyDayGroups: [] };
    
    const start = startOfWeek(currentDate, { weekStartsOn: 1 }); // Monday start
    const end = endOfWeek(currentDate, { weekStartsOn: 1 });
    let weekDays = eachDayOfInterval({ start, end });

    if (!showWeekends) {
      weekDays = weekDays.filter(day => day.getDay() !== 0 && day.getDay() !== 6);
    }
    
    const daysWithData = weekDays.map(day => {
      const sessionsForDay = chatSessions.filter(session => {
        const hasTasks = session.suggestedTasks && session.suggestedTasks.length > 0;
        if (!hasTasks) return false;

        const isSame = session.lastActivityAt && isSameDay(session.lastActivityAt.toDate(), day);
        if (!isSame) return false;

        if (contentFilter === 'people') {
            return session.people && session.people.length > 0;
        }
        // Add logic for 'meetings' when that type is defined
        // if (contentFilter === 'meetings') return session.type === 'meeting';
        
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

    // Group consecutive empty days
    const groupedDays: (DayData | { type: 'empty-group', days: DayData[] })[] = [];
    let currentEmptyGroup: DayData[] = [];

    daysWithData.forEach(day => {
        if (day.isEmpty) {
            currentEmptyGroup.push(day);
        } else {
            if (currentEmptyGroup.length > 0) {
                groupedDays.push({ type: 'empty-group', days: currentEmptyGroup });
                currentEmptyGroup = [];
            }
            groupedDays.push(day);
        }
    });

    if (currentEmptyGroup.length > 0) {
        groupedDays.push({ type: 'empty-group', days: currentEmptyGroup });
    }

    return groupedDays;

  }, [chatSessions, currentDate, showWeekends, contentFilter]);

  const handleWeekChange = (direction: 'next' | 'prev') => {
      setCurrentDate(prev => direction === 'next' ? addWeeks(prev, 1) : subWeeks(prev, 1));
  }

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
        drag="x"
        dragConstraints={{ left: 0, right: 0 }}
        dragElastic={0.1}
        onDragEnd={(event, info) => {
        if (info.offset.x > 100) {
            handleWeekChange('prev');
        } else if (info.offset.x < -100) {
            handleWeekChange('next');
        }
        }}
        >
        <div
            className="flex h-full cursor-grab active:cursor-grabbing gap-2"
        >
            {weekData.map((item, index) => {
                if ('type' in item && item.type === 'empty-group') {
                    return (
                         <div
                            key={`empty-${index}`}
                            onMouseEnter={() => setExpandedDay(null)}
                             className="h-full flex-shrink-0 flex items-center justify-center bg-muted/20 border border-dashed border-border/30 rounded-lg opacity-60 transition-all duration-300"
                             style={{ flexBasis: `${item.days.length * 2.5}rem`, minWidth: `${item.days.length * 2.5}rem` }}
                        >
                           <div className="flex flex-col items-center text-center -rotate-90 whitespace-nowrap">
                               <p className="text-[9px] font-semibold text-muted-foreground/80 tracking-wider uppercase">
                                {format(item.days[0].date, 'E d')} - {format(item.days[item.days.length - 1].date, 'E d')}
                               </p>
                           </div>
                        </div>
                    );
                }
                const dayItem = item as DayData;
                const isExpanded = expandedDay?.getTime() === dayItem.date?.getTime();
                const flexBasis = showWeekends ? 'calc(100% / 7)' : 'calc(100% / 5)';

                return (
                    <motion.div
                        layout
                        key={dayItem.date.toString()}
                        onHoverStart={() => !dayItem.isEmpty && setExpandedDay(dayItem.date)}
                        onHoverEnd={() => setExpandedDay(null)}
                        className="h-full flex-shrink-0"
                        style={{ flexBasis }}
                        animate={{ flexGrow: isExpanded ? 3 : 1 }}
                        transition={{ type: "spring", stiffness: 400, damping: 30 }}
                    >
                        <DayColumn
                            day={dayItem}
                            selectedTaskIds={selectedTaskIds}
                            onToggleTask={handleToggleTaskSelection}
                            onToggleSession={handleToggleSessionSelection}
                            onToggleDay={handleToggleDaySelection}
                            isExpanded={isExpanded}
                        />
                    </motion.div>
                );
            })}
        </div>
      </motion.div>
       <SelectionToolbar
        selectedCount={selectedTaskIds.size}
        onClear={() => setSelectedTaskIds(new Set())}
        onCopy={() => console.log('Copy')}
        onSend={() => console.log('Send')}
        onAssign={() => console.log('Assign')}
        onDelete={() => console.log('Delete')}
      />
    </div>
  );
}
