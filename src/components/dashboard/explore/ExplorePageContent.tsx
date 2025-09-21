// src/components/dashboard/explore/ExplorePageContent.tsx
"use client";

import React, { useState, useEffect, useMemo } from 'react';
import { startOfWeek, endOfWeek, eachDayOfInterval, format, isSameDay, subWeeks, isFuture, isToday } from 'date-fns';
import { useChatHistory } from '@/contexts/ChatHistoryContext';
import { useAuth } from '@/contexts/AuthContext';
import { Loader2, Calendar, FileText, ChevronDown, ChevronRight, Info } from 'lucide-react';
import DashboardHeader from '../DashboardHeader';
import { Card, CardHeader, CardTitle, CardContent } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Button } from '@/components/ui/button';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import type { ChatSession, ExtractedTaskSchema } from '@/types/chat';
import { cn } from '@/lib/utils';

interface DayData {
  date: Date;
  sessions: ChatSession[];
  totalTasks: number;
}

const DayColumn: React.FC<{ day: DayData }> = ({ day }) => {
  const [isExpanded, setIsExpanded] = useState(true);

  const isFutureDay = isFuture(day.date) && !isSameDay(day.date, new Date());
  const isTodayDay = isToday(day.date);

  return (
    <div className={cn("flex-1 min-w-[280px] h-full flex flex-col rounded-lg", 
        isFutureDay ? "bg-muted/30" : "bg-card/50",
        isTodayDay && "border-2 border-primary"
    )}>
      <div 
        className="flex items-center justify-between p-3 border-b cursor-pointer"
        onClick={() => setIsExpanded(!isExpanded)}
      >
        <div className="flex items-center gap-2">
            <h3 className={cn("font-semibold", isFutureDay && "text-muted-foreground")}>{format(day.date, 'EEEE')}</h3>
            {day.totalTasks > 0 && <Badge variant={isTodayDay ? "default" : "secondary"}>{day.totalTasks}</Badge>}
        </div>
        <div className="text-muted-foreground">
            {isExpanded ? <ChevronDown size={16} /> : <ChevronRight size={16} />}
        </div>
      </div>
      {isExpanded && (
        <ScrollArea className="flex-1">
          <div className="p-3 space-y-3">
            {day.sessions.length > 0 ? (
              day.sessions.map(session => (
                <div key={session.id}>
                  <Card className="shadow-md">
                    <CardHeader className="p-3">
                      <CardTitle className="text-sm font-semibold">{session.title}</CardTitle>
                    </CardHeader>
                    {session.suggestedTasks && session.suggestedTasks.length > 0 && (
                      <CardContent className="p-3 border-t">
                        <ul className="space-y-2 text-sm">
                          {session.suggestedTasks.map((task, index) => (
                             <li key={`${task.id}-${index}`} className="flex items-start gap-2">
                                <span className="mt-1.5 h-1.5 w-1.5 rounded-full bg-primary flex-shrink-0" />
                                <span>{task.title}</span>
                            </li>
                          ))}
                        </ul>
                      </CardContent>
                    )}
                  </Card>
                </div>
              ))
            ) : (
              <div className="text-center text-xs text-muted-foreground py-10 px-4">
                {isFutureDay ? "Plan future tasks or meetings here." : "No sessions or tasks for this day."}
              </div>
            )}
          </div>
        </ScrollArea>
      )}
    </div>
  );
};


export default function ExplorePageContent() {
  const { user } = useAuth();
  const { sessions: chatSessions, isLoadingHistory } = useChatHistory();
  const [weeks, setWeeks] = useState<{ thisWeek: DayData[], lastWeek: DayData[] }>({ thisWeek: [], lastWeek: [] });

  useEffect(() => {
    if (!chatSessions || chatSessions.length === 0) {
        const now = new Date();
        const startOfThisWeek = startOfWeek(now, { weekStartsOn: 1 });
        const endOfThisWeek = endOfWeek(now, { weekStartsOn: 1 });
        const thisWeekDays = eachDayOfInterval({ start: startOfThisWeek, end: endOfThisWeek });
        
        const startOfLastWeek = startOfWeek(subWeeks(now, 1), { weekStartsOn: 1 });
        const endOfLastWeek = endOfWeek(subWeeks(now, 1), { weekStartsOn: 1 });
        const lastWeekDays = eachDayOfInterval({ start: startOfLastWeek, end: endOfLastWeek });

        setWeeks({
            thisWeek: thisWeekDays.map(date => ({ date, sessions: [], totalTasks: 0 })),
            lastWeek: lastWeekDays.map(date => ({ date, sessions: [], totalTasks: 0 }))
        });
        return;
    };

    const processSessions = (weekStart: Date, weekEnd: Date): DayData[] => {
      const weekDays = eachDayOfInterval({ start: weekStart, end: weekEnd });
      return weekDays.map(day => {
        const sessionsForDay = chatSessions.filter(session => 
          isSameDay(session.lastActivityAt instanceof Date ? session.lastActivityAt : session.lastActivityAt.toDate(), day)
        );
        const totalTasks = sessionsForDay.reduce((acc, session) => acc + (session.suggestedTasks?.length || 0), 0);
        return {
          date: day,
          sessions: sessionsForDay,
          totalTasks,
        };
      });
    };
    
    const now = new Date();
    const startOfThisWeek = startOfWeek(now, { weekStartsOn: 1 });
    const endOfThisWeek = endOfWeek(now, { weekStartsOn: 1 });
    const thisWeekData = processSessions(startOfThisWeek, endOfThisWeek);
    
    const startOfLastWeek = startOfWeek(subWeeks(now, 1), { weekStartsOn: 1 });
    const endOfLastWeek = endOfWeek(subWeeks(now, 1), { weekStartsOn: 1 });
    const lastWeekData = processSessions(startOfLastWeek, endOfLastWeek);

    setWeeks({ thisWeek: thisWeekData, lastWeek: lastWeekData });

  }, [chatSessions]);

  if (isLoadingHistory) {
    return (
      <div className="flex items-center justify-center h-full">
        <Loader2 className="h-10 w-10 animate-spin text-primary" />
        <p className="ml-3 text-muted-foreground">Loading your weekly exploration...</p>
      </div>
    );
  }


  return (
    <div className="flex flex-col h-full bg-background">
      <DashboardHeader pageIcon={Calendar} pageTitle={<h1 className="text-xl font-bold font-headline">Weekly Exploration</h1>} />
      <div className="flex-grow p-4 space-y-6 overflow-hidden">
        <Alert>
            <Info className="h-4 w-4" />
            <AlertTitle>Explore Your Week</AlertTitle>
            <AlertDescription>
                This timeline shows your chat sessions and the tasks generated from them, organized by day. Click on a day to expand or collapse it.
            </AlertDescription>
        </Alert>
        <div className="flex flex-col space-y-8 h-full pb-12">
            {/* Last Week */}
            <div className="flex flex-col space-y-3">
                <h2 className="text-lg font-semibold font-headline text-muted-foreground px-1">Last Week</h2>
                <div className="flex gap-4 overflow-x-auto pb-4 h-80">
                   {weeks.lastWeek.map(day => <DayColumn key={day.date.toString()} day={day} />)}
                </div>
            </div>

             {/* This Week */}
            <div className="flex flex-col space-y-3">
                <h2 className="text-lg font-semibold font-headline px-1">This Week</h2>
                 <div className="flex gap-4 overflow-x-auto pb-4 h-80">
                   {weeks.thisWeek.map(day => <DayColumn key={day.date.toString()} day={day} />)}
                </div>
            </div>
        </div>
      </div>
    </div>
  );
}
