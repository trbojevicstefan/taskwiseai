// src/components/dashboard/meetings/MeetingDetailPageContent.tsx
"use client";

import React, { useEffect, useState, useMemo, useCallback } from 'react';
import { useRouter } from 'next/navigation';
import { useMeetingHistory } from '@/contexts/MeetingHistoryContext';
import { useChatHistory } from '@/contexts/ChatHistoryContext';
import { usePlanningHistory } from '@/contexts/PlanningHistoryContext';
import { Loader2, Video, Users, ListChecks, MessageSquare, Brain, Tag, Plus, X } from 'lucide-react';
import DashboardHeader from '../DashboardHeader';
import { Card, CardHeader, CardTitle, CardContent } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import TaskDisplayItem from '@/components/dashboard/chat/TaskDisplayItem';
import type { ExtractedTaskSchema } from '@/types/chat';
import { useToast } from '@/hooks/use-toast';
import { v4 as uuidv4 } from 'uuid';

const getInitials = (name: string) => name ? name.split(' ').map(n => n[0]).join('').toUpperCase().substring(0, 2) : 'U';

export default function MeetingDetailPageContent({ meetingId }: { meetingId: string }) {
  const router = useRouter();
  const { meetings, isLoadingMeetingHistory, updateMeeting } = useMeetingHistory();
  const { sessions: chatSessions, createNewSession: createNewChatSession, setActiveSessionId } = useChatHistory();
  const { planningSessions, createNewPlanningSession, setActivePlanningSessionId } = usePlanningHistory();
  const { toast } = useToast();
  
  const [meeting, setMeeting] = useState(meetings.find(m => m.id === meetingId));
  const [isEditingTags, setIsEditingTags] = useState(false);
  const [newTag, setNewTag] = useState('');
  
  const [tasks, setTasks] = useState<ExtractedTaskSchema[]>([]);
  const [selectedTaskIds, setSelectedTaskIds] = useState(new Set<string>());

  useEffect(() => {
    if (!isLoadingMeetingHistory) {
      const currentMeeting = meetings.find(m => m.id === meetingId);
      setMeeting(currentMeeting);
      setTasks(currentMeeting?.extractedTasks || []);
      if (currentMeeting?.chatSessionId) setActiveSessionId(currentMeeting.chatSessionId);
      if (currentMeeting?.planningSessionId) setActivePlanningSessionId(currentMeeting.planningSessionId);
    }
  }, [meetingId, meetings, isLoadingMeetingHistory, setActiveSessionId, setActivePlanningSessionId]);
  
  const linkedChatSession = useMemo(() => chatSessions.find(s => s.sourceMeetingId === meetingId), [chatSessions, meetingId]);
  const linkedPlanningSession = useMemo(() => planningSessions.find(s => s.sourceMeetingId === meetingId), [planningSessions, meetingId]);
  
  const tasksGroupedByPerson = useMemo(() => {
    if (!tasks || tasks.length === 0) return [];

    const personMap: { [key: string]: ExtractedTaskSchema[] } = {};
    const generalTasks: ExtractedTaskSchema[] = [];

    (tasks || []).forEach(task => {
        if (task.assigneeName) {
            if (!personMap[task.assigneeName]) {
                personMap[task.assigneeName] = [];
            }
            personMap[task.assigneeName].push(task);
        } else {
            generalTasks.push(task);
        }
    });
    
    const personGroups: ExtractedTaskSchema[] = Object.entries(personMap).map(([name, personTasks]) => ({
        id: `person-group-${name.replace(/\s+/g, '-')}`,
        title: name,
        subtasks: personTasks,
        priority: 'medium',
        isPersonGroup: true,
    }));

    if (generalTasks.length > 0) {
        personGroups.push({
            id: 'general-tasks-group',
            title: 'General Tasks',
            subtasks: generalTasks,
            priority: 'medium',
            isPersonGroup: true,
        });
    }

    return personGroups;
  }, [tasks]);

  const handleUpdateTasks = useCallback((newTasks: ExtractedTaskSchema[]) => {
      setTasks(newTasks);
      updateMeeting(meetingId, { extractedTasks: newTasks });
  }, [meetingId, updateMeeting]);

  const getTaskAndAllDescendantIds = (task: ExtractedTaskSchema): Set<string> => {
    const ids = new Set<string>();
    const queue: ExtractedTaskSchema[] = [task];
    while (queue.length > 0) {
        const current = queue.shift()!;
        ids.add(current.id);
        current.subtasks?.forEach(subTask => queue.push(subTask));
    }
    return ids;
  };

  const getAncestors = (taskId: string, allTasks: ExtractedTaskSchema[]): string[] => {
      const path: string[] = [];
      const findPath = (currentTask: ExtractedTaskSchema, targetId: string, currentPath: string[]): boolean => {
        currentPath.push(currentTask.id);
        if (currentTask.id === targetId) return true;
        if (currentTask.subtasks) {
          for (const sub of currentTask.subtasks) {
            if (findPath(sub, targetId, currentPath)) return true;
          }
        }
        currentPath.pop();
        return false;
      };
      for (const task of allTasks) {
        if (findPath(task, taskId, path)) break;
        else path.length = 0;
      }
      if (path.length > 0) path.pop();
      return path;
  };

  const getCheckboxState = useCallback((task: ExtractedTaskSchema): 'checked' | 'unchecked' | 'indeterminate' => {
      const allDescendantIdsWithSelf = Array.from(getTaskAndAllDescendantIds(task));
      const selectedCount = allDescendantIdsWithSelf.filter(id => selectedTaskIds.has(id)).length;
      if (selectedCount === 0) return 'unchecked';
      if (selectedCount === allDescendantIdsWithSelf.length) return 'checked';
      return 'indeterminate';
  }, [selectedTaskIds]);

  const handleToggleSelection = useCallback((taskId: string, isSelectedNow: boolean) => {
    setSelectedTaskIds(prevSelectedIds => {
      const newSelectedIds = new Set(prevSelectedIds);
      const findTaskRecursive = (searchTasks: ExtractedTaskSchema[], id: string): ExtractedTaskSchema | null => {
        for (const t of searchTasks) {
          if (t.id === id) return t;
          if (t.subtasks) {
            const found = findTaskRecursive(t.subtasks, id);
            if (found) return found;
          }
        }
        return null;
      };
      const taskToToggle = findTaskRecursive(tasks, taskId);
      if (!taskToToggle) return newSelectedIds;
  
      const idsToUpdate = getTaskAndAllDescendantIds(taskToToggle);
      idsToUpdate.forEach(id => isSelectedNow ? newSelectedIds.add(id) : newSelectedIds.delete(id));
  
      const ancestors = getAncestors(taskId, tasks);
      ancestors.forEach(ancestorId => {
        const ancestorTask = findTaskRecursive(tasks, ancestorId);
        if (ancestorTask?.subtasks) {
          const allChildrenSelected = ancestorTask.subtasks.every(sub => getCheckboxState(sub) === 'checked');
          if (allChildrenSelected) {
            newSelectedIds.add(ancestorId);
          } else {
            newSelectedIds.delete(ancestorId);
          }
        }
      });
      return newSelectedIds;
    });
  }, [tasks, getCheckboxState]);

  const handleDismissSuggestion = (taskId: string) => {
    const filterTasks = (currentTasks: ExtractedTaskSchema[]): ExtractedTaskSchema[] => {
        return currentTasks.filter(t => t.id !== taskId).map(t => {
            if (t.subtasks) {
                return { ...t, subtasks: filterTasks(t.subtasks) };
            }
            return t;
        });
    };
    const newTasks = filterTasks(tasks);
    handleUpdateTasks(newTasks);
    setSelectedTaskIds(prev => {
        const newSet = new Set(prev);
        newSet.delete(taskId);
        return newSet;
    });
    toast({ title: "Task Dismissed" });
  };


  const handleStartChat = async () => {
    if (!meeting) return;
    if (linkedChatSession) {
        setActiveSessionId(linkedChatSession.id);
        router.push('/chat');
    } else {
        const newSession = await createNewChatSession({ title: `Chat about "${meeting.title}"`, sourceMeetingId: meeting.id, initialTasks: tasks, initialPeople: meeting.attendees });
        if (newSession) {
            await updateMeeting(meeting.id, { chatSessionId: newSession.id });
            setActiveSessionId(newSession.id);
            router.push('/chat');
        }
    }
  };

  const handleStartPlan = async () => {
    if (!meeting) return;
    if (linkedPlanningSession) {
        setActivePlanningSessionId(linkedPlanningSession.id);
        router.push('/planning');
    } else {
        const newSession = await createNewPlanningSession(meeting.summary, tasks, `Plan from "${meeting.title}"`, meeting.id);
        if (newSession) {
            await updateMeeting(meeting.id, { planningSessionId: newSession.id });
            setActivePlanningSessionId(newSession.id);
            router.push('/planning');
        }
    }
  };

  const handleAddTag = async () => {
    if (!meeting || !newTag.trim()) return;
    const currentTags = meeting.tags || [];
    if (!currentTags.includes(newTag.trim())) {
      const updatedTags = [...currentTags, newTag.trim()];
      await updateMeeting(meeting.id, { tags: updatedTags });
    }
    setNewTag('');
    setIsEditingTags(false);
  };

  const handleRemoveTag = async (tagToRemove: string) => {
    if (!meeting) return;
    const updatedTags = (meeting.tags || []).filter(t => t !== tagToRemove);
    await updateMeeting(meeting.id, { tags: updatedTags });
  };


  if (isLoadingMeetingHistory) {
    return (
      <div className="flex items-center justify-center h-full">
        <Loader2 className="h-10 w-10 animate-spin text-primary" />
      </div>
    );
  }

  if (!meeting) {
    return (
      <div className="flex flex-col h-full">
        <DashboardHeader pageIcon={Video} pageTitle="Meeting Not Found" />
        <div className="flex-grow flex items-center justify-center">
          <p className="text-muted-foreground">Could not find the specified meeting.</p>
        </div>
      </div>
    );
  }

  return (
    <div className="flex flex-col h-full">
      <DashboardHeader
        pageIcon={Video}
        pageTitle={<h1 className="text-2xl font-bold font-headline truncate" title={meeting.title}>{meeting.title}</h1>}
      >
        <div className="flex items-center gap-2">
            <Button onClick={handleStartChat} variant="outline" size="sm" className="gem-button bg-background">
                <MessageSquare className="mr-2 h-4 w-4"/>
                {linkedChatSession ? "Go to Chat" : "Start Chat"}
            </Button>
            <Button onClick={handleStartPlan} variant="outline" size="sm" className="gem-button bg-background">
                <Brain className="mr-2 h-4 w-4"/>
                {linkedPlanningSession ? "Go to Plan" : "Start Plan"}
            </Button>
        </div>
      </DashboardHeader>
      <ScrollArea className="flex-grow">
        <div className="p-4 sm:p-6 lg:p-8 space-y-6">
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            <div className="lg:col-span-2 space-y-6">
               <Card>
                <CardHeader>
                  <CardTitle>AI Summary</CardTitle>
                </CardHeader>
                <CardContent>
                  <p className="text-base text-foreground/90 whitespace-pre-wrap">{meeting.summary}</p>
                </CardContent>
              </Card>
              <Card>
                <CardHeader>
                  <CardTitle>Action Items ({tasks.length})</CardTitle>
                </CardHeader>
                <CardContent className="space-y-1 p-2">
                   {tasksGroupedByPerson.length > 0 ? (
                    tasksGroupedByPerson.map((groupTask: ExtractedTaskSchema) => (
                      <TaskDisplayItem
                        key={groupTask.id}
                        task={groupTask}
                        currentSelectedIds={selectedTaskIds}
                        getCheckboxState={getCheckboxState}
                        onToggleSelection={handleToggleSelection}
                        onDismissSuggestion={handleDismissSuggestion}
                        onBreakDown={() => {}}
                        onSimplify={() => {}}
                        onViewDetails={() => {}}
                        onAssignPerson={() => {}}
                        isProcessing={false}
                        taskBeingProcessedId={null}
                        level={0}
                        isSelected={selectedTaskIds.has(groupTask.id)}
                        isIndeterminate={getCheckboxState(groupTask) === 'indeterminate'}
                      />
                    ))
                  ) : (
                    <p className="text-sm text-muted-foreground py-4 text-center">
                      No action items were extracted from this meeting.
                    </p>
                  )}
                </CardContent>
              </Card>
            </div>
            <div className="space-y-6">
              <Card>
                <CardHeader>
                  <CardTitle className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                        <Tag className="h-5 w-5 text-muted-foreground"/>
                        Tags
                    </div>
                    <Button variant="ghost" size="icon" className="h-7 w-7" onClick={() => setIsEditingTags(!isEditingTags)}>
                        {isEditingTags ? <X className="h-4 w-4" /> : <Plus className="h-4 w-4" />}
                    </Button>
                  </CardTitle>
                </CardHeader>
                <CardContent>
                    <div className="flex flex-wrap gap-2">
                        {(meeting.tags || []).map(tag => (
                            <Badge key={tag} variant="secondary" className="text-sm py-1">
                                {tag}
                                <button onClick={() => handleRemoveTag(tag)} className="ml-2 rounded-full hover:bg-background/50 p-0.5">
                                    <X className="h-3 w-3"/>
                                </button>
                            </Badge>
                        ))}
                        {isEditingTags && (
                             <div className="flex items-center gap-2 w-full">
                                <Input 
                                    placeholder="Add a new tag..."
                                    value={newTag}
                                    onChange={(e) => setNewTag(e.target.value)}
                                    onKeyDown={(e) => e.key === 'Enter' && handleAddTag()}
                                    className="h-8"
                                    autoFocus
                                />
                                <Button size="sm" onClick={handleAddTag}>Add</Button>
                            </div>
                        )}
                        {!isEditingTags && (!meeting.tags || meeting.tags.length === 0) && (
                            <p className="text-sm text-muted-foreground">No tags assigned.</p>
                        )}
                    </div>
                </CardContent>
              </Card>
              <Card>
                <CardHeader>
                  <CardTitle>Attendees ({meeting.attendees.length})</CardTitle>
                </CardHeader>
                <CardContent className="space-y-3">
                  {meeting.attendees.map((attendee, index) => (
                    <div key={index} className="flex items-center gap-3">
                      <Avatar>
                        <AvatarImage src={`https://api.dicebear.com/8.x/initials/svg?seed=${attendee.name}`} />
                        <AvatarFallback>{getInitials(attendee.name)}</AvatarFallback>
                      </Avatar>
                      <div>
                        <p className="font-semibold">{attendee.name}</p>
                        {attendee.title && <p className="text-xs text-muted-foreground">{attendee.title}</p>}
                      </div>
                    </div>
                  ))}
                   {meeting.attendees.length === 0 && <p className="text-sm text-muted-foreground">No attendees identified.</p>}
                </CardContent>
              </Card>
              <Card>
                <CardHeader>
                  <CardTitle>Full Transcript</CardTitle>
                </CardHeader>
                <CardContent>
                  <ScrollArea className="h-96 rounded-md border p-4 bg-background">
                     <p className="text-sm text-foreground/80 whitespace-pre-wrap">{meeting.originalTranscript}</p>
                  </ScrollArea>
                </CardContent>
              </Card>
            </div>
          </div>
        </div>
      </ScrollArea>
    </div>
  );
}
