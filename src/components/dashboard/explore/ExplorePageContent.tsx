// src/components/dashboard/explore/ExplorePageContent.tsx
"use client";

import React, { useState, useEffect, useMemo, useCallback } from 'react';
import { motion } from 'framer-motion';
import { startOfWeek, endOfWeek, eachDayOfInterval, format, isSameDay, addWeeks, subWeeks } from 'date-fns';
import { useChatHistory } from '@/contexts/ChatHistoryContext';
import { useAuth } from '@/contexts/AuthContext';
import { Loader2, Calendar, ChevronLeft, ChevronRight, ToggleRight, ToggleLeft } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from '@/components/ui/tooltip';
import DashboardHeader from '../DashboardHeader';
import DayColumn from './DayColumn';
import type { ChatSession, ExtractedTaskSchema } from '@/types/chat';

const getTaskAndAllDescendantIds = (task: ExtractedTaskSchema): string[] => {
  const ids = [task.id];
  if (task.subtasks) {
    task.subtasks.forEach(sub => ids.push(...getTaskAndAllDescendantIds(sub)));
  }
  return ids;
};

export default function ExplorePageContent() {
  const { user } = useAuth();
  const { sessions: chatSessions, isLoadingHistory } = useChatHistory();
  const [currentDate, setCurrentDate] = useState(new Date());
  const [selectedTaskIds, setSelectedTaskIds] = useState<Set<string>>(new Set());
  const [showWeekends, setShowWeekends] = useState(true);

  const weekData = useMemo(() => {
    if (!chatSessions) return [];
    
    const start = startOfWeek(currentDate, { weekStartsOn: 1 }); // Monday start
    const end = endOfWeek(currentDate, { weekStartsOn: 1 });
    let weekDays = eachDayOfInterval({ start, end });

    if (!showWeekends) {
      weekDays = weekDays.filter(day => day.getDay() !== 0 && day.getDay() !== 6);
    }

    return weekDays.map(day => {
      const sessionsForDay = chatSessions.filter(session => 
        session.lastActivityAt && isSameDay(session.lastActivityAt.toDate(), day)
      );
      const totalTasks = sessionsForDay.reduce((acc, session) => acc + (session.suggestedTasks?.length || 0), 0);
      return {
        date: day,
        sessions: sessionsForDay,
        totalTasks,
      };
    });
  }, [chatSessions, currentDate, showWeekends]);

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

  if (isLoadingHistory) {
    return (
      <div className="flex items-center justify-center h-full">
        <Loader2 className="h-10 w-10 animate-spin text-primary" />
        <p className="ml-3 text-muted-foreground">Loading your weekly exploration...</p>
      </div>
    );
  }

  const weekRangeText = `${format(startOfWeek(currentDate, { weekStartsOn: 1 }), 'MMM d')} - ${format(endOfWeek(currentDate, { weekStartsOn: 1 }), 'MMM d, yyyy')}`;
  const columnWidth = showWeekends ? 'calc(100% / 7)' : 'calc(100% / 5)';
  const totalWidth = showWeekends ? '140%' : '100%'; // e.g. 7 columns at 20% width
  const gap = '1rem';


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
                <span className="text-sm font-medium text-muted-foreground hidden sm:inline-block">{weekRangeText}</span>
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
            </div>
        </DashboardHeader>
      
      <div className="flex-grow w-full overflow-hidden p-4">
        <motion.div
            className="flex h-full cursor-grab active:cursor-grabbing"
            style={{ width: '100%', gap }}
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
            {weekData.map((day, index) => (
            <div key={day.date.toString()} style={{ width: columnWidth, flexShrink: 0 }}>
                <DayColumn
                    day={day}
                    selectedTaskIds={selectedTaskIds}
                    onToggleTask={handleToggleTaskSelection}
                    onToggleSession={handleToggleSessionSelection}
                />
            </div>
            ))}
        </motion.div>
      </div>
    </div>
  );
}
