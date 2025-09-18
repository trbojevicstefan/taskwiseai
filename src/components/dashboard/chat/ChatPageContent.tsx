// src/components/dashboard/chat/ChatPageContent.tsx
"use client";

import React, { useState, useRef, useEffect, useCallback, useMemo } from 'react';
import { v4 as uuidv4 } from 'uuid';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { Paperclip, Send, Bot, User, Loader2, Sparkles, MessageSquare as MessageSquareIcon, PlusCircle, ChevronDown, ChevronRight, CheckSquare as CheckSquareIconLucide, CheckCircle2, RefreshCw, XCircle, MoreVertical, Brain, Zap as SimplifyIcon, Edit3, Share2, Copy, X, Info, Folder as FolderIcon, FolderOpen, Eye, ClipboardPaste, Trash2 as ClearIcon, FileDown, User as UserIcon, Briefcase, Code, Users, UserPlus } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { useAuth } from '@/contexts/AuthContext';
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { extractTasksFromChat, type ExtractTasksFromChatInput, type ExtractTasksFromChatOutput } from '@/ai/flows/extract-tasks';
import { simplifyTaskBranch, type SimplifyTaskBranchInput, type SimplifyTaskBranchOutput } from '@/ai/flows/simplify-task-branch-flow';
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
import { Checkbox } from '@/components/ui/checkbox';
import { Label } from '@/components/ui/label';
import TaskDetailDialog from '@/components/dashboard/planning/TaskDetailDialog';
import ShareWizard from '@/components/dashboard/chat/ShareWizard';
import PeopleDiscoveryDialog from '@/components/dashboard/people/PeopleDiscoveryDialog';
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
  ResizablePanelGroup,
  ResizablePanel,
  ResizableHandle,
} from "@/components/ui/resizable";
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
} from "@/components/ui/dropdown-menu";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import { Logo } from '@/components/ui/logo';
import { sanitizeTaskForFirestore, addPerson, onPeopleSnapshot, type Person } from '@/lib/firebase/firestore';
import { exportTasksToCSV, exportTasksToMarkdown, exportTasksToPDF, formatTasksToText } from '@/lib/exportUtils';
import type { StyleOption } from '@/types/paste-options';
import AssignPersonDialog from '../planning/AssignPersonDialog';


let selectedTaskIdsLexical: Set<string> = new Set();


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


const TaskDisplayItem: React.FC<{
  task: ExtractedTaskSchema;
  onDismissSuggestion: (suggestionId: string) => void;
  onBreakDown: (task: ExtractedTaskSchema) => void;
  onSimplify: (task: ExtractedTaskSchema) => void;
  onViewDetails: (task: ExtractedTaskSchema) => void;
  isProcessing: boolean;
  level?: number;
  isSelected: boolean;
  isIndeterminate: boolean;
  onToggleSelection: (taskId: string, isSelected: boolean) => void;
  currentSelectedIds: Set<string>;
  allDisplayTasks: ExtractedTaskSchema[];
}> = ({ task, onDismissSuggestion, onBreakDown, onSimplify, onViewDetails, isProcessing, level = 0, isSelected, isIndeterminate, onToggleSelection, currentSelectedIds, allDisplayTasks }) => {
  const [isExpanded, setIsExpanded] = useState(true);
  const hasSubtasks = task.subtasks && task.subtasks.length > 0;

  const handleCheckboxChange = (checked: boolean | 'indeterminate') => {
     onToggleSelection(task.id, checked as boolean);
  };

  const getLocalTaskCheckboxState = (t: ExtractedTaskSchema): 'checked' | 'unchecked' | 'indeterminate' => {
    if (!t.subtasks || t.subtasks.length === 0) {
        return currentSelectedIds.has(t.id) ? 'checked' : 'unchecked';
    }

    let allChildrenSelected = true;
    let someChildrenSelected = false;

    for (const subtask of t.subtasks) {
        const subtaskState = getTaskCheckboxState(subtask, currentSelectedIds, allDisplayTasks);
        if (subtaskState === 'checked') {
            someChildrenSelected = true;
        } else if (subtaskState === 'indeterminate') {
            someChildrenSelected = true;
            allChildrenSelected = false;
        } else {
            allChildrenSelected = false;
        }
    }

    if (currentSelectedIds.has(t.id)) {
        if (allChildrenSelected) return 'checked';
        return 'indeterminate';
    } else {
        if (someChildrenSelected) return 'indeterminate';
        return 'unchecked';
    }
  };


  return (
    <div className={cn("py-1", level > 0 && "ml-4 pl-3 border-l border-yellow-500/20")}>
      <div className="flex items-center justify-between group p-1 rounded-md hover:bg-yellow-500/10 transition-colors">
        <div className="flex items-center flex-1 min-w-0">
          <Checkbox
            id={`task-select-${task.id}`}
            checked={isIndeterminate ? 'indeterminate' : isSelected}
            onCheckedChange={handleCheckboxChange}
            className={cn("mr-2 shrink-0 border-primary data-[state=checked]:bg-primary data-[state=checked]:text-primary-foreground data-[state=indeterminate]:bg-primary/50 data-[state=indeterminate]:text-primary-foreground",
                         task.addedToProjectId && "opacity-50 cursor-not-allowed")}
            aria-label={`Select task ${task.title}`}
            disabled={!!task.addedToProjectId || isProcessing}
          />
          {hasSubtasks && (
            <Button variant="ghost" size="icon" className="h-6 w-6 mr-1 shrink-0" onClick={() => setIsExpanded(!isExpanded)}>
              {isExpanded ? <ChevronDown size={14} /> : <ChevronRight size={14} />}
            </Button>
          )}
          {!hasSubtasks && <div className="w-7 h-6 mr-1 shrink-0" />} {/* Placeholder for alignment */}
          <span className={cn("text-sm truncate cursor-pointer hover:underline", level === 0 ? "font-semibold text-card-foreground" : "font-normal text-muted-foreground", task.addedToProjectId && "line-through text-muted-foreground/70")} onClick={() => onViewDetails(task)}>{task.title}</span>
        </div>
        <div className="opacity-0 group-hover:opacity-100 transition-opacity flex items-center">
             <DropdownMenu>
                  <DropdownMenuTrigger asChild>
                    <Button variant="ghost" size="icon" className="h-7 w-7 ml-1" disabled={isProcessing}>
                       <MoreVertical size={16} />
                    </Button>
                  </DropdownMenuTrigger>
                  <DropdownMenuContent align="end">
                    <DropdownMenuItem onClick={() => onViewDetails(task)} disabled={isProcessing}>
                      <Edit3 className="mr-2 h-4 w-4" />
                      View/Edit Details
                    </DropdownMenuItem>
                    <DropdownMenuSeparator />
                    <DropdownMenuItem onClick={() => onBreakDown(task)} disabled={isProcessing}>
                      <Brain className="mr-2 h-4 w-4" />
                      Break Down
                    </DropdownMenuItem>
                    <DropdownMenuItem onClick={() => onSimplify(task)} disabled={isProcessing}>
                      <SimplifyIcon className="mr-2 h-4 w-4" />
                      Simplify
                    </DropdownMenuItem>
                     <DropdownMenuSeparator />
                    <DropdownMenuItem onClick={() => onDismissSuggestion(task.id)} disabled={isProcessing} className="text-destructive focus:text-destructive">
                      <XCircle className="mr-2 h-4 w-4" />
                      Dismiss
                    </DropdownMenuItem>
                  </DropdownMenuContent>
                </DropdownMenu>
        </div>
      </div>
      {task.description && <p className={cn("text-xs text-muted-foreground mt-0.5 pl-12 pr-1 cursor-pointer hover:underline", task.addedToProjectId && "line-through text-muted-foreground/70")} onClick={() => onViewDetails(task)}>{task.description}</p>}

      {isExpanded && hasSubtasks && (
        <div className="mt-1">
          {task.subtasks.map(subtask => (
            <TaskDisplayItem
              key={subtask.id}
              task={subtask}
              onDismissSuggestion={onDismissSuggestion}
              onBreakDown={onBreakDown}
              onSimplify={onSimplify}
              onViewDetails={onViewDetails}
              isProcessing={isProcessingAiAction}
              level={level + 1}
              isSelected={currentSelectedIds.has(subtask.id)}
              isIndeterminate={getLocalTaskCheckboxState(subtask) === 'indeterminate'}
              onToggleSelection={onToggleSelection}
              currentSelectedIds={currentSelectedIds}
              allDisplayTasks={allDisplayTasks}
            />
          ))}
        </div>
      )}
    </div>
  );
};

const getTaskCheckboxState = (task: ExtractedTaskSchema, currentSelectedIds: Set<string>, allTasks: ExtractedTaskSchema[]): 'checked' | 'unchecked' | 'indeterminate' => {
  if (task.addedToProjectId) return 'checked';

  if (!task.subtasks || task.subtasks.length === 0) {
    return currentSelectedIds.has(task.id) ? 'checked' : 'unchecked';
  }
  let allChildrenSelected = true;
  let someChildrenSelected = false;
  for (const subtask of task.subtasks) {
    const subtaskState = getTaskCheckboxState(subtask, currentSelectedIds, allTasks);
    if (subtaskState === 'checked') {
      someChildrenSelected = true;
    } else if (subtaskState === 'indeterminate') {
      someChildrenSelected = true;
      allChildrenSelected = false;
    } else {
      allChildrenSelected = false;
    }
  }
  if (currentSelectedIds.has(task.id)) {
    if (allChildrenSelected && task.subtasks.every(st => currentSelectedIds.has(st.id) || st.addedToProjectId)) return 'checked';
    return 'indeterminate';
  } else {
    if (someChildrenSelected) return 'indeterminate';
    return 'unchecked';
  }
};


const truncateTitle = (title: string | undefined, maxLength: number = 40): string => {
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
          <p className="text-sm font-body whitespace-pre-wrap">
            {displayedText}
          </p>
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
  const { projects, addProject, addHierarchicalTasksToBoard } = useTasks();

  const [inputValue, setInputValue] = useState('');
  const [pastedContent, setPastedContent] = useState('');
  const [isSendingMessage, setIsSendingMessage] = useState(false);
  const [_suggestedTasksPanel, _setSuggestedTasksPanel] = useState<ExtractedTaskSchema[]>([]);
  const [_selectedTaskIds, _setSelectedTaskIds] = useState<Set<string>>(new Set());
  const [lastMessageForTaskGeneration, setLastMessageForTaskGeneration] = useState<string | null>(null);

  const [isProcessingAiAction, setIsProcessingAiAction] = useState(false);
  
  const [isEditingTitle, setIsEditingTitle] = useState(false);
  const [editableTitle, setEditableTitle] = useState("");
  
  const [isTaskDetailDialogVisible, setIsTaskDetailDialogVisible] = useState(false);
  const [taskForDetailView, setTaskForDetailView] = useState<ExtractedTaskSchema | null>(null);

  const [isFullTextViewerOpen, setIsFullTextViewerOpen] = useState(false);
  const [editedPastedContent, setEditedPastedContent] = useState("");
  const [isEditingPastedContent, setIsEditingPastedContent] = useState(false);
  const [textForViewer, setTextForViewer] = useState("");
  
  const [animatedMessages, setAnimatedMessages] = useState<Set<string>>(new Set());

  const [isShareWizardOpen, setIsShareWizardOpen] = useState(false);
  const [taskToShare, setTaskToShare] = useState<ExtractedTaskSchema | null>(null);

  const [isAssignPersonDialogOpen, setIsAssignPersonDialogOpen] = useState(false);
  const [people, setPeople] = useState<Person[]>([]);
  const [isLoadingPeople, setIsLoadingPeople] = useState(true);

  const [isDiscoveryDialogOpen, setIsDiscoveryDialogOpen] = useState(false);
  const [discoveredPeople, setDiscoveredPeople] = useState<any[]>([]);

  const scrollAreaRef = useRef<HTMLDivElement>(null);
  const currentMessages = getActiveSession()?.messages || [];
  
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
    setAnimatedMessages(prev => new Set(prev).add(messageId));
  }, []);

  useEffect(() => {
    const activeSession = getActiveSession();
    if(activeSession) {
      const allMessageIds = activeSession.messages.map(m => m.id);
      setAnimatedMessages(new Set(allMessageIds));
    } else {
      setAnimatedMessages(new Set());
    }
  }, [activeSessionId, getActiveSession]);


  const getInitials = (name: string | null | undefined) => (name ? name.split(' ').map(n => n[0]).join('').toUpperCase().substring(0, 2) : 'U');
  const userAvatar = user?.photoURL || `https://placehold.co/40x40.png?text=${getInitials(user?.displayName)}`;
  const userName = user?.displayName || 'User';
  const aiName = "TaskWise AI";

  useEffect(() => {
    selectedTaskIdsLexical = _selectedTaskIds;
  }, [_selectedTaskIds]);

  useEffect(() => {
    const currentActiveSession = getActiveSession();
    if (currentActiveSession) {
      _setSuggestedTasksPanel(currentActiveSession.suggestedTasks || []);
       setEditableTitle(currentActiveSession.title);
      if (!lastMessageForTaskGeneration && currentActiveSession.messages.length > 0) {
         const lastUserMsg = [...currentActiveSession.messages].reverse().find(m => m.sender === 'user');
         setLastMessageForTaskGeneration(lastUserMsg?.text || null);
      } else if (currentActiveSession.messages.length === 0) {
         setLastMessageForTaskGeneration(null);
      }
    } else {
      _setSuggestedTasksPanel([]);
      setLastMessageForTaskGeneration(null);
      setEditableTitle("New Chat");
    }
    _setSelectedTaskIds(new Set());
    setIsEditingTitle(false);
    setPastedContent('');
  }, [activeSessionId, getActiveSession]);


  useEffect(() => {
    if (_selectedTaskIds.size > 0) {
      setShowCopyHint(true);
      const timer = setTimeout(() => setShowCopyHint(false), 4000);
      return () => clearTimeout(timer);
    } else {
      setShowCopyHint(false);
    }
  }, [_selectedTaskIds, setShowCopyHint]);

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

  const handleToggleSelection = useCallback((taskId: string, isSelectedNow: boolean) => {
    _setSelectedTaskIds(prevSelectedIds => {
      const newSelectedIds = new Set(prevSelectedIds);
      const taskToToggle = findTaskById(_suggestedTasksPanel, taskId);
      if (!taskToToggle || taskToToggle.addedToProjectId) return newSelectedIds;

      const idsToUpdate = Array.from(getTaskAndAllDescendantIds(taskToToggle)).filter(id => {
          const taskNode = findTaskById(_suggestedTasksPanel, id);
          return taskNode && !taskNode.addedToProjectId;
      });

      if (isSelectedNow) {
        idsToUpdate.forEach(id => newSelectedIds.add(id));
      } else {
        idsToUpdate.forEach(id => newSelectedIds.delete(id));
      }
      const ancestors = getAncestors(taskId, _suggestedTasksPanel);
      ancestors.reverse().forEach(ancestorId => {
        const ancestorTask = findTaskById(_suggestedTasksPanel, ancestorId);
        if (ancestorTask && ancestorTask.subtasks && !ancestorTask.addedToProjectId) {
          const allChildrenOfAncestorSelectedOrAdded = ancestorTask.subtasks.every(sub =>
            sub.addedToProjectId || getTaskCheckboxState(sub, newSelectedIds, _suggestedTasksPanel) === 'checked'
          );
          if (allChildrenOfAncestorSelectedOrAdded) {
            newSelectedIds.add(ancestorId);
          } else {
             if (!allChildrenOfAncestorSelectedOrAdded) {
                newSelectedIds.delete(ancestorId);
             }
          }
        }
      });
      return newSelectedIds;
    });
  }, [_suggestedTasksPanel]);

  const countAllTasksRecursive = (tasks: ExtractedTaskSchema[], countAddedAsSelected = false): number => {
    let count = 0;
    tasks.forEach(task => {
        if (!task.addedToProjectId || countAddedAsSelected) {
            count++;
        }
        if (task.subtasks) count += countAllTasksRecursive(task.subtasks, countAddedAsSelected);
    });
    return count;
  };

  const countUnaddedTasksRecursive = (tasks: ExtractedTaskSchema[]): number => {
      let count = 0;
      tasks.forEach(task => {
          if (!task.addedToProjectId) count++;
          if (task.subtasks) count += countUnaddedTasksRecursive(task.subtasks);
      });
      return count;
  };


  const handleSelectAllSuggestions = (checked: boolean) => {
    const allUnaddedTaskIdsSet = new Set<string>();
    if (checked) {
        const getAllUnaddedIdsRecursive = (tasks: ExtractedTaskSchema[]) => {
            tasks.forEach(task => {
                if (!task.addedToProjectId) allUnaddedTaskIdsSet.add(task.id);
                if (task.subtasks) getAllUnaddedIdsRecursive(task.subtasks);
            });
        };
        getAllUnaddedIdsRecursive(_suggestedTasksPanel);
    }
    _setSelectedTaskIds(allUnaddedTaskIdsSet);
  };
  
    // Keyboard shortcut for copying selected tasks
    useEffect(() => {
        const handleKeyDown = (event: KeyboardEvent) => {
            if ((event.ctrlKey || event.metaKey) && event.key === 'c') {
                if (_selectedTaskIds.size > 0) {
                    event.preventDefault();
                    
                    const getSelectedTasksRecursive = (tasks: ExtractedTaskSchema[]): ExtractedTaskSchema[] => {
                        return tasks.reduce((acc, task) => {
                            if (_selectedTaskIds.has(task.id)) {
                                acc.push(task);
                            } else if (task.subtasks) {
                                const selectedSubtasks = getSelectedTasksRecursive(task.subtasks);
                                if (selectedSubtasks.length > 0) {
                                    // If only subtasks are selected, we might want to represent the parent context
                                    acc.push({ ...task, subtasks: selectedSubtasks });
                                }
                            }
                            return acc;
                        }, [] as ExtractedTaskSchema[]);
                    };
                    
                    const tasksToCopy = getSelectedTasksRecursive(_suggestedTasksPanel);
                    const textToCopy = formatTasksToText(tasksToCopy);
                    
                    navigator.clipboard.writeText(textToCopy).then(() => {
                        toast({ title: "Copied!", description: `${_selectedTaskIds.size} tasks copied to clipboard.` });
                    }).catch(err => {
                        console.error('Failed to copy tasks: ', err);
                        toast({ title: "Copy Failed", variant: "destructive" });
                    });
                }
            }
        };

        window.addEventListener('keydown', handleKeyDown);
        return () => {
            window.removeEventListener('keydown', handleKeyDown);
        };
    }, [_selectedTaskIds, _suggestedTasksPanel, toast]);

    const handleExport = (format: 'csv' | 'md' | 'pdf') => {
        if (_selectedTaskIds.size === 0) {
            toast({ title: "No tasks selected", description: "Please select tasks to export.", variant: "destructive" });
            return;
        }

        const getSelectedTasksRecursive = (tasks: ExtractedTaskSchema[]): ExtractedTaskSchema[] => {
            return tasks.reduce((acc, task) => {
                if (_selectedTaskIds.has(task.id)) {
                    // If parent is selected, include all its children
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

        const tasksToExport = getSelectedTasksRecursive(_suggestedTasksPanel);
        const filename = `${currentSessionTitle.replace(/\s+/g, '_')}_export`;

        if (format === 'csv') {
            exportTasksToCSV(tasksToExport, `${filename}.csv`);
        } else if (format === 'md') {
            exportTasksToMarkdown(tasksToExport, `${filename}.md`);
        } else if (format === 'pdf') {
            exportTasksToPDF(tasksToExport, currentSessionTitle);
        }
    };


  const unaddedTasksInPanel = countUnaddedTasksRecursive(_suggestedTasksPanel);
  const areAllUnaddedSuggestionsSelected = unaddedTasksInPanel > 0 && _selectedTaskIds.size === unaddedTasksInPanel;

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

    const tasksWithAssignees = assignRecursively(_suggestedTasksPanel);
    _setSuggestedTasksPanel(tasksWithAssignees);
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
          requestedDetailLevel: detailLevel,
          existingTasks: sanitizedCurrentTasks.length > 0 ? sanitizedCurrentTasks : undefined,
        };

        const { tasks, chatResponseText, people: peopleFromAI } = await extractTasksFromChat(extractInput);
        
        aiChatResponseText = chatResponseText;
        if (!isRegeneration) {
          setLastMessageForTaskGeneration(fullMessageForAI);
        }

        if (tasks) { 
          const assignUniqueIds = (tasks: any[]): ExtractedTaskSchema[] =>
            tasks.map((task, index) => {
              const newId = uuidv4();
              return {
                id: newId,
                title: task.title,
                description: task.description ?? null,
                priority: task.priority || 'medium',
                dueAt: task.dueAt ?? null,
                assigneeName: task.assigneeName ?? null,
                subtasks: task.subtasks ? assignUniqueIds(task.subtasks) : null,
                addedToProjectId: task.addedToProjectId ?? null,
                addedToProjectName: task.addedToProjectName ?? null,
                firestoreTaskId: task.firestoreTaskId ?? null,
                researchBrief: task.researchBrief ?? null,
                aiAssistanceText: null,
              };
            });
          extractedDisplayTasks = assignUniqueIds(tasks);
        }
        
        _setSuggestedTasksPanel(extractedDisplayTasks);
        updateActiveSessionSuggestions(extractedDisplayTasks);
        _setSelectedTaskIds(new Set());

        if (generationStyle === 'meeting_transcript' && peopleFromAI && peopleFromAI.length > 0) {
            setDiscoveredPeople(peopleFromAI);
            setIsDiscoveryDialogOpen(true);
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
    setPastedContent('');
    
    let currentSessionId = activeSessionId;
    if (!currentSessionId) {
        const newSession = await createNewSession(userMessage); // Pass message to set title
        if (!newSession) {
            toast({ title: "Error", description: "Could not start a new chat session.", variant: "destructive" });
            return;
        }
        currentSessionId = newSession.id;
    } else {
       await addMessageToActiveSession(userMessage);
    }
    
    await processTaskGeneration(inputValue, pastedContent, undefined, false);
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
    _setSuggestedTasksPanel(prev => prev.filter(task => task.id !== taskId));
    _setSelectedTaskIds(prev => {
      const newSet = new Set(prev);
      newSet.delete(taskId);
      return newSet;
    });
    toast({ title: `Suggestion Dismissed`, description: "The task suggestion has been removed." });
  };


  const handleBreakDownTask = async (taskToBreakDown: ExtractedTaskSchema) => {
    setIsProcessingAiAction(true);
    toast({ title: "AI Breaking Down Task...", description: `Generating sub-tasks for "${taskToBreakDown.title}".` });
    try {
      const input: ExtractTasksFromChatInput = {
        message: `Break down the task: ${taskToBreakDown.title}. Description: ${taskToBreakDown.description || ''}`,
        requestedDetailLevel: 'detailed',
        contextTaskTitle: taskToBreakDown.title,
        contextTaskDescription: taskToBreakDown.description || undefined,
      };
      const result = await extractTasksFromChat(input);
      
      let finalUpdatedTasks = _suggestedTasksPanel;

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
        
        finalUpdatedTasks = updateTasksRecursively(_suggestedTasksPanel, taskToBreakDown.id, newSubTasks);
        toast({ title: "Sub-tasks Added", description: `${newSubTasks.length} sub-tasks added under "${taskToBreakDown.title}".` });
      } else {
        toast({ title: "No Sub-tasks Generated", description: `AI didn't find specific sub-tasks for "${taskToBreakDown.title}".` });
      }
      
      _setSuggestedTasksPanel(finalUpdatedTasks);
      updateActiveSessionSuggestions(finalUpdatedTasks);

    } catch (error) {
      console.error("Error breaking down task:", error);
      toast({ title: "AI Error", description: "Could not break down task.", variant: "destructive" });
    } finally {
      setIsProcessingAiAction(false);
    }
  };


  const handleSimplifyTask = async (taskToSimplify: ExtractedTaskSchema) => {
    setIsProcessingAiAction(true);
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
        
        let finalUpdatedTasks = _suggestedTasksPanel;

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
            
            finalUpdatedTasks = replaceTaskInTree(_suggestedTasksPanel, taskToSimplify.id, newSimplifiedBranchRoot);
            toast({ title: "Task Simplified", description: result.aiSummaryMessage || `"${taskToSimplify.title}" has been simplified.` });
        } else {
            toast({ title: "Simplification Failed", description: "AI did not return a simplified task.", variant: "destructive" });
        }
        
        _setSuggestedTasksPanel(finalUpdatedTasks);
        updateActiveSessionSuggestions(finalUpdatedTasks);

    } catch (error) {
      console.error("Error simplifying task:", error);
      toast({ title: "AI Error", description: "Could not simplify task.", variant: "destructive" });
    } finally {
      setIsProcessingAiAction(false);
    }
  };

  const handleViewDetails = (task: ExtractedTaskSchema) => {
    setTaskForDetailView(task);
    setIsTaskDetailDialogVisible(true);
  };
  
  const handleSaveTaskDetails = (updatedTask: ExtractedTaskSchema) => {
    const newPanelSuggestions = _suggestedTasksPanel.map(panelTask => {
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
  
    _setSuggestedTasksPanel(newPanelSuggestions);
    updateActiveSessionSuggestions(newPanelSuggestions);
    setIsTaskDetailDialogVisible(false);
    toast({ title: "Suggestion Updated", description: "Changes saved to the current suggestion."});
  };

  const handleShareTask = (task: ExtractedTaskSchema) => {
    setTaskToShare(task);
    setIsShareWizardOpen(true);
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
    if (_selectedTaskIds.size === 0) {
      toast({ title: "No tasks selected", description: "Please select tasks to assign.", variant: "destructive" });
      return;
    }
    setIsAssignPersonDialogOpen(true);
  };

  const handleConfirmAssignPerson = async (person: Person) => {
    if (!user) return;
    
    // 1. Find or create the default project
    let defaultProject = projects.find(p => p.name === "AI-Assisted Tasks");
    if (!defaultProject) {
        const newProjectId = await addProject("AI-Assisted Tasks");
        if (newProjectId) {
            defaultProject = { id: newProjectId, name: "AI-Assisted Tasks", userId: user.uid, createdAt: new Date() };
        } else {
            toast({ title: "Error", description: "Could not create default project.", variant: "destructive" });
            return;
        }
    }
    const projectId = defaultProject.id;
    const projectName = defaultProject.name;
    const assigneeInfo = { uid: person.id, name: person.name, email: person.email, photoURL: person.avatarUrl };

    // 2. Identify the full task trees for selected tasks
    let tasksToProcess: ExtractedTaskSchema[] = [];
    let rootTaskIds = new Set<string>();

    // Find the highest-level selected tasks
    _selectedTaskIds.forEach(id => {
      const ancestors = getAncestors(id, _suggestedTasksPanel);
      if (ancestors.every(ancId => !_selectedTaskIds.has(ancId))) {
        const task = findTaskById(_suggestedTasksPanel, id);
        if (task) {
          rootTaskIds.add(id);
          tasksToProcess.push(task);
        }
      }
    });

    // 3. Add to board
    const addedTaskIds = await addHierarchicalTasksToBoard(tasksToProcess, projectId, {
        assignee: assigneeInfo,
        sourceSessionId: activeSessionId,
        sourceSessionName: currentSessionTitle,
    });
    if (!addedTaskIds || addedTaskIds.length === 0) {
        toast({ title: "Assignment Failed", description: "Could not save tasks to the board.", variant: "destructive"});
        setIsAssignPersonDialogOpen(false);
        return;
    }
    
    // 4. Update UI to mark tasks as added
    let tasksMarked = 0;
    const markTasksAsAdded = (nodes: ExtractedTaskSchema[]): ExtractedTaskSchema[] => {
      return nodes.map(node => {
        let newNode = { ...node };
        if (_selectedTaskIds.has(node.id) && !node.addedToProjectId) {
          newNode.addedToProjectId = projectId;
          newNode.addedToProjectName = projectName;
          newNode.assignee = assigneeInfo;
          tasksMarked++;
        }
        if (node.subtasks) {
          newNode.subtasks = markTasksAsAdded(node.subtasks);
        }
        return newNode;
      });
    };
    
    const newExtractedTasks = markTasksAsAdded(_suggestedTasksPanel);

    _setSuggestedTasksPanel(newExtractedTasks);
    if (activeSessionId) {
      updateActiveSessionSuggestions(newExtractedTasks);
    }
    _setSelectedTaskIds(new Set());
    
    toast({ title: "Tasks Assigned & Added", description: `${tasksMarked} tasks assigned to ${person.name} and added to "${projectName}".` });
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


  const renderFolderMenuItems = (
      folderList: (Folder & { children: Folder[] })[],
      currentLevel = 0,
      maxDepth = 2
    ) => {
      return folderList.map(folder => (
          <DropdownMenuSub key={folder.id}>
              <DropdownMenuSubTrigger disabled={currentLevel >= maxDepth}>
                  <FolderIcon className="mr-2 h-4 w-4" />
                  <span>{folder.name}</span>
              </DropdownMenuSubTrigger>
              <DropdownMenuPortal>
                  <DropdownMenuSubContent>
                      <DropdownMenuItem onClick={() => handleMoveToFolder(folder.id)}>
                          <FolderIcon className="mr-2 h-4 w-4" />
                          <span>Move to "{folder.name}"</span>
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

  const CurrentStyleIcon = styleOptions.find(opt => opt.id === generationStyle)?.icon || Sparkles;

  return (
    <>
      <div className="flex flex-col h-full">
        <div className="p-4 border-b border-border">
          <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-3">
              <div className="flex items-center gap-2 flex-grow min-w-0">
                  <MessageSquareIcon className="mr-0 h-6 w-6 text-primary flex-shrink-0" />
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
                          {truncateTitle(currentSessionTitle, 40)}
                      </h2>
                  )}
                  {!isEditingTitle && activeSessionId && (
                      <Button variant="ghost" size="icon" onClick={handleEditTitleClick} className="h-8 w-8 flex-shrink-0">
                          <Edit3 size={16} />
                      </Button>
                  )}
              </div>
              <div className="flex items-center gap-2 flex-wrap flex-shrink-0">
                  <DropdownMenu>
                    <DropdownMenuTrigger asChild>
                       <Button variant="outline" size="sm" disabled={!activeSessionId}>
                            <FolderIcon className="mr-2 h-4 w-4" /> Move to...
                        </Button>
                    </DropdownMenuTrigger>
                    <DropdownMenuContent>
                        {renderFolderMenuItems(folderStructure)}
                        {folders.length > 0 && <DropdownMenuSeparator />}
                        <DropdownMenuItem onClick={() => handleMoveToFolder(null)} disabled={!currentFolderId}>
                            <FolderOpen className="mr-2 h-4 w-4" />
                             Move to Root
                        </DropdownMenuItem>
                    </DropdownMenuContent>
                  </DropdownMenu>
                  <Button onClick={handleNewChat} variant="outline" size="sm" disabled={isSendingMessage || isProcessingAiAction}>
                      <PlusCircle className="mr-2 h-4 w-4"/> New Chat
                  </Button>
              </div>
          </div>
        </div>

        <ResizablePanelGroup
          direction="horizontal"
          className="flex-1"
        >
          <ResizablePanel defaultSize={67} minSize={30} className="flex flex-col bg-transparent">
            <div className="flex-1 flex flex-col min-h-0 bg-transparent">
              <ScrollArea className="h-full flex-1" ref={scrollAreaRef}>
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
                                      <AvatarImage src={msg.avatar} alt={msg.name || 'User'} data-ai-hint="profile picture" />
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
                          <Button variant="ghost" size="icon" className="text-muted-foreground hover:text-primary">
                            <CurrentStyleIcon className="h-5 w-5" />
                          </Button>
                        </PopoverTrigger>
                        <PopoverContent className="w-auto p-1">
                           <div className="grid grid-cols-2 gap-1">
                             {styleOptions.map(opt => (
                                <Button
                                    key={opt.id}
                                    variant={generationStyle === opt.id ? "secondary" : "ghost"}
                                    size="sm"
                                    onClick={() => setGenerationStyle(opt.id)}
                                    className="justify-start"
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
          </ResizablePanel>
          <ResizableHandle withHandle />
          <ResizablePanel defaultSize={33} minSize={20} className="flex flex-col bg-transparent">
             <div className="p-4 border-b flex-wrap flex sm:flex-nowrap items-center justify-between gap-2">
                <div className="flex items-center space-x-2">
                    <Checkbox
                        id="select-all-suggestions"
                        checked={areAllUnaddedSuggestionsSelected}
                        onCheckedChange={(checked) => handleSelectAllSuggestions(Boolean(checked))}
                        disabled={unaddedTasksInPanel === 0 || isProcessingAiAction}
                    />
                    <Label htmlFor="select-all-suggestions" className="text-sm font-medium">
                        {areAllUnaddedSuggestionsSelected ? "Deselect" : "Select"} All ({unaddedTasksInPanel})
                    </Label>
                </div>
                 <div className="flex items-center gap-1 text-xs">
                    {_selectedTaskIds.size > 0 ? (
                       <>
                         <Button onClick={handleOpenAssignDialog} size="sm" variant="outline" disabled={isProcessingAiAction || isLoadingPeople}>
                           <UserPlus size={14} className="mr-1"/> Assign
                         </Button>
                         <DropdownMenu>
                           <DropdownMenuTrigger asChild>
                             <Button variant="outline" size="sm" disabled={isProcessingAiAction} className="h-8">
                               <FileDown className="mr-2 h-4 w-4" /> Export
                             </Button>
                           </DropdownMenuTrigger>
                           <DropdownMenuContent>
                             <DropdownMenuItem onSelect={() => handleExport('md')}>Markdown (.md)</DropdownMenuItem>
                             <DropdownMenuItem onSelect={() => handleExport('csv')}>CSV (.csv)</DropdownMenuItem>
                             <DropdownMenuItem onSelect={() => handleExport('pdf')}>PDF (.pdf)</DropdownMenuItem>
                           </DropdownMenuContent>
                         </DropdownMenu>
                       </>
                    ) : (
                      <>
                        <DetailLevelButton level="light" label="Light" />
                        <DetailLevelButton level="medium" label="Medium"/>
                        <DetailLevelButton level="detailed" label="Detailed" />
                      </>
                    )}
                 </div>
            </div>
            <ScrollArea className="flex-1 p-4 pt-0">
              {_suggestedTasksPanel.length > 0 ? (
                <div className="space-y-4">
                  {_suggestedTasksPanel.map((task) => (
                    <Card key={`${task.id}-${task.title}`} className={cn(
                      "transition-colors border-yellow-500/60 bg-yellow-500/10"
                    )}>
                      <CardHeader className="p-3 border-b">
                          <div className="flex items-center justify-between">
                              <CardTitle className="flex items-center text-md gap-2">
                                  <Checkbox
                                    id={`task-group-select-${task.id}`}
                                    checked={getTaskCheckboxState(task, _selectedTaskIds, _suggestedTasksPanel) === 'checked' ? true : getTaskCheckboxState(task, _selectedTaskIds, _suggestedTasksPanel) === 'indeterminate' ? 'indeterminate' : false}
                                    onCheckedChange={(checked) => handleToggleSelection(task.id, Boolean(checked))}
                                    className="mr-2 shrink-0 border-primary data-[state=checked]:bg-primary data-[state=checked]:text-primary-foreground data-[state=indeterminate]:bg-primary/50"
                                    aria-label={`Select task group ${task.title}`}
                                    disabled={isProcessingAiAction}
                                  />
                                 <UserIcon className="h-5 w-5 text-muted-foreground" />
                                 <span className="truncate">{task.title}</span>
                                  <Badge
                                    variant={task.priority === 'high' ? 'destructive' : task.priority === 'medium' ? 'secondary' : 'outline'}
                                    className="ml-2 capitalize text-xs px-1.5 py-0.5 shrink-0"
                                >
                                    {task.priority}
                                </Badge>
                              </CardTitle>
                              <div className="flex items-center">
                                 <DropdownMenu>
                                    <DropdownMenuTrigger asChild>
                                        <Button variant="ghost" size="sm" className="h-7" >
                                            <Share2 className="mr-2 h-4 w-4"/> Share
                                        </Button>
                                    </DropdownMenuTrigger>
                                    <DropdownMenuContent align="end">
                                        <DropdownMenuItem onClick={() => console.log('Add to project clicked for:', task.id)}>
                                            <Briefcase className="mr-2 h-4 w-4" />
                                            <span>Add to Project</span>
                                        </DropdownMenuItem>
                                        <DropdownMenuItem onClick={() => handleShareTask(task)}>
                                            <MessageSquareIcon className="mr-2 h-4 w-4" />
                                            <span>Share via Slack/etc.</span>
                                        </DropdownMenuItem>
                                        <DropdownMenuSeparator />
                                        <DropdownMenuItem onClick={() => handleExport('pdf')}>
                                            <FileDown className="mr-2 h-4 w-4" />
                                            <span>Export...</span>
                                        </DropdownMenuItem>
                                    </DropdownMenuContent>
                                  </DropdownMenu>
                              </div>
                          </div>
                      </CardHeader>
                      <CardContent className="p-3 text-sm">
                        {task.subtasks && task.subtasks.length > 0 ? (
                            task.subtasks.map(subtask => (
                                <TaskDisplayItem
                                    key={subtask.id}
                                    task={subtask}
                                    onDismissSuggestion={dismissSuggestion}
                                    onBreakDown={handleBreakDownTask}
                                    onSimplify={handleSimplifyTask}
                                    onViewDetails={handleViewDetails}
                                    isProcessing={isProcessingAiAction}
                                    level={1}
                                    isSelected={_selectedTaskIds.has(subtask.id)}
                                    isIndeterminate={getTaskCheckboxState(subtask, _selectedTaskIds, _suggestedTasksPanel) === 'indeterminate'}
                                    onToggleSelection={handleToggleSelection}
                                    currentSelectedIds={_selectedTaskIds}
                                    allDisplayTasks={_suggestedTasksPanel}
                                />
                            ))
                        ) : (
                            <p className="text-muted-foreground text-xs px-4 py-2">No specific action items found for this topic.</p>
                        )}
                      </CardContent>
                    </Card>
                  ))}
                </div>
              ) : (
                <div className="flex flex-col items-center justify-center h-full text-center text-muted-foreground">
                  <Sparkles size={40} className="mb-3 opacity-50" /><p className="text-sm">No active AI suggestions.</p><p className="text-xs">Tasks suggested by AI will appear here.</p>
                </div>
              )}
            </ScrollArea>
          </ResizablePanel>
        </ResizablePanelGroup>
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
      <ShareWizard 
        isOpen={isShareWizardOpen}
        onClose={() => setIsShareWizardOpen(false)}
        task={taskToShare}
      />
      <AssignPersonDialog
        isOpen={isAssignPersonDialogOpen}
        onClose={() => setIsAssignPersonDialogOpen(false)}
        people={people}
        isLoadingPeople={isLoadingPeople}
        onAssign={handleConfirmAssignPerson}
        onCreatePerson={handleCreatePerson}
        task={null}
        selectedTaskIds={_selectedTaskIds}
      />
       <PeopleDiscoveryDialog
        isOpen={isDiscoveryDialogOpen}
        onClose={handleDiscoveryDialogClose}
        discoveredPeople={discoveredPeople}
        existingPeople={people}
      />
    </>
  );
}
