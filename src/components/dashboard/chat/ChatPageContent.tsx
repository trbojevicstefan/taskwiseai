
// src/components/dashboard/chat/ChatPageContent.tsx
"use client";

import React, { useState, useRef, useEffect, useCallback, useMemo } from 'react';
import { v4 as uuidv4 } from 'uuid';
import { motion } from 'framer-motion';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { Paperclip, Send, Bot, User, Loader2, Sparkles, PlusCircle, ChevronDown, ChevronRight, CheckSquare as CheckSquareIconLucide, CheckCircle2, RefreshCw, XCircle, MoreVertical, Brain, Zap as SimplifyIcon, Edit3, Share2, Copy, X, Info, Folder as FolderIcon, FolderOpen, Eye, ClipboardPaste, Trash2 as ClearIcon, FileDown, User as UserIcon, Briefcase, Code, Users, UserPlus, ListChecks, ChevronsRight, ChevronsLeft, Network, Flame, CalendarDays, ExternalLink, Trash2, ListFilter } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { useAuth } from '@/contexts/AuthContext';
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { extractTasksFromChat, type ExtractTasksFromChatInput, type ExtractTasksFromChatOutput } from '@/ai/flows/extract-tasks';
import { simplifyTaskBranch, type SimplifyTaskBranchInput, type SimplifyTaskBranchOutput } from '@/ai/flows/simplify-task-branch-flow';
import { summarizeAndExtractFromTranscript } from '@/ai/flows/summarize-and-extract-from-transcript';
import { useToast } from "@/hooks/use-toast";
import { useChatHistory } from '@/contexts/ChatHistoryContext';
import { useFolders } from '@/contexts/FolderContext';
import { useUIState } from '@/contexts/UIStateContext';
import { useTasks } from '@/contexts/TaskContext';
import type { Folder } from '@/types/folder';
import type { Message as ChatMessageType, ExtractedTaskSchema } from '@/types/chat';
import type { AppUser } from '@/contexts/AuthContext';
import { Skeleton } from '@/components/ui/skeleton';
import { cn } from '@/lib/utils';
import TaskDetailDialog from '@/components/dashboard/planning/TaskDetailDialog';
import QuickShare from '@/components/dashboard/chat/QuickShare';
import PeopleDiscoveryDialog from '@/components/dashboard/people/PeopleDiscoveryDialog';
import { Sheet, SheetContent, SheetHeader, SheetTitle, SheetDescription } from '@/components/ui/sheet';
import { useIsMobile } from '@/hooks/use-mobile';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from '@/components/ui/dialog';
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';
import { Textarea } from '@/components/ui/textarea';
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
  DropdownMenuSub,
  DropdownMenuSubTrigger,
  DropdownMenuPortal,
  DropdownMenuSubContent,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
} from "@/components/ui/dropdown-menu";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import { Logo } from '@/components/ui/logo';
import { sanitizeTaskForFirestore, addPerson, onPeopleSnapshot, type Person } from '@/lib/firebase/firestore';
import { shareTasksNative, formatTasksToText } from '@/lib/exportUtils';
import type { StyleOption } from '@/types/paste-options';
import AssignPersonDialog from '../planning/AssignPersonDialog';
import SetDueDateDialog from '../planning/SetDueDateDialog';
import DashboardHeader from '../DashboardHeader';
import { DragSelectSlider } from './DragSelectSlider';
import { RadialMenu } from './RadialMenu';
import TaskDisplayItem from './TaskDisplayItem';
import ProjectSelectionDialog, { type Project } from './ProjectSelectionDialog';
import { useMeetingHistory } from '@/contexts/MeetingHistoryContext';
import Link from 'next/link';


const findTaskById = (tasks: ExtractedTaskSchema[], taskId: string): ExtractedTaskSchema | null => {
  for (const task of tasks) {
    if (task.id === taskId) return task;
    if (task.subtasks) {
      const foundInSubtask = findTaskById(task.subtasks, taskId);
      if (foundInSubtask) return foundInSubtask;
    }
  }
  return null;
};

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


const truncateTitle = (title: string | undefined, maxLength: number = 20): string => {
  if (!title) return "New Chat";
  if (title.length <= maxLength) return title;
  return title.substring(0, maxLength - 3) + "...";
};


// Helper to convert nulls to undefineds for AI schema compatibility
const sanitizeTasksForAI = (tasks: ExtractedTaskSchema[]): any[] => {
  return tasks.map(task => {
    const sanitizedTask: any = { ...task };
    for (const key in sanitizedTask) {
      if (sanitizedTask[key] === null) {
        delete sanitizedTask[key];
      }
    }
    if (sanitizedTask.subtasks) {
      sanitizedTask.subtasks = sanitizeTasksForAI(sanitizedTask.subtasks);
    }
    return sanitizedTask;
  });
};

const useTypingEffect = (fullText: string, speed = 50, onFinished?: () => void) => {
    const [displayedText, setDisplayedText] = useState('');
    const words = useMemo(() => fullText.split(' '), [fullText]);

    useEffect(() => {
        setDisplayedText('');
        if (fullText) {
            let i = 0;
            const timer = setInterval(() => {
                if (i < words.length) {
                    setDisplayedText(prev => prev + (prev ? ' ' : '') + words[i]);
                    i++;
                } else {
                    clearInterval(timer);
                    if(onFinished) onFinished();
                }
            }, speed);
            return () => clearInterval(timer);
        }
    }, [fullText, words, speed, onFinished]);

    return displayedText;
};


const MessageDisplay: React.FC<{ message: ChatMessageType; onShowFullText: (text: string) => void; onAnimationComplete: (id: string) => void; hasAnimated: boolean; }> = ({ message, onShowFullText, onAnimationComplete, hasAnimated }) => {
  const isTyping = message.id === 'ai-typing-indicator';
  
  const handleAnimationFinish = useCallback(() => {
    onAnimationComplete(message.id);
  }, [onAnimationComplete, message.id]);

  const animatedText = useTypingEffect(message.text, 50, handleAnimationFinish);
  const displayedText = message.sender === 'ai' && !hasAnimated ? animatedText : message.text;
  
  if (isTyping) {
    return (
      <div className="flex items-end gap-2 p-3">
        <div className="h-2 w-2 bg-primary rounded-full animate-wave-breath" />
        <div className="h-2 w-2 bg-primary rounded-full animate-wave-breath" style={{ animationDelay: '0.2s' }} />
        <div className="h-2 w-2 bg-primary rounded-full animate-wave-breath" style={{ animationDelay: '0.4s' }} />
      </div>
    );
  }

  const contentPreview = message.attachedContent ? message.attachedContent.substring(0, 300) + (message.attachedContent.length > 300 ? '...' : '') : null;

  return (
    <div className={`max-w-[70%] ${message.sender === 'user' ? 'self-end' : 'self-start'}`}>
      {contentPreview && (
          <div
            role="button"
            tabIndex={0}
            className="mb-2 p-3 rounded-xl shadow-md bg-muted text-muted-foreground border relative cursor-pointer hover:bg-muted/80"
            onClick={() => onShowFullText(message.attachedContent ?? '')}
            onKeyDown={(e) => (e.key === 'Enter' || e.key === ' ') && onShowFullText(message.attachedContent ?? '')}
          >
            <pre className="text-xs font-mono whitespace-pre-wrap break-words">
                <code>{contentPreview}</code>
            </pre>
            <Badge variant="secondary" className="absolute bottom-2 right-2 text-xs">PASTED</Badge>
          </div>
      )}
      {message.text && (
        <div className={`p-3 rounded-xl shadow-md ${message.sender === 'user' ? 'bg-primary text-primary-foreground' : 'bg-card text-card-foreground border'}`}>
          <div className="text-sm font-body whitespace-pre-wrap" dangerouslySetInnerHTML={{ __html: displayedText.replace(/\n/g, '<br />') }} />
        </div>
      )}
    </div>
  );
};

const styleOptions: { id: StyleOption, label: string, icon: React.ElementType }[] = [
    { id: 'meeting_transcript', label: 'Meeting', icon: Users },
    { id: 'general', label: 'General', icon: Sparkles },
    { id: 'vibe_coding', label: 'Developer', icon: Code },
    { id: 'ai_gemini', label: 'Gemini', icon: Bot },
];

type SuggestionFilter = "all" | "people" | "general" | "selected";
const suggestionFilters: { key: SuggestionFilter; label: string }[] = [
    { key: "all", label: "View All" },
    { key: "people", label: "People Tasks" },
    { key: "general", label: "General Tasks" },
];


export default function ChatPageContent() {
  const { user } = useAuth();
  const { toast } = useToast();
  const {
    activeSessionId,
    setActiveSessionId,
    getActiveSession,
    addMessageToActiveSession,
    createNewSession,
    isLoadingHistory,
    updateActiveSessionSuggestions,
    removeSuggestionFromActiveSession,
    updateSessionTitle,
    updateSession,
  } = useChatHistory();
  const { folders } = useFolders();
  const { showCopyHint, setShowCopyHint, generationStyle, setGenerationStyle } = useUIState();
  const { projects, isLoadingProjects, addProject } = useTasks();
  const { createNewMeeting } = useMeetingHistory();

  const [inputValue, setInputValue] = useState('');
  const [pastedContent, setPastedContent] = useState('');
  const [isSendingMessage, setIsSendingMessage] = useState(false);
  const [suggestedTasksPanel, setSuggestedTasksPanel] = useState<ExtractedTaskSchema[]>([]);
  const [selectedTaskIds, setSelectedTaskIds] = useState<Set<string>>(new Set());
  const [lastMessageForTaskGeneration, setLastMessageForTaskGeneration] = useState<string | null>(null);

  const [isProcessingAiAction, setIsProcessingAiAction] = useState(false);
  
  const [isEditingTitle, setIsEditingTitle] = useState(false);
  const [editableTitle, setEditableTitle] = useState("");
  
  const [isTaskDetailDialogVisible, setIsTaskDetailDialogVisible] = useState(false);
  const [taskForDetailView, setTaskForDetailView] = useState<ExtractedTaskSchema | null>(null);
  const [isSetDueDateDialogOpen, setIsSetDueDateDialogOpen] = useState(false);

  const [isFullTextViewerOpen, setIsFullTextViewerOpen] = useState(false);
  const [editedPastedContent, setEditedPastedContent] = useState("");
  const [isEditingPastedContent, setIsEditingPastedContent] = useState(false);
  const [textForViewer, setTextForViewer] = useState("");
  
  const [animatedMessages, setAnimatedMessages] = useState<Set<string>>(new Set());

  const [taskToShare, setTaskToShare] = useState<ExtractedTaskSchema | null>(null);

  const [isAssignPersonDialogOpen, setIsAssignPersonDialogOpen] = useState(false);
  const [people, setPeople] = useState<Person[]>([]);
  const [isLoadingPeople, setIsLoadingPeople] = useState(true);

  const [isDiscoveryDialogOpen, setIsDiscoveryDialogOpen] = useState(false);

  const [isSuggestionsPanelOpen, setIsSuggestionsPanelOpen] = useState(true);
  
  const [suggestionFilter, setSuggestionFilter] = useState<SuggestionFilter>("all");
  
  const [radialMenuState, setRadialMenuState] = useState<{ open: boolean; x: number; y: number }>({ open: false, x: 0, y: 0 });
  const [isSelectionDragging, setIsSelectionDragging] = useState(false);
  const [taskToDelete, setTaskToDelete] = useState<string | null>(null);
  
  const [isProjectDialogVisible, setIsProjectDialogVisible] = useState(false);
  const [tasksForProject, setTasksForProject] = useState<ExtractedTaskSchema[]>([]);


  const scrollAreaRef = useRef<HTMLDivElement>(null);
  const currentMessages = getActiveSession()?.messages || [];
  const isTabletOrMobile = useIsMobile();
  
  useEffect(() => {
    if (scrollAreaRef.current) {
        scrollAreaRef.current.scrollTop = scrollAreaRef.current.scrollHeight;
    }
  }, [currentMessages]);

  useEffect(() => {
    if (user?.uid) {
      setIsLoadingPeople(true);
      const unsubscribe = onPeopleSnapshot(user.uid, (loadedPeople) => {
        setPeople(loadedPeople);
        setIsLoadingPeople(false);
      });
      return () => unsubscribe();
    }
  }, [user]);

  const handleShowFullText = (text: string) => {
    setTextForViewer(text);
    setIsEditingPastedContent(false);
    setIsFullTextViewerOpen(true);
  };
  
  const handleAnimationComplete = useCallback((messageId: string) => {
    setAnimatedMessages(prev => {
        const newSet = new Set(prev);
        newSet.add(messageId);
        return newSet;
    });
  }, []);

  useEffect(() => {
    const activeSession = getActiveSession();
    if (activeSession) {
      // Don't auto-open dialog if onboarding is not complete
      if (user?.onboardingCompleted && (activeSession.people || []).length > 0) {
        const hasSeenPopup = sessionStorage.getItem(`seen-people-popup-${activeSession.id}`);
        if (!hasSeenPopup) {
          setIsDiscoveryDialogOpen(true);
          sessionStorage.setItem(`seen-people-popup-${activeSession.id}`, 'true');
        }
      }
    }
  }, [activeSessionId, user?.onboardingCompleted, getActiveSession]);


  useEffect(() => {
    if (activeSessionId) {
      const activeSession = getActiveSession();
      if(activeSession) {
        const allMessageIds = activeSession.messages.map(m => m.id);
        setAnimatedMessages(new Set(allMessageIds));
      }
    } else {
        setAnimatedMessages(new Set());
    }
  }, [activeSessionId, getActiveSession]);


  const getInitials = (name: string | null | undefined) => (name ? name.split(' ').map(n => n[0]).join('').toUpperCase().substring(0, 2) : 'U');
  const userAvatar = user?.photoURL || `https://api.dicebear.com/8.x/initials/svg?seed=${user?.displayName || user?.email}`;
  const userName = user?.displayName || 'User';
  const aiName = "TaskWise AI";
  const CurrentStyleIcon = styleOptions.find(opt => opt.id === generationStyle)?.icon || Sparkles;

  useEffect(() => {
    const currentActiveSession = getActiveSession();
    if (currentActiveSession) {
      setSuggestedTasksPanel(currentActiveSession.suggestedTasks || []);
       setEditableTitle(currentActiveSession.title);
      if (!lastMessageForTaskGeneration && currentActiveSession.messages.length > 0) {
         const lastUserMsg = [...currentActiveSession.messages].reverse().find(m => m.sender === 'user');
         setLastMessageForTaskGeneration(lastUserMsg?.text || null);
      } else if (currentActiveSession.messages.length === 0) {
         setLastMessageForTaskGeneration(null);
      }

    } else {
      setSuggestedTasksPanel([]);
      setLastMessageForTaskGeneration(null);
      setEditableTitle("New Chat");
    }
    setSelectedTaskIds(new Set());
    setIsEditingTitle(false);
    setPastedContent('');
    // Logic to show/hide panel based on screen size and content
    const shouldShow = currentActiveSession?.suggestedTasks?.length > 0;
    if (shouldShow && !isTabletOrMobile) {
        setIsSuggestionsPanelOpen(true);
    } else if (isTabletOrMobile) {
        setIsSuggestionsPanelOpen(false);
    }
  }, [activeSessionId, getActiveSession, isTabletOrMobile]);


  useEffect(() => {
    if (selectedTaskIds.size > 0) {
      setShowCopyHint(true);
      const timer = setTimeout(() => setShowCopyHint(false), 4000);
      return () => clearTimeout(timer);
    } else {
      setShowCopyHint(false);
    }
  }, [selectedTaskIds, setShowCopyHint]);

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
    const allDescendantIds = Array.from(getTaskAndAllDescendantIds(task));
    
    // Filter out descendants that are already marked as added
    const unaddedDescendants = allDescendantIds.filter(id => {
        const descendantTask = findTaskById(suggestedTasksPanel, id);
        return descendantTask && !descendantTask.addedToProjectId;
    });

    // If there are no un-added descendants, the parent is effectively "checked" as there's nothing left to select.
    if (unaddedDescendants.length === 0) return 'checked';

    const selectedUnadded = unaddedDescendants.filter(id => selectedTaskIds.has(id));

    if (selectedUnadded.length === 0) return 'unchecked';
    if (selectedUnadded.length === unaddedDescendants.length) return 'checked';
    return 'indeterminate';
  }, [selectedTaskIds, suggestedTasksPanel]);


  const handleToggleSelection = useCallback((taskId: string, isSelectedNow: boolean) => {
    setSelectedTaskIds(prevSelectedIds => {
      const newSelectedIds = new Set(prevSelectedIds);
      const taskToToggle = findTaskById(suggestedTasksPanel, taskId);
      if (!taskToToggle) return newSelectedIds;
  
      // Get all descendant IDs, including the task itself
      const idsToUpdate = getTaskAndAllDescendantIds(taskToToggle);
  
      // Apply the new selection state to the task and all its descendants
      idsToUpdate.forEach(id => {
        const task = findTaskById(suggestedTasksPanel, id);
        if (task && !task.addedToProjectId) { // Only toggle un-added tasks
          if (isSelectedNow) {
            newSelectedIds.add(id);
          } else {
            newSelectedIds.delete(id);
          }
        }
      });
  
      // Update ancestor states
      const ancestors = getAncestors(taskId, suggestedTasksPanel);
      ancestors.forEach(ancestorId => {
        const ancestorTask = findTaskById(suggestedTasksPanel, ancestorId);
        if (ancestorTask?.subtasks) {
          const allChildrenSelected = ancestorTask.subtasks.every(
            sub => getCheckboxState(sub) === 'checked'
          );
          if (allChildrenSelected) {
            newSelectedIds.add(ancestorId);
          } else {
            newSelectedIds.delete(ancestorId);
          }
        }
      });
  
      return newSelectedIds;
    });
  }, [suggestedTasksPanel, getCheckboxState]);

  const countUnaddedTasksRecursive = (tasks: ExtractedTaskSchema[]): number => {
      let count = 0;
      tasks.forEach(task => {
          if (!task.addedToProjectId) count++;
          if (task.subtasks) count += countUnaddedTasksRecursive(task.subtasks);
      });
      return count;
  };

    const handleCopySelected = () => {
        if (selectedTaskIds.size === 0) {
            toast({ title: "No tasks selected", description: "Please select tasks to copy.", variant: "destructive" });
            return;
        }
        
        const getSelectedTasksRecursive = (tasks: ExtractedTaskSchema[]): ExtractedTaskSchema[] => {
            return tasks.reduce((acc, task) => {
                if (selectedTaskIds.has(task.id)) {
                    acc.push(task);
                } else if (task.subtasks) {
                    const selectedSubtasks = getSelectedTasksRecursive(task.subtasks);
                    if (selectedSubtasks.length > 0) {
                        acc.push({ ...task, subtasks: selectedSubtasks });
                    }
                }
                return acc;
            }, [] as ExtractedTaskSchema[]);
        };

        const tasksToCopy = getSelectedTasksRecursive(suggestedTasksPanel);
        const textToCopy = formatTasksToText(tasksToCopy);
        
        navigator.clipboard.writeText(textToCopy).then(() => {
            toast({ title: "Copied!", description: `${selectedTaskIds.size} tasks copied to clipboard.` });
        }).catch(err => {
            console.error('Failed to copy tasks: ', err);
            toast({ title: "Copy Failed", variant: "destructive" });
        });
    };
    
    // Keyboard shortcut for copying selected tasks
    useEffect(() => {
        const handleKeyDown = (event: KeyboardEvent) => {
            if ((event.ctrlKey || event.metaKey) && event.key === 'c') {
                if (selectedTaskIds.size > 0) {
                  event.preventDefault();
                  handleCopySelected();
                }
            }
        };

        window.addEventListener('keydown', handleKeyDown);
        return () => {
            window.removeEventListener('keydown', handleKeyDown);
        };
    }, [selectedTaskIds, suggestedTasksPanel, toast]);

    const getSelectedTasks = (): ExtractedTaskSchema[] => {
        const getSelectedTasksRecursive = (tasks: ExtractedTaskSchema[]): ExtractedTaskSchema[] => {
            return tasks.reduce((acc, task) => {
                if (selectedTaskIds.has(task.id)) {
                    acc.push(task); 
                } else if (task.subtasks) {
                    const selectedSubtasks = getSelectedTasksRecursive(task.subtasks);
                    if (selectedSubtasks.length > 0) {
                        acc.push({ ...task, subtasks: selectedSubtasks });
                    }
                }
                return acc;
            }, [] as ExtractedTaskSchema[]);
        };
        return getSelectedTasksRecursive(suggestedTasksPanel);
    };


    const handleShareSelected = async () => {
        if (selectedTaskIds.size === 0) {
            toast({ title: "No tasks selected", description: "Please select tasks to share.", variant: "destructive" });
            return;
        }
        const tasksToShare = getSelectedTasks();
        const { success, method } = await shareTasksNative(tasksToShare, currentSessionTitle);
        
        if (success) {
            if(method === 'native') {
              toast({ title: "Shared!", description: "Your tasks have been sent." });
            } else {
              toast({ title: "Copied to Clipboard", description: "Sharing not available, tasks copied instead." });
            }
        } else if (method === 'native') {
            toast({ title: "Share Cancelled", description: "The share action was cancelled.", variant: "default" });
        } else {
            toast({ title: "Share Failed", description: "Could not share or copy tasks.", variant: "destructive" });
        }
    };


  const unaddedTasksInPanel = countUnaddedTasksRecursive(suggestedTasksPanel);
  const areAllUnaddedSuggestionsSelected = unaddedTasksInPanel > 0 && selectedTaskIds.size === unaddedTasksInPanel;

  const handleDiscoveryDialogClose = async (peopleToCreate: any[]) => {
    setIsDiscoveryDialogOpen(false);
    if (!user || !activeSessionId) return;

    if (peopleToCreate.length > 0) {
      toast({
        title: "Adding New People...",
        description: `Saving ${peopleToCreate.length} new people to your directory.`,
      });

      const savedPeople = await Promise.all(
        peopleToCreate.map(async (person) => {
          const personId = await addPerson(user.uid, person, activeSessionId);
          return { ...person, id: personId };
        })
      );

      // We need to refetch people to have the latest list for assignment
      const unsubscribe = onPeopleSnapshot(user.uid, (loadedPeople) => {
        setPeople(loadedPeople);
        // Now assign tasks with the updated people list
        assignTasksToPeople(savedPeople, loadedPeople);
        unsubscribe(); // Unsubscribe after one update
      });

    }
  };

  const assignTasksToPeople = (
    newlySavedPeople: Person[],
    allPeople: Person[]
  ) => {
    const peopleMap = new Map<string, Person>();
    allPeople.forEach((p) => peopleMap.set(p.name.toLowerCase(), p));
    newlySavedPeople.forEach((p) => peopleMap.set(p.name.toLowerCase(), p));

    const assignRecursively = (tasks: ExtractedTaskSchema[]): ExtractedTaskSchema[] => {
      return tasks.map((task) => {
        let newAssignee = task.assignee;
        if (task.assigneeName) {
          const person = peopleMap.get(task.assigneeName.toLowerCase());
          if (person) {
            newAssignee = {
              uid: person.id,
              name: person.name,
              email: person.email,
            };
          }
        }
        return {
          ...task,
          assignee: newAssignee,
          subtasks: task.subtasks ? assignRecursively(task.subtasks) : null,
        };
      });
    };

    const tasksWithAssignees = assignRecursively(suggestedTasksPanel);
    setSuggestedTasksPanel(tasksWithAssignees);
    updateActiveSessionSuggestions(tasksWithAssignees);
    toast({
      title: "Tasks Assigned",
      description: "Tasks have been linked to the respective people.",
    });
  };


  const processTaskGeneration = async (promptText: string, contextText: string | null, detailLevel?: 'light' | 'medium' | 'detailed', isRegeneration: boolean = false) => {
      if (!user?.uid) {
        toast({ title: "Authentication Error", description: "You must be logged in to generate tasks.", variant: "destructive" });
        return;
      }
      setIsSendingMessage(true);
      
      const tempTypingIndicator: ChatMessageType = {
        id: 'ai-typing-indicator',
        text: '',
        sender: 'ai',
        timestamp: Date.now(),
        name: aiName,
      };
      
      if(activeSessionId) {
        await addMessageToActiveSession(tempTypingIndicator);
      }

      const fullMessageForAI = contextText ? `${promptText}\n\n--- Attached Content ---\n${contextText}` : promptText;
      let aiChatResponseText = "I'm having a little trouble. Could you rephrase?";
      let extractedDisplayTasks: ExtractedTaskSchema[] = [];

      try {
        const currentTasks = getActiveSession()?.suggestedTasks || [];
        const sanitizedCurrentTasks = sanitizeTasksForAI(currentTasks);
        const extractInput: ExtractTasksFromChatInput = {
          message: fullMessageForAI,
          isFirstMessage: getActiveSession()?.messages.length === 1, // It's the first if there's only the user message
          requestedDetailLevel: detailLevel,
          existingTasks: sanitizedCurrentTasks.length > 0 ? sanitizedCurrentTasks : undefined,
        };

        const { tasks, chatResponseText, sessionTitle, people: peopleFromAI } = await extractTasksFromChat(extractInput);
        
        aiChatResponseText = chatResponseText;
        if (!isRegeneration) {
          setLastMessageForTaskGeneration(fullMessageForAI);
        }

        if (tasks) { 
          const assignUniqueIds = (tasks: any[]): ExtractedTaskSchema[] =>
            tasks.map((task) => ({
                    ...task,
                    id: uuidv4(),
                    subtasks: task.subtasks ? assignUniqueIds(task.subtasks) : null,
                }));
          extractedDisplayTasks = assignUniqueIds(tasks);
        }
        
        setSuggestedTasksPanel(extractedDisplayTasks);
        updateActiveSessionSuggestions(extractedDisplayTasks);
        setSelectedTaskIds(new Set());
        
        if (sessionTitle && activeSessionId) {
          updateSessionTitle(activeSessionId, sessionTitle);
        }

        if (extractedDisplayTasks.length > 0 && !isSuggestionsPanelOpen) {
          setIsSuggestionsPanelOpen(true);
        }

        if (peopleFromAI && peopleFromAI.length > 0 && activeSessionId) {
            await updateSession(activeSessionId, { people: peopleFromAI });
            toast({
              title: "Meeting Summary Complete",
              description: chatResponseText,
            });
            setIsDiscoveryDialogOpen(true); // Automatically open the dialog on discovery
        } else {
           toast({ title: "AI Suggestions Updated", description: "New suggestions are available in the panel." });
        }

      } catch (error) {
        console.error("Error extracting tasks:", error);
        aiChatResponseText = "Sorry, I encountered an error processing your request. Please try again.";
        toast({ title: "AI Error", description: "Could not process tasks.", variant: "destructive" });
      }

      if(activeSessionId) {
        await addMessageToActiveSession({
            id: `ai-msg-${Date.now()}`,
            text: aiChatResponseText,
            sender: 'ai',
            timestamp: Date.now(),
            name: aiName
        });
      }

      setIsSendingMessage(false);
  };


  const handleSendMessage = async () => {
    if (inputValue.trim() === '' && pastedContent.trim() === '') return;

    const userMessage: ChatMessageType = {
        id: `msg-${Date.now()}`,
        text: inputValue,
        attachedContent: pastedContent || null,
        sender: 'user',
        timestamp: Date.now(),
        avatar: userAvatar,
        name: userName
    };

    setInputValue('');
    let currentPastedContent = pastedContent;
    setPastedContent('');
    
    let currentSessionId = activeSessionId;
    if (!currentSessionId) {
        const newSession = await createNewSession(userMessage);
        if (!newSession) {
            toast({ title: "Error", description: "Could not start a new chat session.", variant: "destructive" });
            return;
        }
        currentSessionId = newSession.id;
    } else {
       await addMessageToActiveSession(userMessage);
    }
    
    if (generationStyle === 'meeting_transcript') {
        setIsSendingMessage(true);
        const tempTypingIndicator: ChatMessageType = { id: 'ai-typing-indicator', text: '', sender: 'ai', timestamp: Date.now(), name: aiName };
        await addMessageToActiveSession(tempTypingIndicator);

        try {
            const meetingContent = userMessage.text || currentPastedContent;
            const result = await summarizeAndExtractFromTranscript({ transcript: meetingContent });
            const meetingTitle = `Meeting: ${result.summary.substring(0, 50)}...`;

            const meetingData = {
                title: meetingTitle,
                originalTranscript: meetingContent,
                summary: result.summary,
                attendees: result.attendees,
                extractedTasks: result.actionItems.map(item => ({...item, subtasks: [] })),
            };
            
            const newMeeting = await createNewMeeting(meetingData);
            
            if (newMeeting) {
                await updateSession(currentSessionId, { sourceMeetingId: newMeeting.id });
                const aiResponseText = `I've created a new meeting record for you: **"${newMeeting.title}"**. You can view the full details and action items here: <a href="/meetings/${newMeeting.id}" class="text-primary underline hover:text-primary/80">View Meeting</a>.`;
                await addMessageToActiveSession({ id: `ai-msg-${Date.now()}`, text: aiResponseText, sender: 'ai', timestamp: Date.now(), name: aiName });
            } else {
                 throw new Error("Failed to create meeting object.");
            }
        } catch (error) {
             console.error("Error processing meeting transcript from chat:", error);
             await addMessageToActiveSession({ id: `ai-msg-error-${Date.now()}`, text: "Sorry, I couldn't process that meeting transcript. Please try again.", sender: 'ai', timestamp: Date.now(), name: aiName });
             toast({ title: "AI Error", description: "Could not process the transcript.", variant: "destructive" });
        } finally {
             setIsSendingMessage(false);
        }

    } else {
        await processTaskGeneration(inputValue, currentPastedContent, undefined, false);
    }
};

  const handleRegenerateSuggestions = async (level: 'light' | 'medium' | 'detailed') => {
    if (!lastMessageForTaskGeneration) {
      toast({ title: "Cannot Regenerate", description: "No previous message context found for task generation.", variant: "destructive"});
      return;
    }
    await processTaskGeneration(lastMessageForTaskGeneration, null, level, true);
  };


  const dismissSuggestion = (taskId: string) => {
    removeSuggestionFromActiveSession(taskId);
    setSuggestedTasksPanel(prev => prev.filter(task => task.id !== taskId));
    setSelectedTaskIds(prev => {
      const newSet = new Set(prev);
      newSet.delete(taskId);
      return newSet;
    });
    toast({ title: `Suggestion Dismissed`, description: "The task suggestion has been removed." });
  };


  const handleBreakDownTask = async (taskToBreakDown: ExtractedTaskSchema) => {
    setIsProcessingAiAction(true);
    setTaskForSubtaskGenerationId(taskToBreakDown.id);
    toast({ title: "AI Breaking Down Task...", description: `Generating sub-tasks for "${taskToBreakDown.title}".` });
    try {
      const input: ExtractTasksFromChatInput = {
        message: `Break down the task: ${taskToBreakDown.title}. Description: ${taskToBreakDown.description || ''}`,
        requestedDetailLevel: 'detailed',
        contextTaskTitle: taskToBreakDown.title,
        contextTaskDescription: taskToBreakDown.description || undefined,
      };
      const result = await extractTasksFromChat(input);
      
      let finalUpdatedTasks = suggestedTasksPanel;

      if (result.tasks && result.tasks.length > 0) {
        const assignUniqueIdsToBranch = (tasks: any[]): ExtractedTaskSchema[] => 
            tasks.map((task) => sanitizeTaskForFirestore({ 
                ...task, 
                id: uuidv4(),
                subtasks: task.subtasks ? assignUniqueIdsToBranch(task.subtasks) : null 
            }));
        const newSubTasks = assignUniqueIdsToBranch(result.tasks);

        const updateTasksRecursively = (
            nodes: ExtractedTaskSchema[],
            targetParentId: string,
            newSubTasksToAdd: ExtractedTaskSchema[]
        ): ExtractedTaskSchema[] => {
            return nodes.map(node => {
                if (node.id === targetParentId) {
                    const existingSubtasks = node.subtasks ? [...node.subtasks] : [];
                    return sanitizeTaskForFirestore({
                        ...node,
                        subtasks: [...existingSubtasks, ...newSubTasksToAdd]
                    });
                }
                if (node.subtasks && node.subtasks.length > 0) {
                    const updatedSubtasks = updateTasksRecursively(node.subtasks, targetParentId, newSubTasksToAdd);
                    return sanitizeTaskForFirestore({ ...node, subtasks: updatedSubtasks });
                }
                return node; 
            });
        };
        
        finalUpdatedTasks = updateTasksRecursively(suggestedTasksPanel, taskToBreakDown.id, newSubTasks);
        toast({ title: "Sub-tasks Added", description: `${newSubTasks.length} sub-tasks added under "${taskToBreakDown.title}".` });
      } else {
        toast({ title: "No Sub-tasks Generated", description: `AI didn't find specific sub-tasks for "${taskToBreakDown.title}".` });
      }
      
      setSuggestedTasksPanel(finalUpdatedTasks);
      updateActiveSessionSuggestions(finalUpdatedTasks);

    } catch (error) {
      console.error("Error breaking down task:", error);
      toast({ title: "AI Error", description: "Could not break down task.", variant: "destructive" });
    } finally {
      setIsProcessingAiAction(false);
      setTaskForSubtaskGenerationId(null);
    }
  };


  const handleSimplifyTask = async (taskToSimplify: ExtractedTaskSchema) => {
    setIsProcessingAiAction(true);
    setTaskForSubtaskGenerationId(taskToSimplify.id);
    toast({ title: "AI Simplifying Task...", description: `Processing "${taskToSimplify.title}".` });

    const mapToAISchema = (displayTask: ExtractedTaskSchema): any => ({
      title: displayTask.title || "Untitled",
      description: displayTask.description || undefined,
      priority: displayTask.priority || 'medium',
      dueAt: displayTask.dueAt || undefined,
      subtasks: displayTask.subtasks?.map(mapToAISchema) || undefined
    });

    try {
        const input: SimplifyTaskBranchInput = {
            taskToSimplify: mapToAISchema(taskToSimplify),
            requestedComplexity: 'low', 
        };
        const result = await simplifyTaskBranch(input);
        
        let finalUpdatedTasks = suggestedTasksPanel;

        if (result.simplifiedTask) {
            const assignUniqueIdsToSimplifiedBranch = (aiTask: any): ExtractedTaskSchema => 
                sanitizeTaskForFirestore({
                    ...aiTask,
                    id: uuidv4(),
                    subtasks: aiTask.subtasks?.map(assignUniqueIdsToSimplifiedBranch) || null
                });
            
            const newSimplifiedBranchRoot = assignUniqueIdsToSimplifiedBranch(result.simplifiedTask);

            const replaceTaskInTree = (nodes: ExtractedTaskSchema[], taskToReplaceId: string, replacementNode: ExtractedTaskSchema): ExtractedTaskSchema[] => {
                return nodes.map(node => {
                    if (node.id === taskToReplaceId) {
                        return replacementNode; 
                    }
                    if (node.subtasks) {
                        const updatedSubtasks = replaceTaskInTree(node.subtasks, taskToReplaceId, replacementNode);
                        return { ...node, subtasks: updatedSubtasks };
                    }
                    return node;
                }).filter(node => node !== null) as ExtractedTaskSchema[]; 
            };
            
            finalUpdatedTasks = replaceTaskInTree(suggestedTasksPanel, taskToSimplify.id, newSimplifiedBranchRoot);
            toast({ title: "Task Simplified", description: result.aiSummaryMessage || `"${taskToSimplify.title}" has been simplified.` });
        } else {
            toast({ title: "Simplification Failed", description: "AI did not return a simplified task.", variant: "destructive" });
        }
        
        setSuggestedTasksPanel(finalUpdatedTasks);
        updateActiveSessionSuggestions(finalUpdatedTasks);

    } catch (error) {
      console.error("Error simplifying task:", error);
      toast({ title: "AI Error", description: "Could not simplify task.", variant: "destructive" });
    } finally {
      setIsProcessingAiAction(false);
      setTaskForSubtaskGenerationId(null);
    }
  };

  const handleViewDetails = (task: ExtractedTaskSchema) => {
    setTaskForDetailView(task);
    setIsTaskDetailDialogVisible(true);
    setRadialMenuState({open: false, x: 0, y: 0});
  };
  
  const handleSaveTaskDetails = (updatedTask: ExtractedTaskSchema) => {
    const newPanelSuggestions = suggestedTasksPanel.map(panelTask => {
      const findAndUpdate = (node: ExtractedTaskSchema): ExtractedTaskSchema => {
        if (node.id === updatedTask.id) {
          return { ...node, ...updatedTask };
        }
        if (node.subtasks) {
          return { ...node, subtasks: node.subtasks.map(findAndUpdate) };
        }
        return node;
      };
      return findAndUpdate(panelTask);
    });
  
    setSuggestedTasksPanel(newPanelSuggestions);
    updateActiveSessionSuggestions(newPanelSuggestions);
    setIsTaskDetailDialogVisible(false);
    toast({ title: "Suggestion Updated", description: "Changes saved to the current suggestion."});
  };

  const handleShareTask = (task: ExtractedTaskSchema) => {
    const selectedTask = findTaskById(suggestedTasksPanel, task.id);
    if (!selectedTask) return;
    toast({ title: "Sharing Task", description: `Preparing to share "${selectedTask.title}"...` });
    setRadialMenuState({ open: false, x: 0, y: 0 });
  };
  
  const handleDeleteSelected = () => {
    if (selectedTaskIds.size === 0) return;
    setTaskToDelete('multiple');
    setRadialMenuState({ open: false, x: 0, y: 0 });
  };

  if (isLoadingHistory && !user) {
    return (
      <div className="flex flex-col lg:flex-row h-full gap-6">
        <div className="flex-1 flex flex-col overflow-hidden">
           <div className="p-4 flex flex-row justify-between items-center">
             <Skeleton className="h-6 w-48" />
             <Skeleton className="h-8 w-24" />
           </div>
           <div className="flex-1 p-4 space-y-4">
             <Skeleton className="h-10 w-3/4 self-end rounded-lg" />
             <Skeleton className="h-12 w-2/3 self-start rounded-lg" />
             <Skeleton className="h-10 w-3/4 self-end rounded-lg" />
           </div>
        </div>
        <div className="lg:w-1/3 flex flex-col">
            <div className="p-4"><Skeleton className="h-6 w-32" /></div>
            <div className="flex-1 p-4 space-y-3">
                <Skeleton className="h-16 w-full rounded-lg" />
                <Skeleton className="h-16 w-full rounded-lg" />
            </div>
        </div>
      </div>
    );
  }

  const handleNewChat = async () => {
    await createNewSession();
  };

  const handleEditTitleClick = () => {
    if (activeSessionId) {
      setEditableTitle(getActiveSession()?.title || "New Chat");
      setIsEditingTitle(true);
    }
  };

  const handleSaveSessionTitle = async () => {
    if (!activeSessionId || !editableTitle.trim()) {
      toast({ title: "Invalid Title", variant: "destructive" });
      setEditableTitle(getActiveSession()?.title || "New Chat");
      return;
    }
    if (editableTitle.trim() === getActiveSession()?.title) {
      setIsEditingTitle(false);
      return;
    }
    await updateSessionTitle(activeSessionId, editableTitle.trim());
    toast({ title: "Renamed", description: `Chat renamed to "${editableTitle.trim()}".` });
    setIsEditingTitle(false);
  };
  
  const handleCancelEditTitle = () => {
    setEditableTitle(getActiveSession()?.title || "New Chat");
    setIsEditingTitle(false);
  };
  
  const handleMoveToFolder = (folderId: string | null) => {
    if (!activeSessionId) return;
    updateSession(activeSessionId, { folderId });
    toast({ title: 'Chat Moved', description: `Chat has been moved successfully.` });
  };
  
  const handleSavePastedContent = () => {
    setPastedContent(editedPastedContent);
    setIsFullTextViewerOpen(false);
    toast({ title: "Content Updated", description: "The attached content has been saved."});
  };

  const handleOpenEditPastedContent = () => {
    setEditedPastedContent(pastedContent);
    setIsEditingPastedContent(true);
    setIsFullTextViewerOpen(true);
  };

  const handleOpenViewPastedContent = () => {
    setTextForViewer(pastedContent);
    setIsEditingPastedContent(false);
    setIsFullTextViewerOpen(true);
  };

  const handleOpenAssignDialog = () => {
    if (selectedTaskIds.size === 0) {
      toast({ title: "No tasks selected", description: "Please select tasks to assign.", variant: "destructive" });
      return;
    }
    setIsAssignPersonDialogOpen(true);
    setRadialMenuState({ open: false, x: 0, y: 0 });
  };
  
  const handleOpenDueDateDialog = () => {
    if (selectedTaskIds.size === 0) {
      toast({ title: "No tasks selected", description: "Please select tasks to set a due date for.", variant: "destructive" });
      return;
    }
    setIsSetDueDateDialogOpen(true);
    setRadialMenuState({ open: false, x: 0, y: 0 });
  };

  const handleConfirmAssignPerson = async (person: Person) => {
    if (!user) return;
    const assigneeInfo = { uid: person.id, name: person.name, email: person.email, photoURL: person.avatarUrl };

    let tasksMarked = 0;
    const markTasksAsAdded = (nodes: ExtractedTaskSchema[]): ExtractedTaskSchema[] => {
      return nodes.map(node => {
        let newNode = { ...node };
        if (selectedTaskIds.has(node.id)) {
          newNode.assignee = assigneeInfo;
          tasksMarked++;
        }
        if (node.subtasks) {
          newNode.subtasks = markTasksAsAdded(node.subtasks);
        }
        return newNode;
      });
    };
    
    const newExtractedTasks = markTasksAsAdded(suggestedTasksPanel);

    setSuggestedTasksPanel(newExtractedTasks);
    if (activeSessionId) {
      updateActiveSessionSuggestions(newExtractedTasks);
    }
    
    toast({ title: "Tasks Assigned", description: `${tasksMarked} tasks assigned to ${person.name}.` });
    setIsAssignPersonDialogOpen(false);
  };

  const handleCreatePerson = async (name: string): Promise<string | undefined> => {
    if (!user) return;
    try {
      const newPersonId = await addPerson(user.uid, { name }, activeSessionId || 'chat-manual-add');
      toast({ title: "Person Added", description: `${name} has been added to your people directory.` });
      return newPersonId;
    } catch (e) {
      toast({ title: "Error", description: "Could not create new person.", variant: "destructive" });
    }
    return undefined;
  };

  const handleConfirmSetDueDate = (date: Date | undefined) => {
    const newDueDateISO = date ? date.toISOString() : null;

    const updateDueDatesRecursively = (nodes: ExtractedTaskSchema[]): ExtractedTaskSchema[] => {
      return nodes.map(node => {
        let updatedNode = { ...node };
        if (selectedTaskIds.has(node.id)) {
            updatedNode.dueAt = newDueDateISO;
        }
        if (node.subtasks) {
          updatedNode.subtasks = updateDueDatesRecursively(node.subtasks);
        }
        return updatedNode;
      });
    };
    
    const newExtractedTasks = updateDueDatesRecursively(suggestedTasksPanel);

    setSuggestedTasksPanel(newExtractedTasks);
    if (activeSessionId) {
        updateActiveSessionSuggestions(newExtractedTasks);
    }
    toast({ title: "Due Dates Updated", description: `Due dates set for ${selectedTaskIds.size} task(s).`});
    setIsSetDueDateDialogOpen(false);
    setRadialMenuState({ open: false, x: 0, y: 0 });
  };
  
  const handleOpenProjectDialog = () => {
    const selected = getSelectedTasks();
    if (selected.length === 0) {
      toast({ title: "No tasks selected", description: "Please select tasks to add to a project.", variant: "destructive" });
      return;
    }
    setTasksForProject(selected);
    setIsProjectDialogVisible(true);
  };
  
  const handleConfirmProjectSelection = async (project: Project) => {
    if (!user) return;
    // This function will need to be re-implemented or adapted if Task board is re-introduced
    console.log("Adding tasks to project is currently disabled.", project.id, tasksForProject);
    toast({ title: "Feature Disabled", description: "Adding tasks to projects is temporarily disabled."});

    setIsProjectDialogVisible(false);
    setTasksForProject([]);
  };

  const handleCreateNewProject = async (name: string): Promise<Project | undefined> => {
    if (!user) return;
    try {
        const newProjectId = await addProject(name);
        if (newProjectId) {
            return { id: newProjectId, name: name, userId: user.uid, createdAt: new Date() };
        }
    } catch (e) {
        console.error(e);
    }
    return undefined;
  };


  const renderFolderMenuItems = (
      folderList: (Folder & { children: Folder[] })[],
      currentLevel = 0,
      maxDepth = 2
    ) => {
      return folderList.map(folder => (
          <DropdownMenuSub key={folder.id}>
              <DropdownMenuSubTrigger disabled={currentLevel >= maxDepth}>
                  <FolderIcon className="mr-2 h-4 w-4" /><span>{folder.name}</span>
              </DropdownMenuSubTrigger>
              <DropdownMenuPortal>
                  <DropdownMenuSubContent>
                      <DropdownMenuItem onClick={() => handleMoveToFolder(folder.id)}>
                          <FolderIcon className="mr-2 h-4 w-4" /><span>Move to "{folder.name}"</span>
                      </DropdownMenuItem>
                      <DropdownMenuSeparator />
                      {folder.children && folder.children.length > 0 && renderFolderMenuItems(folder.children, currentLevel + 1, maxDepth)}
                      {folder.children.length === 0 && <DropdownMenuItem disabled>No subfolders</DropdownMenuItem>}
                  </DropdownMenuSubContent>
              </DropdownMenuPortal>
          </DropdownMenuSub>
      ));
  };
  
  const folderStructure = useMemo(() => {
    const folderMap: Map<string, Folder & { children: Folder[] }> = new Map(
      folders.map(f => [f.id, { ...f, children: [] }])
    );
    const rootFolders: (Folder & { children: Folder[] })[] = [];

    folders.forEach(f => {
        const folderWithChildren = folderMap.get(f.id)!;
        if (f.parentId && folderMap.has(f.parentId)) {
            folderMap.get(f.parentId)!.children.push(folderWithChildren);
        } else {
            rootFolders.push(folderWithChildren);
        }
    });
    return rootFolders;
  }, [folders]);


  const currentSessionTitle = getActiveSession()?.title || "New Chat";
  const currentFolderId = getActiveSession()?.folderId;
  const currentSessionPeople = getActiveSession()?.people || [];
  
  const filteredSuggestions = useMemo(() => {
    if (suggestionFilter === 'all') {
      return suggestedTasksPanel;
    }
    if (suggestionFilter === 'people') {
      return suggestedTasksPanel.filter(task => task.title !== 'General Tasks');
    }
    if (suggestionFilter === 'general') {
      return suggestedTasksPanel.filter(task => task.title === 'General Tasks');
    }
    return [];
  }, [suggestionFilter, suggestedTasksPanel]);

  const handleFilterChange = (filter: SuggestionFilter) => {
      setSuggestionFilter(filter);
  };
  
  const DetailLevelButton = ({ level, label }: {level: 'light' | 'medium' | 'detailed', label: string}) => (
    <TooltipProvider>
      <Tooltip>
        <TooltipTrigger asChild>
          <Button
            variant={"ghost"}
            size="xs"
            onClick={() => handleRegenerateSuggestions(level)}
            disabled={isSendingMessage || !lastMessageForTaskGeneration || isProcessingAiAction}
            className="text-xs h-7 px-2 py-1"
          >
            <RefreshCw size={12} className="mr-1"/> {label}
          </Button>
        </TooltipTrigger>
        <TooltipContent>
          <p>Regenerate with {level} detail</p>
        </TooltipContent>
      </Tooltip>
    </TooltipProvider>
  );

  const Icon = ListChecks;

  const headerTitle = (
      <div className="flex items-center gap-2 flex-grow min-w-0">
          <div className="flex items-center gap-2 min-w-0">
              {isEditingTitle && activeSessionId ? (
                  <Input
                      type="text"
                      value={editableTitle}
                      onChange={(e) => setEditableTitle(e.target.value)}
                      onBlur={handleSaveSessionTitle}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') { e.preventDefault(); handleSaveSessionTitle(); }
                        if (e.key === 'Escape') handleCancelEditTitle();
                      }}
                      className="text-xl font-semibold font-headline h-9 flex-grow"
                      autoFocus
                  />
              ) : (
                  <h2
                      className="text-xl font-semibold font-headline truncate cursor-pointer hover:text-primary/80 flex-grow"
                      onClick={activeSessionId ? handleEditTitleClick : undefined}
                      title={currentSessionTitle}
                  >
                      {truncateTitle(currentSessionTitle)}
                  </h2>
              )}
              {!isEditingTitle && activeSessionId && (
                  <DropdownMenu>
                    <DropdownMenuTrigger asChild>
                        <Button variant="ghost" size="icon" className="h-8 w-8 flex-shrink-0">
                          <MoreVertical size={16} />
                        </Button>
                    </DropdownMenuTrigger>
                    <DropdownMenuContent>
                      <DropdownMenuItem onSelect={handleEditTitleClick}>
                          <Edit3 size={14} className="mr-2"/> Rename
                      </DropdownMenuItem>
                      <DropdownMenuSub>
                          <DropdownMenuSubTrigger>
                              <FolderIcon size={14} className="mr-2"/> Move to...
                          </DropdownMenuSubTrigger>
                          <DropdownMenuPortal>
                              <DropdownMenuSubContent>
                                  {renderFolderMenuItems(folderStructure)}
                                  {folders.length > 0 && <DropdownMenuSeparator />}
                                  <DropdownMenuItem onClick={() => handleMoveToFolder(null)} disabled={!currentFolderId}>
                                      <FolderOpen className="mr-2 h-4 w-4" /> Move to Root
                                  </DropdownMenuItem>
                              </DropdownMenuSubContent>
                          </DropdownMenuPortal>
                      </DropdownMenuSub>
                    </DropdownMenuContent>
                  </DropdownMenu>
              )}
          </div>
      </div>
  );

  const suggestionsPanelContent = (
    <div className="flex flex-col h-full bg-card/80 backdrop-blur-sm border-l border-border relative">
        <div className="p-4 border-b flex-wrap flex sm:flex-nowrap items-center justify-between gap-2 sticky top-0 bg-background/80 z-10">
             <div className="flex items-center gap-2">
                 <DropdownMenu>
                    <DropdownMenuTrigger asChild>
                        <Button variant="outline" size="sm" className="h-8">
                            <ListFilter className="mr-2 h-4 w-4"/>
                            {suggestionFilters.find(f => f.key === suggestionFilter)?.label}
                        </Button>
                    </DropdownMenuTrigger>
                    <DropdownMenuContent>
                        <DropdownMenuRadioGroup value={suggestionFilter} onValueChange={(v) => handleFilterChange(v as SuggestionFilter)}>
                            {suggestionFilters.map(f => (
                                <DropdownMenuRadioItem key={f.key} value={f.key}>{f.label}</DropdownMenuRadioItem>
                            ))}
                        </DropdownMenuRadioGroup>
                    </DropdownMenuContent>
                </DropdownMenu>
                {currentSessionPeople.length > 0 && (
                    <Button onClick={() => setIsDiscoveryDialogOpen(true)} variant="outline" size="sm" className="h-8 relative">
                       <Users className="mr-2 h-4 w-4"/> People
                       <span className="absolute -top-1 -right-1 flex h-3 w-3 items-center justify-center rounded-full bg-primary text-primary-foreground text-[8px] font-bold">
                          {currentSessionPeople.length}
                       </span>
                    </Button>
                )}
             </div>
            <div className="flex items-center gap-1">
                <DetailLevelButton level="light" label="Light" />
                <DetailLevelButton level="medium" label="Medium" />
                <DetailLevelButton level="detailed" label="Detailed" />
            </div>
        </div>
        
        <div className="flex-1 flex min-h-0">
          <DragSelectSlider
            onSelectionChange={setSelectedTaskIds}
            onDragStart={() => setIsSelectionDragging(true)}
            onDragEnd={(e) => {
              setIsSelectionDragging(false);
              if (selectedTaskIds.size > 0 && !isTabletOrMobile) {
                const clientX = (e as MouseEvent).clientX ?? (e as TouchEvent).touches[0]?.clientX;
                const clientY = (e as MouseEvent).clientY ?? (e as TouchEvent).touches[0]?.clientY;
                setRadialMenuState({ open: true, x: clientX, y: clientY });
              }
            }}
          />
          <ScrollArea className="flex-1" id="suggestion-scroll-area">
             <div className={cn("p-2 space-y-1 rounded-lg", isSelectionDragging && 'select-none')}>
              {filteredSuggestions.length > 0 ? (
                  filteredSuggestions.map(task => (
                    <TaskDisplayItem
                        key={task.id}
                        task={task}
                        onDismissSuggestion={dismissSuggestion}
                        onBreakDown={handleBreakDownTask}
                        onSimplify={handleSimplifyTask}
                        onViewDetails={handleViewDetails}
                        onAssignPerson={handleOpenAssignDialog}
                        isProcessing={isProcessingAiAction}
                        taskBeingProcessedId={taskForSubtaskGenerationId}
                        level={0}
                        isSelected={selectedTaskIds.has(task.id)}
                        isIndeterminate={getCheckboxState(task) === 'indeterminate'}
                        onToggleSelection={handleToggleSelection}
                        getCheckboxState={getCheckboxState}
                        currentSelectedIds={selectedTaskIds}
                    />
                  ))
              ) : (
              <div className="flex flex-col items-center justify-center h-full text-center text-muted-foreground">
                  <Network size={40} className="mb-3 opacity-50" /><p className="text-sm">No active AI suggestions.</p><p className="text-xs">Tasks suggested by AI will appear here.</p>
              </div>
              )}
            </div>
          </ScrollArea>
        </div>
        {selectedTaskIds.size > 0 && !isSelectionDragging && (
          <div className="p-2 border-t bg-background/90 backdrop-blur-sm z-10">
             {isTabletOrMobile ? (
                <div className="fixed bottom-0 left-0 right-0 p-4 bg-background border-t z-50 shadow-[0_-4px_12px_rgba(0,0,0,0.1)] rounded-t-2xl">
                    <div className="flex flex-col gap-3">
                        <Button onClick={handleOpenAssignDialog} className="w-full justify-start h-14 text-base bg-blue-600 hover:bg-blue-500 shadow-lg gem-button"><UserPlus size={20} className="mr-4"/> Assign to Person</Button>
                        <Button onClick={handleOpenDueDateDialog} className="w-full justify-start h-14 text-base bg-purple-600 hover:bg-purple-500 shadow-lg gem-button"><CalendarDays size={20} className="mr-4"/> Set Due Date</Button>
                        <Button onClick={handleOpenProjectDialog} className="w-full justify-start h-14 text-base bg-green-600 hover:bg-green-500 shadow-lg gem-button"><Briefcase size={20} className="mr-4"/> Add to Project</Button>
                        <div className="grid grid-cols-2 gap-3 mt-1">
                            <Button onClick={handleCopySelected} variant="outline" className="w-full justify-center h-12 text-base"><Copy size={18} className="mr-2"/> Copy Text</Button>
                            <Button onClick={handleShareSelected} variant="outline" className="w-full justify-center h-12 text-base"><Share2 size={18} className="mr-2"/> Share via...</Button>
                        </div>
                    </div>
                </div>
             ) : (
                <div className="flex items-center justify-between gap-2">
                  <p className="text-sm font-medium text-muted-foreground">{selectedTaskIds.size} task{selectedTaskIds.size > 1 && 's'} selected</p>
                  <div className="flex items-center gap-1">
                    <Button variant="ghost" size="xs" onClick={handleOpenProjectDialog}>
                      <Briefcase size={14} className="mr-1.5" /> Add to Project
                    </Button>
                    <Button variant="ghost" size="xs" onClick={handleOpenAssignDialog}>
                      <UserPlus size={14} className="mr-1.5" /> Assign
                    </Button>
                    <Button variant="ghost" size="xs" onClick={handleOpenDueDateDialog}>
                      <CalendarDays size={14} className="mr-1.5" /> Due Date
                    </Button>
                    <Button variant="ghost" size="xs" onClick={handleShareSelected}>
                      <Share2 size={14} className="mr-1.5" /> Share
                    </Button>
                    <Button variant="ghost" size="icon" className="h-7 w-7" onClick={() => setSelectedTaskIds(new Set())}>
                      <X size={14} />
                    </Button>
                  </div>
                </div>
             )}
          </div>
        )}
    </div>
  );

  return (
    <>
      <div className="flex flex-col h-full bg-transparent">
         <motion.div
            className="flex flex-col h-full bg-transparent overflow-hidden"
            onPanEnd={(event, info) => {
              if (info.offset.x < -100 && Math.abs(info.offset.y) < 50) { // Swipe Left
                if (suggestedTasksPanel.length > 0) setIsSuggestionsPanelOpen(true);
              }
            }}
        >
          <DashboardHeader pageIcon={Icon} pageTitle={headerTitle}>
              <div className="flex items-center gap-2">
                <Button onClick={handleNewChat} variant="outline" size="sm" disabled={isSendingMessage || isProcessingAiAction} className="gem-button bg-background h-9 px-3">
                    <PlusCircle className="mr-2 h-4 w-4"/> New Chat
                </Button>
                {suggestedTasksPanel.length > 0 && (
                    <Button onClick={() => setIsSuggestionsPanelOpen(prev => !prev)} variant="outline" size="sm" className="gem-button bg-background h-9 px-3 relative">
                      <ListChecks className="mr-2 h-4 w-4"/>
                       Tasks
                       <span className="absolute -top-1 -right-1 flex h-4 w-4 items-center justify-center rounded-full bg-primary text-primary-foreground text-xs font-bold">
                          {unaddedTasksInPanel}
                       </span>
                    </Button>
                )}
              </div>
          </DashboardHeader>

          <div className="flex-1 flex min-h-0">
            <div className="flex-1 flex flex-col bg-transparent">
              <ScrollArea className="flex-1" ref={scrollAreaRef}>
                  <div className="p-4 space-y-6">
                    {currentMessages.length === 0 && (
                      <Alert className="max-w-2xl mx-auto my-10 border-dashed">
                        <Info className="h-4 w-4" />
                        <AlertTitle>What's on your mind?</AlertTitle>
                        <AlertDescription>
                          Describe your project, paste meeting notes, or just say hello!
                          <br />
                          <strong className="text-primary">Pro Tip:</strong> You can paste content from anywhere in the app using <kbd className="px-1.5 py-0.5 border rounded bg-muted font-mono text-xs">Ctrl+V</kbd> to get started.
                        </AlertDescription>
                      </Alert>
                    )}
                    {currentMessages.map((msg) => (
                      <div key={msg.id} className="flex flex-col gap-2">
                          <div className={`flex items-start gap-3 ${msg.sender === 'user' ? 'justify-end' : 'justify-start'}`}>
                              {msg.sender === 'ai' && (
                                  <div className="h-9 w-9 border rounded-full flex items-center justify-center bg-background shrink-0">
                                      <Logo size="sm" isIconOnly={true} />
                                  </div>
                              )}
                              <MessageDisplay
                                message={msg}
                                onShowFullText={handleShowFullText}
                                onAnimationComplete={handleAnimationComplete}
                                hasAnimated={animatedMessages.has(msg.id)}
                              />
                              {msg.sender === 'user' && (
                                  <Avatar className="h-9 w-9 border shrink-0">
                                      <AvatarImage src={msg.avatar} alt={msg.name || 'User'} data-ai-hint="profile user"/>
                                      <AvatarFallback>{getInitials(msg.name)}</AvatarFallback>
                                  </Avatar>
                              )}
                          </div>
                          <span className={`text-xs text-muted-foreground ${msg.sender === 'user' ? 'text-right' : 'ml-12'}`}>{msg.name}, {new Date(msg.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</span>
                      </div>
                    ))}
                  </div>
              </ScrollArea>
              <div className="p-4 bg-transparent border-t space-y-2">
                  {pastedContent && (
                      <div className="relative rounded-md border bg-muted/50 p-3">
                        <div className="flex items-center justify-between">
                            <div className="flex items-center gap-2">
                                <ClipboardPaste className="h-5 w-5 text-muted-foreground" />
                                <div className="font-semibold">Pasted Content</div>
                                <Badge variant="secondary">{pastedContent.length.toLocaleString()} chars</Badge>
                            </div>
                            <div className="flex items-center gap-1">
                                <Button size="xs" variant="ghost" className="h-7" onClick={handleOpenEditPastedContent}>Edit</Button>
                                <Button size="xs" variant="ghost" className="h-7" onClick={handleOpenViewPastedContent}>View</Button>
                                <Button size="xs" variant="ghost" className="h-7 text-destructive hover:text-destructive" onClick={() => setPastedContent('')}>
                                    <ClearIcon className="mr-1.5 h-3 w-3" />
                                    Clear
                                </Button>
                            </div>
                        </div>
                      </div>
                    )}
                  <div className="flex w-full items-center gap-2">
                      <Popover>
                          <PopoverTrigger asChild>
                            <Button variant="ghost" size="icon" className="group text-muted-foreground hover:text-primary flex-shrink-0 w-10 h-10">
                                  <CurrentStyleIcon className="h-5 w-5 transition-transform group-hover:scale-110" />
                              </Button>
                          </PopoverTrigger>
                          <PopoverContent className="w-auto p-1 bg-background/80 backdrop-blur-sm" align="start">
                            <div className="grid grid-cols-2 gap-1">
                              {styleOptions.map(opt => (
                                  <Button
                                      key={opt.id}
                                      variant={generationStyle === opt.id ? "secondary" : "ghost"}
                                      size="sm"
                                      onClick={() => setGenerationStyle(opt.id)}
                                      className="justify-start px-3 py-2 h-auto"
                                  >
                                      <opt.icon className="mr-2 h-4 w-4"/>
                                      {opt.label}
                                  </Button>
                              ))}
                            </div>
                          </PopoverContent>
                      </Popover>
                      <div className="animated-gradient-border-wrapper flex-1">
                          <Input
                              type="text"
                              placeholder="Type your message or task..."
                              value={inputValue}
                              onChange={(e) => setInputValue(e.target.value)}
                              onKeyPress={(e) => e.key === 'Enter' && !isSendingMessage && handleSendMessage()}
                              onPaste={(e) => {
                                const paste = e.clipboardData.getData('text');
                                if (paste.length > 200) { // Heuristic for large content
                                  setPastedContent(prev => prev ? `${prev}\n\n${paste}` : paste);
                                  toast({ title: "Content Attached", description: "Large text has been attached. You can add instructions below."});
                                  e.preventDefault();
                                }
                              }}
                              className="w-full"
                              disabled={isSendingMessage || (!activeSessionId && !inputValue && !pastedContent) || isProcessingAiAction}
                          />
                      </div>
                      <Button onClick={handleSendMessage} disabled={isSendingMessage || (!inputValue.trim() && !pastedContent.trim()) || isProcessingAiAction} className="bg-primary text-primary-foreground hover:bg-primary/90"><Send className="h-5 w-5 mr-0 sm:mr-2" /><span className="hidden sm:inline">Send</span></Button>
                  </div>
              </div>
            </div>
            
            {isTabletOrMobile ? (
                <Sheet open={isSuggestionsPanelOpen} onOpenChange={setIsSuggestionsPanelOpen}>
                    <SheetContent side="right" className="w-[88vw] max-w-md p-0">
                        <SheetHeader className="sr-only">
                          <SheetTitle>Tasks</SheetTitle>
                          <SheetDescription>A list of tasks and items suggested by the AI based on the conversation.</SheetDescription>
                        </SheetHeader>
                        {suggestionsPanelContent}
                    </SheetContent>
                </Sheet>
            ) : (
                isSuggestionsPanelOpen && (
                    <aside className="w-full max-w-sm md:max-w-md lg:max-w-lg">
                        {suggestionsPanelContent}
                    </aside>
                )
            )}
          </div>
        </motion.div>
      </div>

      <TaskDetailDialog
        isOpen={isTaskDetailDialogVisible}
        onClose={() => setIsTaskDetailDialogVisible(false)}
        task={taskForDetailView}
        onSave={handleSaveTaskDetails}
      />
      <Dialog open={isFullTextViewerOpen} onOpenChange={setIsFullTextViewerOpen}>
        <DialogContent className="max-w-3xl">
          <DialogHeader>
            <DialogTitle>{isEditingPastedContent ? "Edit" : "View"} Attached Content</DialogTitle>
          </DialogHeader>
          <div className="py-4">
            <Textarea
              value={isEditingPastedContent ? editedPastedContent : textForViewer}
              onChange={(e) => isEditingPastedContent && setEditedPastedContent(e.target.value)}
              readOnly={!isEditingPastedContent}
              className="h-[60vh] max-h-[70vh] min-h-[300px]"
            />
          </div>
          {isEditingPastedContent && (
            <DialogFooter>
                <Button variant="outline" onClick={() => setIsFullTextViewerOpen(false)}>Cancel</Button>
                <Button onClick={handleSavePastedContent}>Save Content</Button>
            </DialogFooter>
          )}
        </DialogContent>
      </Dialog>
      <AssignPersonDialog
        isOpen={isAssignPersonDialogOpen}
        onClose={() => setIsAssignPersonDialogOpen(false)}
        people={people}
        isLoadingPeople={isLoadingPeople}
        onAssign={handleConfirmAssignPerson}
        onCreatePerson={handleCreatePerson}
        task={null}
        selectedTaskIds={selectedTaskIds}
      />
       <PeopleDiscoveryDialog
        isOpen={isDiscoveryDialogOpen}
        onClose={handleDiscoveryDialogClose}
        discoveredPeople={currentSessionPeople}
        existingPeople={people}
      />
      <SetDueDateDialog
        isOpen={isSetDueDateDialogOpen}
        onClose={() => setIsSetDueDateDialogOpen(false)}
        onConfirm={handleConfirmSetDueDate}
      />
      <RadialMenu
          state={radialMenuState}
          onClose={() => setRadialMenuState({ ...radialMenuState, open: false })}
          onAssign={handleOpenAssignDialog}
          onSetDueDate={handleOpenDueDateDialog}
          onDelete={handleDeleteSelected}
          onShare={handleShareSelected}
          onBreakDown={() => {
            const tasksToProcess = Array.from(selectedTaskIds).map(id => findTaskById(suggestedTasksPanel, id)).filter(Boolean) as ExtractedTaskSchema[];
            tasksToProcess.forEach(handleBreakDownTask);
            setRadialMenuState({ open: false, x: 0, y: 0 });
          }}
          onSimplify={() => {
            const tasksToProcess = Array.from(selectedTaskIds).map(id => findTaskById(suggestedTasksPanel, id)).filter(Boolean) as ExtractedTaskSchema[];
            tasksToProcess.forEach(handleSimplifyTask);
            setRadialMenuState({ open: false, x: 0, y: 0 });
          }}
      />
      <AlertDialog open={!!taskToDelete} onOpenChange={(open) => !open && setTaskToDelete(null)}>
          <AlertDialogContent>
              <AlertDialogHeader>
                  <AlertDialogTitle>Are you absolutely sure?</AlertDialogTitle>
                  <AlertDialogDescription>
                      This action will permanently delete {selectedTaskIds.size} tasks and all of their subtasks. This cannot be undone.
                  </AlertDialogDescription>
              </AlertDialogHeader>
              <AlertDialogFooter>
                  <AlertDialogCancel>Cancel</AlertDialogCancel>
                  <AlertDialogAction
                      className="bg-destructive hover:bg-destructive/90 text-destructive-foreground"
                      onClick={() => {
                          const ids = Array.from(selectedTaskIds);
                          ids.forEach(dismissSuggestion);
                          setTaskToDelete(null);
                          toast({ title: "Tasks Deleted", description: `${ids.length} tasks have been removed.` });
                      }}
                  >
                      Delete
                  </AlertDialogAction>
              </AlertDialogFooter>
          </AlertDialogContent>
      </AlertDialog>
      <ProjectSelectionDialog
          isOpen={isProjectDialogVisible}
          onClose={() => setIsProjectDialogVisible(false)}
          onSelectProject={handleConfirmProjectSelection}
          projects={projects}
          task={tasksForProject.length > 0 ? tasksForProject : null}
          onProjectCreated={handleCreateNewProject}
          selectedTaskIds={selectedTaskIds}
          isLoadingProjects={isLoadingProjects}
        />
    </>
  );
}
