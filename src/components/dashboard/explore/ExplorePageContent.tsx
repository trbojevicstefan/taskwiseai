// src/components/dashboard/explore/ExplorePageContent.tsx
"use client";

import React, { useState, useMemo, useCallback } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { startOfWeek, endOfWeek, eachDayOfInterval, format, isSameDay, addWeeks, subWeeks, isToday, getDay } from 'date-fns';
import { useMeetingHistory } from '@/contexts/MeetingHistoryContext';
import { useAuth } from '@/contexts/AuthContext';
import { Loader2, Calendar, ChevronLeft, ChevronRight, ListFilter, Users, Video } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { DropdownMenu, DropdownMenuTrigger, DropdownMenuContent, DropdownMenuRadioGroup, DropdownMenuRadioItem } from '@/components/ui/dropdown-menu';
import DashboardHeader from '../DashboardHeader';
import DayColumn from './DayColumn';
import type { ExtractedTaskSchema, Meeting } from '@/types/chat';
import SelectionToolbar from '../common/SelectionToolbar';
import { cn } from '@/lib/utils';
import type { DayData } from './types';
import { useToast } from "@/hooks/use-toast";
import TaskDetailDialog from '@/components/dashboard/planning/TaskDetailDialog';
import { useIsMobile } from '@/hooks/use-mobile';
import SelectionViewDialog from './SelectionViewDialog';
import { useUIState } from '@/contexts/UIStateContext';
import { Switch } from '@/components/ui/switch';
import { Label } from '@/components/ui/label';


const getTaskAndAllDescendantIds = (task: ExtractedTaskSchema): string[] => {
  const ids = [task.id];
  if (task.subtasks) {
    task.subtasks.forEach(sub => ids.push(...getTaskAndAllDescendantIds(sub)));
  }
  return ids;
};

type ContentFilter = 'all' | 'with_tasks' | 'with_people';

export default function ExplorePageContent() {
  const { user } = useAuth();
  const { meetings: allMeetings, isLoadingMeetingHistory, updateMeeting } = useMeetingHistory();
  const [currentDate, setCurrentDate] = useState(new Date());
  const [selectedTaskIds, setSelectedTaskIds] = useState<Set<string>>(new Set());
  const [contentFilter, setContentFilter] = useState<ContentFilter>('all');
  const [activeDayIndex, setActiveDayIndex] = useState<number | null>(null);

  const [isTaskDetailDialogVisible, setIsTaskDetailDialogVisible] = useState(false);
  const [isSelectionViewVisible, setIsSelectionViewVisible] = useState(false);
  const [taskForDetailView, setTaskForDetailView] = useState<ExtractedTaskSchema | null>(null);
  const { toast } = useToast();
  const isMobile = useIsMobile();
  const { showWeekends, setShowWeekends } = useUIState();


  const weekData: DayData[] = useMemo(() => {
    if (!allMeetings) return [];
    
    const start = startOfWeek(currentDate, { weekStartsOn: 1 }); // Monday start
    const end = endOfWeek(currentDate, { weekStartsOn: 1 });
    let weekDays = eachDayOfInterval({ start, end });

    if (!showWeekends) {
        weekDays = weekDays.filter(day => {
            const dayOfWeek = getDay(day);
            return dayOfWeek !== 0 && dayOfWeek !== 6; // 0 = Sunday, 6 = Saturday
        });
    }

    return weekDays.map(day => {
      const meetingsForDay = allMeetings.filter(meeting => {
        // Use startTime if available, otherwise fall back to createdAt
        const meetingDate = meeting.startTime?.toDate ? meeting.startTime.toDate() : meeting.createdAt?.toDate ? meeting.createdAt.toDate() : null;
        
        if (!meetingDate || !isSameDay(meetingDate, day)) {
            return false;
        }

        if (contentFilter === 'with_tasks') {
            return meeting.extractedTasks && meeting.extractedTasks.length > 0;
        }
        if (contentFilter === 'with_people') {
            return meeting.attendees && meeting.attendees.length > 0;
        }
        
        return true;
      });

      return {
        date: day,
        meetings: meetingsForDay.sort((a,b) => (b.lastActivityAt?.toMillis() || 0) - (a.lastActivityAt?.toMillis() || 0)),
        meetingCount: meetingsForDay.length,
        isEmpty: meetingsForDay.length === 0,
      };
    });

  }, [allMeetings, currentDate, contentFilter, showWeekends]);

  const handleWeekChange = (direction: 'next' | 'prev') => {
      setCurrentDate(prev => direction === 'next' ? addWeeks(prev, 1) : subWeeks(prev, 1));
  }

  const handleToggleTaskSelection = useCallback((taskId: string, isSelected: boolean) => {
    // This logic might need adjustment if tasks are to be selected across different meetings
    setSelectedTaskIds(prev => {
      const newSet = new Set(prev);
      if (isSelected) {
        newSet.add(taskId);
      } else {
        newSet.delete(taskId);
      }
      return newSet;
    });
  }, []);

  const handleToggleSessionSelection = useCallback((meeting: Meeting, isSelected: boolean) => {
    setSelectedTaskIds(prev => {
      const newSet = new Set(prev);
      const allTaskIdsInMeeting = (meeting.extractedTasks || []).flatMap(getTaskAndAllDescendantIds);
      if (isSelected) {
        allTaskIdsInMeeting.forEach(id => newSet.add(id));
      } else {
        allTaskIdsInMeeting.forEach(id => newSet.delete(id));
      }
      return newSet;
    });
  }, []);

  const handleToggleDaySelection = useCallback((day: DayData, isSelected: boolean) => {
    setSelectedTaskIds(prev => {
        const newSet = new Set(prev);
        const allTaskIdsInDay = day.meetings.flatMap(meeting => (meeting.extractedTasks || []).flatMap(getTaskAndAllDescendantIds));
        if (isSelected) {
            allTaskIdsInDay.forEach(id => newSet.add(id));
        } else {
            allTaskIdsInDay.forEach(id => newSet.delete(id));
        }
        return newSet;
    });
  }, []);

  const handleViewDetails = (task: ExtractedTaskSchema, meeting: Meeting) => {
    setTaskForDetailView({ ...task, sourceSessionId: meeting.id });
    setIsTaskDetailDialogVisible(true);
  };
  
  const handleSaveTaskDetails = (updatedTask: ExtractedTaskSchema) => {
      const { sourceSessionId, ...taskToSave } = updatedTask;
      if (!sourceSessionId) {
        toast({ title: "Save Error", description: "Cannot save task without a meeting reference.", variant: "destructive" });
        return;
      }
  
      const meetingToUpdate = allMeetings.find(m => m.id === sourceSessionId);
      if (!meetingToUpdate) return;
  
      const updateRecursively = (tasks: ExtractedTaskSchema[]): ExtractedTaskSchema[] => {
        return tasks.map(t => {
          if (t.id === taskToSave.id) return taskToSave;
          if (t.subtasks) return { ...t, subtasks: updateRecursively(t.subtasks) };
          return t;
        });
      };
      
      const updatedTasks = updateRecursively(meetingToUpdate.extractedTasks || []);
      updateMeeting(sourceSessionId, { extractedTasks: updatedTasks });
      
      setIsTaskDetailDialogVisible(false);
      setTaskForDetailView(null);
      toast({ title: "Task Updated", description: "Your changes have been saved." });
  };
  
  const selectedTasks = useMemo(() => {
    const tasks: ExtractedTaskSchema[] = [];
    const addedIds = new Set<string>();

    allMeetings.forEach(meeting => {
        const findSelected = (task: ExtractedTaskSchema) => {
            if(selectedTaskIds.has(task.id) && !addedIds.has(task.id)) {
                tasks.push({ ...task, sourceSessionId: meeting.id }); 
                addedIds.add(task.id);
            }
            if (task.subtasks) {
                task.subtasks.forEach(findSelected);
            }
        };
        (meeting.extractedTasks || []).forEach(findSelected);
    });
    
    return tasks;
  }, [selectedTaskIds, allMeetings]);


  if (isLoadingMeetingHistory) {
    return (
      <div className="flex items-center justify-center h-full">
        <Loader2 className="h-10 w-10 animate-spin text-primary" />
        <p className="ml-3 text-muted-foreground">Loading your calendar...</p>
      </div>
    );
  }

  const weekRangeText = `${format(startOfWeek(currentDate, { weekStartsOn: 1 }), 'MMM d')} - ${format(endOfWeek(currentDate, { weekStartsOn: 1 }), 'MMM d, yyyy')}`;
  
  return (
    <div className="flex flex-col h-full bg-background overflow-hidden">
        <DashboardHeader
          pageIcon={Calendar}
          pageTitle={<h1 className="text-2xl font-bold font-headline">Calendar</h1>}
        >
            <div className="flex items-center gap-1">
                 <DropdownMenu>
                  <DropdownMenuTrigger asChild>
                    <Button variant="outline" size="sm" className="h-8">
                      <ListFilter className="mr-2 h-4 w-4" />
                       <span className="capitalize">{contentFilter.replace('_', ' ')}</span>
                    </Button>
                  </DropdownMenuTrigger>
                  <DropdownMenuContent>
                    <DropdownMenuRadioGroup value={contentFilter} onValueChange={(v) => setContentFilter(v as ContentFilter)}>
                      <DropdownMenuRadioItem value="all">All Meetings</DropdownMenuRadioItem>
                      <DropdownMenuRadioItem value="with_tasks">With Tasks</DropdownMenuRadioItem>
                      <DropdownMenuRadioItem value="with_people">With People</DropdownMenuRadioItem>
                    </DropdownMenuRadioGroup>
                  </DropdownMenuContent>
                </DropdownMenu>

                <div className="flex items-center gap-2 border-l pl-2 ml-2">
                    <Label htmlFor="show-weekends" className="text-sm">Weekends</Label>
                    <Switch
                        id="show-weekends"
                        checked={showWeekends}
                        onCheckedChange={setShowWeekends}
                    />
                </div>


                <Button variant="outline" size="icon" className="h-8 w-8 ml-2" onClick={() => handleWeekChange('prev')}>
                    <ChevronLeft size={16} />
                </Button>
                <Button variant="outline" className="h-8 px-3 text-xs" onClick={() => setCurrentDate(new Date())}>Today</Button>
                 <Button variant="outline" size="icon" className="h-8 w-8" onClick={() => handleWeekChange('next')}>
                    <ChevronRight size={16} />
                </Button>
                 <span className="text-sm font-medium text-muted-foreground hidden lg:inline-block ml-4">{weekRangeText}</span>
            </div>
        </DashboardHeader>
      
      <div className="flex-grow w-full overflow-hidden p-0 flex">
        {weekData.map((day, i) => {
            const isActive = activeDayIndex === i;
            return (
                <DayColumn
                    key={day.date.toString()}
                    day={day}
                    isActive={isActive}
                    onHoverStart={() => !day.isEmpty && setActiveDayIndex(i)}
                    onHoverEnd={() => setActiveDayIndex(null)}
                    selectedTaskIds={selectedTaskIds}
                    onToggleTask={handleToggleTaskSelection}
                    onToggleSession={handleToggleSessionSelection}
                    onToggleDay={handleToggleDaySelection}
                    onViewDetails={handleViewDetails}
                />
            );
        })}
      </div>
       <SelectionToolbar
        selectedCount={selectedTaskIds.size}
        onClear={() => setSelectedTaskIds(new Set())}
        onCopy={() => toast({ title: 'Action: Copy', description: `${selectedTaskIds.size} items` })}
        onAssign={() => toast({ title: 'Action: Assign', description: `${selectedTaskIds.size} items` })}
        onSetDueDate={() => toast({ title: 'Action: Set Due Date', description: `${selectedTaskIds.size} items` })}
        onDelete={() => toast({ title: 'Action: Delete', description: `${selectedTaskIds.size} items` })}
        onView={() => setIsSelectionViewVisible(true)}
      />
       <TaskDetailDialog
        isOpen={isTaskDetailDialogVisible}
        onClose={() => setIsTaskDetailDialogVisible(false)}
        task={taskForDetailView}
        onSave={handleSaveTaskDetails}
      />
      <SelectionViewDialog
        isOpen={isSelectionViewVisible}
        onClose={() => setIsSelectionViewVisible(false)}
        tasks={selectedTasks}
      />
    </div>
  );
}
