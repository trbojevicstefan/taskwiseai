// src/components/dashboard/explore/ExplorePageContent.tsx
"use client";

import React, { useState, useEffect, useMemo, useRef, useCallback } from 'react';
import { Button } from '@/components/ui/button';
import { Textarea } from '@/components/ui/textarea';
import { Input } from '@/components/ui/input'; // Added for title editing
import { Loader2, Sparkles, Brain, PlusCircle, Edit2, X, Network, Maximize, Minimize, ClipboardCopy, ImageDown, Info, Rows, Columns, Undo, Redo, Folder as FolderIcon, FolderOpen, Eye, ClipboardPaste, Trash2 as ClearIcon } from 'lucide-react';
import { useToast } from "@/hooks/use-toast";
import { generateMindMap, type GenerateMindMapInput } from '@/ai/flows/generate-mind-map-flow';
import { extractTasksFromChat } from '@/ai/flows/extract-tasks';
import { simplifyTaskBranch } from '@/ai/flows/simplify-task-branch-flow';
import type { ExtractedTaskSchema as DisplayTask } from '@/types/chat';
import { useExploreHistory } from '@/contexts/ExploreHistoryContext';
import { useFolders } from '@/contexts/FolderContext';
import type { Folder } from '@/types/folder';
import { useAuth } from '@/contexts/AuthContext';
import {
  sanitizeTaskForFirestore,
} from '@/lib/firebase/firestore';
import ExploreDisplay from './ExploreDisplay'; 
import TaskDetailDialog from '../planning/TaskDetailDialog'; 
import { toPng } from 'html-to-image';
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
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
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from '@/components/ui/dialog';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Badge } from '@/components/ui/badge';
import { AnimatePresence, motion } from 'framer-motion';


const sanitizeTaskForInternalState = (task: any): DisplayTask => {
  const newId = task.id || `temp-id-${Date.now()}-${Math.random().toString(16).slice(2, 8)}`;
  return {
    id: newId,
    title: task.title || "Untitled Task",
    description: task.description === undefined ? null : task.description,
    priority: task.priority || 'medium',
    dueAt: task.dueAt === undefined ? null : task.dueAt,
    researchBrief: task.researchBrief === undefined ? null : task.researchBrief,
    aiAssistanceText: task.aiAssistanceText === undefined ? null : task.aiAssistanceText,
    subtasks: task.subtasks ? task.subtasks.map((st: any) => sanitizeTaskForInternalState(st)) : null,
    addedToProjectId: task.addedToProjectId === undefined ? null : task.addedToProjectId,
    addedToProjectName: task.addedToProjectName === undefined ? null : task.addedToProjectName,
    firestoreTaskId: task.firestoreTaskId === undefined ? null : task.firestoreTaskId,
  };
};

const truncateTitle = (title: string | undefined, maxLength: number = 40): string => {
  if (!title) return "New Exploration";
  if (title.length <= maxLength) return title;
  return title.substring(0, maxLength - 3) + "...";
};


export default function ExplorePageContent() {
  const { user } = useAuth();
  const { toast } = useToast();

  const {
    activeExploreSessionId,
    createNewExploreSession,
    getActiveExploreSession,
    updateActiveExploreSession,
    updateExploreSessionTitle,
    updateExploreSession,
  } = useExploreHistory();
  const { folders } = useFolders();

  const [inputText, setInputText] = useState('');
  const [pastedContent, setPastedContent] = useState('');
  const [isProcessing, setIsProcessing] = useState(false);
  const [isProcessingNodeAction, setIsProcessingNodeAction] = useState(false); // New state for node actions
  const [exploredRootTask, setExploredRootTask] = useState<DisplayTask | null>(null);
  
  const [isInputAreaVisible, setIsInputAreaVisible] = useState(true);
  const [isEditingTitle, setIsEditingTitle] = useState(false);
  const [editableTitle, setEditableTitle] = useState("");

  const [isTaskDetailPanelVisible, setIsTaskDetailPanelVisible] = useState(false);
  const [taskForDetailView, setTaskForDetailView] = useState<DisplayTask | null>(null);
  const [isFullscreen, setIsFullscreen] = useState(false);

  const [isFullTextViewerOpen, setIsFullTextViewerOpen] = useState(false);
  const [editedPastedContent, setEditedPastedContent] = useState("");
  const [isEditingPastedContent, setIsEditingPastedContent] = useState(false);


  // State for undo/redo
  const [history, setHistory] = useState<(DisplayTask | null)[]>([]);
  const [historyIndex, setHistoryIndex] = useState(-1);

  // State for expanded nodes
  const [expandedNodes, setExpandedNodes] = useState<Set<string>>(new Set());

  const activeSession = getActiveExploreSession();
  const displayNodes = useMemo(() => (exploredRootTask ? [exploredRootTask] : []), [exploredRootTask]);
  const containerRef = useRef<HTMLDivElement>(null);
  const displayRef = useRef<HTMLDivElement>(null);

  const canUndo = historyIndex > 0;
  const canRedo = historyIndex < history.length - 1;

  // Function to update state and push to history
  const updateStateAndHistory = (newRootTask: DisplayTask | null) => {
    setExploredRootTask(newRootTask);
    
    // Push new state to history, clearing any "redo" states
    const newHistory = history.slice(0, historyIndex + 1);
    newHistory.push(newRootTask ? JSON.parse(JSON.stringify(newRootTask)) : null);
    
    setHistory(newHistory);
    setHistoryIndex(newHistory.length - 1);

    // Persist to Firestore
    if (activeExploreSessionId) {
        updateActiveExploreSession({ exploredTasks: newRootTask ? [sanitizeTaskForFirestore(newRootTask)] : [] });
    }
  };

  const handleUndo = () => {
    if (canUndo) {
        const newIndex = historyIndex - 1;
        setHistoryIndex(newIndex);
        setExploredRootTask(history[newIndex] ? JSON.parse(JSON.stringify(history[newIndex])) : null);
        if (activeExploreSessionId) {
          updateActiveExploreSession({ exploredTasks: history[newIndex] ? [sanitizeTaskForFirestore(history[newIndex]!)] : [] });
        }
    }
  };

  const handleRedo = () => {
    if (canRedo) {
        const newIndex = historyIndex + 1;
        setHistoryIndex(newIndex);
        setExploredRootTask(history[newIndex] ? JSON.parse(JSON.stringify(history[newIndex])) : null);
         if (activeExploreSessionId) {
          updateActiveExploreSession({ exploredTasks: history[newIndex] ? [sanitizeTaskForFirestore(history[newIndex]!)] : [] });
        }
    }
  };


  useEffect(() => {
    if (activeSession) {
      const fullInput = activeSession.inputText;
      // Simple heuristic: if input contains our separator, split it.
      const separator = "\n\n--- Attached Content ---\n";
      if (fullInput.includes(separator)) {
        const parts = fullInput.split(separator);
        setInputText(parts[0]);
        setPastedContent(parts[1] || "");
      } else {
        setInputText(fullInput);
        setPastedContent("");
      }

      const rootTask = activeSession.exploredTasks?.[0] || null;
      setExploredRootTask(rootTask);
      setEditableTitle(activeSession.title);
      setIsInputAreaVisible(!rootTask);

      // Reset history for the new session
      const initialHistory = [rootTask ? JSON.parse(JSON.stringify(rootTask)) : null];
      setHistory(initialHistory);
      setHistoryIndex(0);

       // Expand root node by default
      if (rootTask) {
        setExpandedNodes(new Set([rootTask.id]));
      } else {
        setExpandedNodes(new Set());
      }
      
    } else {
      setInputText('');
      setPastedContent('');
      setExploredRootTask(null);
      setEditableTitle("New Exploration");
      setIsInputAreaVisible(true);
      setHistory([]);
      setHistoryIndex(-1);
      setExpandedNodes(new Set());
    }
     setIsEditingTitle(false);
  }, [activeExploreSessionId, activeSession]);

  const currentSessionTitle = getActiveExploreSession()?.title || "New Exploration";

  const handleToggleFullscreen = useCallback(() => {
    if (!containerRef.current) return;
    if (!document.fullscreenElement) {
      containerRef.current.requestFullscreen().catch(err => {
        toast({ title: "Fullscreen Error", description: `Could not enter fullscreen mode: ${err.message}`, variant: "destructive" });
      });
    } else {
      document.exitFullscreen();
    }
  }, [toast]);

  useEffect(() => {
    const onFullscreenChange = () => {
      setIsFullscreen(!!document.fullscreenElement);
    };
    document.addEventListener('fullscreenchange', onFullscreenChange);
    return () => document.removeEventListener('fullscreenchange', onFullscreenChange);
  }, []);

  const handleExportAsImage = useCallback(() => {
    const canvasContent = document.getElementById('explore-canvas-content');
    if (!canvasContent) {
      toast({ title: "Export Error", description: "Could not find the content to export.", variant: "destructive" });
      return;
    }

    toast({ title: "Generating Image...", description: "This may take a moment." });

    const isDarkMode = document.documentElement.classList.contains('dark');
    const backgroundColor = isDarkMode ? '#1c1c1e' : '#ffffff'; // Corresponds to dark/light theme background

    const { contentWidth, contentHeight } = (displayRef.current as any)?.getLayoutDimensions?.() || { contentWidth: 2000, contentHeight: 2000 };

    toPng(canvasContent, { 
      cacheBust: true, 
      backgroundColor,
      width: contentWidth,
      height: contentHeight,
      skipFonts: true 
    })
      .then((dataUrl) => {
        const link = document.createElement('a');
        link.download = `${currentSessionTitle.replace(/\s+/g, '_') || 'exploration'}.png`;
        link.href = dataUrl;
        link.click();
        toast({ title: "Image Saved!", description: "Check your downloads folder." });
      })
      .catch((err) => {
        console.error(err);
        toast({ title: "Export Failed", description: "Could not generate image.", variant: "destructive" });
      });
  }, [currentSessionTitle, toast]);
  
  const handleCopyAsText = useCallback(() => {
    if (!exploredRootTask) {
        toast({ title: "Nothing to Copy", description: "There is no mind map to copy.", variant: "destructive" });
        return;
    }
    
    const formatNode = (node: DisplayTask, level: number): string => {
        let text = `${'  '.repeat(level)}• ${node.title}\n`;
        if (node.description) {
            text += `${'  '.repeat(level + 1)}${node.description}\n`;
        }
        if (node.subtasks) {
            text += node.subtasks.map(sub => formatNode(sub, level + 1)).join('');
        }
        return text;
    };

    const textToCopy = formatNode(exploredRootTask, 0);
    navigator.clipboard.writeText(textToCopy).then(() => {
        toast({ title: "Copied!", description: "Mind map text copied to clipboard." });
    }, () => {
        toast({ title: "Copy Failed", variant: "destructive" });
    });
  }, [exploredRootTask, toast]);

  const handleExplore = async () => {
    if (inputText.trim() === '' && pastedContent.trim() === '') {
      toast({ title: "Input Empty", description: "Please enter some text to explore.", variant: "destructive" });
      return;
    }
    setIsProcessing(true);
    setExploredRootTask(null);

    const fullPrompt = pastedContent ? `${inputText}\n\n--- Attached Content ---\n${pastedContent}` : inputText;

    try {
      const generateInput: GenerateMindMapInput = { topic: fullPrompt };
      const result = await generateMindMap(generateInput);
      let newRootTask: DisplayTask | null = null;

      if (result.rootTask) {
        const assignUniqueIds = (task: any, parentId = `explore-node-${Date.now()}`): DisplayTask =>
          sanitizeTaskForInternalState({
            ...task,
            id: `${parentId}-${Math.random().toString(16).slice(2,6)}`,
            subtasks: task.subtasks ? task.subtasks.map((sub:any, index:number) => assignUniqueIds(sub, `${parentId}-${index}`)) : null,
          });

        newRootTask = assignUniqueIds(result.rootTask);
        setExpandedNodes(new Set([newRootTask.id])); // Expand root on creation
        toast({ title: "Exploration Complete!", description: `Mind map generated for "${result.rootTask.title}".` });
        setIsInputAreaVisible(false);
      } else {
        toast({ title: "No Concepts Found", description: "The AI didn't identify a clear topic from your input." });
        setIsInputAreaVisible(true);
      }

      updateStateAndHistory(newRootTask);

      const sessionTitle = result.rootTask?.title || "Untitled Exploration";
      const fullInputTextForSaving = pastedContent ? `${inputText}\n\n--- Attached Content ---\n${pastedContent}` : inputText;
      
      if (!activeExploreSessionId) {
        await createNewExploreSession(fullInputTextForSaving, newRootTask ? [sanitizeTaskForFirestore(newRootTask)] : [], sessionTitle);
      } else {
        await updateExploreSessionTitle(activeExploreSessionId, sessionTitle);
        await updateActiveExploreSession({ inputText: fullInputTextForSaving });
        setEditableTitle(sessionTitle);
      }


    } catch (error) {
      console.error("Error exploring plan:", error);
      toast({ title: "AI Error", description: "Could not generate mind map.", variant: "destructive" });
       setIsInputAreaVisible(true);
    }
    setIsProcessing(false);
  };
  
  const updateTreeWithChanges = (updateFn: (root: DisplayTask) => DisplayTask | null) => {
    if (!exploredRootTask) return;
    const newRoot = updateFn(JSON.parse(JSON.stringify(exploredRootTask)));
    updateStateAndHistory(newRoot);
  };

  const handleBreakDown = async (taskToBreakDown: DisplayTask) => {
    setIsProcessingNodeAction(true);
    try {
      const result = await extractTasksFromChat({
        message: `Break down the task: ${taskToBreakDown.title}`,
        contextTaskTitle: taskToBreakDown.title,
        contextTaskDescription: taskToBreakDown.description,
      });

      if (result.tasks && result.tasks.length > 0) {
        let newSubtasksAdded = false;
        updateTreeWithChanges(root => {
          const findAndAddSubtasks = (node: DisplayTask): DisplayTask => {
            if (node.id === taskToBreakDown.id) {
              const newSubtasks = result.tasks.map(t => sanitizeTaskForInternalState(t));
              newSubtasksAdded = true;
              return { ...node, subtasks: [...(node.subtasks || []), ...newSubtasks] };
            }
            if (node.subtasks) {
              return { ...node, subtasks: node.subtasks.map(findAndAddSubtasks) };
            }
            return node;
          };
          return findAndAddSubtasks(root);
        });

        if (newSubtasksAdded) {
           setExpandedNodes(prev => new Set(prev).add(taskToBreakDown.id));
           toast({ title: 'Sub-topics Added!', description: `Added ${result.tasks.length} new items.` });
        } else {
           toast({ title: 'No new topics found', variant: 'default' });
        }
      } else {
        toast({ title: 'No new topics found', variant: 'default' });
      }
    } catch (e) {
      toast({ title: 'Error breaking down task', variant: 'destructive' });
    }
    setIsProcessingNodeAction(false);
  };
  
  const handleSimplify = async (taskToSimplify: DisplayTask) => {
    setIsProcessingNodeAction(true);
    try {
      const result = await simplifyTaskBranch({
        taskToSimplify: sanitizeTaskForInternalState(taskToSimplify),
      });

      if (result.simplifiedTask) {
        updateTreeWithChanges(root => {
          const findAndReplace = (node: DisplayTask): DisplayTask | null => {
            if (node.id === taskToSimplify.id) {
              return sanitizeTaskForInternalState(result.simplifiedTask);
            }
            if (node.subtasks) {
              return { ...node, subtasks: node.subtasks.map(findAndReplace).filter(n => n) as DisplayTask[] };
            }
            return node;
          };
          return findAndReplace(root);
        });
        toast({ title: 'Node Simplified!', description: result.aiSummaryMessage });
      } else {
        toast({ title: 'Could not simplify', variant: 'destructive' });
      }
    } catch (e) {
      toast({ title: 'Error simplifying task', variant: 'destructive' });
    }
     setIsProcessingNodeAction(false);
  };

  const handleNewExplore = async () => {
    await createNewExploreSession("", []);
    toast({ title: "New Exploration Started" });
  };
  
  const handleRemoveNode = (nodeId: string) => {
    updateTreeWithChanges(root => {
        const removeNodeRecursively = (task: DisplayTask): DisplayTask | null => {
            if (task.id === nodeId) return null;
            if (task.subtasks) {
                task.subtasks = task.subtasks.map(removeNodeRecursively).filter(t => t !== null) as DisplayTask[];
            }
            return task;
        };
        return removeNodeRecursively(root);
    });
  };

  const handleViewDetails = (task: DisplayTask) => {
    setTaskForDetailView(task);
    setIsTaskDetailPanelVisible(true);
  };

  const handleSaveTaskDetails = (updatedTask: DisplayTask) => {
    updateTreeWithChanges(root => {
        const updateNodeRecursively = (node: DisplayTask): DisplayTask => {
            if (node.id === updatedTask.id) return { ...node, ...updatedTask };
            if (node.subtasks) {
                return { ...node, subtasks: node.subtasks.map(updateNodeRecursively) };
            }
            return node;
        };
        return updateNodeRecursively(root);
    });
    // Do not close the panel, just show confirmation
    toast({ title: "Node Updated", description: "Changes have been saved." });
  };


  const handleEditTitleClick = () => {
    if (activeExploreSessionId) {
      setEditableTitle(getActiveExploreSession()?.title || "New Exploration");
      setIsEditingTitle(true);
    }
  };

  const handleSavePlanTitle = async () => {
    if (!activeExploreSessionId || !editableTitle.trim()) {
      toast({ title: "Invalid Title", variant: "destructive"});
      setEditableTitle(getActiveExploreSession()?.title || "New Exploration");
      return;
    }
    if (editableTitle.trim() === getActiveExploreSession()?.title) {
      setIsEditingTitle(false);
      return;
    }
    try {
      await updateExploreSessionTitle(activeExploreSessionId, editableTitle.trim());
      toast({ title: "Renamed", description: `Exploration renamed to "${editableTitle.trim()}".` });
      setIsEditingTitle(false);
    } catch (error) {
      toast({ title: "Rename Failed", variant: "destructive" });
    }
  };

  const handleCancelEditTitle = () => {
    setEditableTitle(getActiveExploreSession()?.title || "New Exploration");
    setIsEditingTitle(false);
  };
  
  const handleMoveToFolder = (folderId: string | null) => {
    if (!activeExploreSessionId) return;
    updateExploreSession(activeExploreSessionId, { folderId });
    toast({ title: 'Exploration Moved', description: `Exploration has been moved successfully.` });
  };

  const getAllNodeIds = (nodes: DisplayTask[] | null | undefined): Set<string> => {
      if (!nodes) return new Set();
      const ids = new Set<string>();
      const queue = [...nodes];
      while (queue.length > 0) {
          const node = queue.shift()!;
          ids.add(node.id);
          if (node.subtasks) {
              queue.push(...node.subtasks);
          }
      }
      return ids;
  };
  
  const handleExpandAll = () => {
      setExpandedNodes(getAllNodeIds(displayNodes));
  };
  
  const handleCollapseAll = () => {
      const rootIds = new Set(displayNodes.map(n => n.id));
      setExpandedNodes(rootIds);
  };
  
    const handleSavePastedContent = () => {
    setPastedContent(editedPastedContent);
    setIsFullTextViewerOpen(false);
    toast({ title: "Content Updated", description: "The attached content has been saved."});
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

  const anyProcessing = isProcessing || isProcessingNodeAction;
  const currentFolderId = getActiveExploreSession()?.folderId;
  
  return (
    <>
    <div className="flex flex-col h-full" ref={containerRef}>
       <div className="p-4 border-b border-border bg-card rounded-t-lg">
          <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-3">
            <div className="flex items-center gap-2 flex-grow min-w-0">
              <Brain className="mr-0 h-6 w-6 text-primary flex-shrink-0" />
              {isEditingTitle && activeExploreSessionId ? (
                <Input
                  type="text"
                  value={editableTitle}
                  onChange={(e) => setEditableTitle(e.target.value)}
                  onBlur={handleSavePlanTitle}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') { e.preventDefault(); handleSavePlanTitle(); }
                    if (e.key === 'Escape') handleCancelEditTitle();
                  }}
                  className="text-xl font-semibold font-headline h-9 flex-grow"
                  autoFocus
                />
              ) : (
                <h2
                  className="text-xl font-semibold font-headline truncate cursor-pointer hover:text-primary/80 flex-grow"
                  onClick={activeExploreSessionId ? handleEditTitleClick : undefined}
                  title={currentSessionTitle}
                >
                  {truncateTitle(currentSessionTitle, 40)}
                </h2>
              )}
              {!isEditingTitle && activeExploreSessionId && (
                <Button variant="ghost" size="icon" onClick={handleEditTitleClick} className="h-8 w-8 flex-shrink-0">
                  <Edit2 size={16} />
                </Button>
              )}
            </div>
            <div className="flex items-center gap-2 flex-wrap flex-shrink-0">
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                   <Button variant="outline" size="sm" disabled={!activeExploreSessionId}>
                        <FolderIcon className="mr-2 h-4 w-4" /> Move to...
                    </Button>
                </DropdownMenuTrigger>
                <DropdownMenuContent>
                    {renderFolderMenuItems(folderStructure)}
                    {folders.length > 0 && <DropdownMenuSeparator/>}
                    <DropdownMenuItem onClick={() => handleMoveToFolder(null)} disabled={!currentFolderId}>
                        <FolderOpen className="mr-2 h-4 w-4" />
                         Move to Root
                    </DropdownMenuItem>
                </DropdownMenuContent>
              </DropdownMenu>
              <Button onClick={handleExportAsImage} variant="outline" size="sm" disabled={anyProcessing || !exploredRootTask}><ImageDown className="mr-2 h-4 w-4"/>Image</Button>
              <Button onClick={handleCopyAsText} variant="outline" size="sm" disabled={anyProcessing || !exploredRootTask}><ClipboardCopy className="mr-2 h-4 w-4"/>Copy</Button>
              <Button onClick={handleToggleFullscreen} variant="outline" size="sm" disabled={anyProcessing || !exploredRootTask}>{isFullscreen ? <Minimize className="mr-2 h-4 w-4"/> : <Maximize className="mr-2 h-4 w-4"/>}Fullscreen</Button>
              <Button onClick={handleNewExplore} variant="outline" size="sm" disabled={anyProcessing}>
                <PlusCircle className="mr-2 h-4 w-4"/> New
              </Button>
              {(activeExploreSessionId && exploredRootTask && !isInputAreaVisible) && (
                 <Button onClick={() => setIsInputAreaVisible(true)} variant="outline" size="sm" disabled={anyProcessing}>
                    <Edit2 className="mr-2 h-4 w-4"/> Edit Input
                </Button>
              )}
            </div>
          </div>

          {isInputAreaVisible && (
            <div className="p-4 space-y-3">
                <Alert className="border-primary/30 bg-primary/5">
                  <Info className="h-4 w-4" />
                  <AlertTitle>Start Exploring</AlertTitle>
                  <AlertDescription>
                    Provide a topic, project idea, or question, and the AI will generate a visual mind map to help you explore its components. Use <kbd className="px-1.5 py-0.5 border rounded bg-muted font-mono text-xs">Ctrl+V</kbd> to paste from anywhere.
                  </AlertDescription>
                </Alert>
                
                {pastedContent && (
                  <div className="relative rounded-md border bg-muted/50 p-3">
                    <div className="flex items-center justify-between">
                        <div className="flex items-center gap-2">
                            <ClipboardPaste className="h-5 w-5 text-muted-foreground" />
                            <div className="font-semibold">Pasted Content</div>
                            <Badge variant="secondary">{pastedContent.length.toLocaleString()} chars</Badge>
                        </div>
                        <div className="flex items-center gap-1">
                            <Button size="xs" variant="ghost" className="h-7" onClick={() => {setEditedPastedContent(pastedContent); setIsFullTextViewerOpen(true); setIsEditingPastedContent(true);}}>Edit</Button>
                            <Button size="xs" variant="ghost" className="h-7" onClick={() => {setEditedPastedContent(pastedContent); setIsFullTextViewerOpen(true); setIsEditingPastedContent(false);}}>View</Button>
                            <Button size="xs" variant="ghost" className="h-7 text-destructive hover:text-destructive" onClick={() => setPastedContent('')}>
                                <ClearIcon className="mr-1.5 h-3 w-3" />
                                Clear
                            </Button>
                        </div>
                    </div>
                  </div>
                )}
                
                <div className="animated-gradient-border-wrapper">
                    <Textarea
                        placeholder={pastedContent ? "Add instructions for the AI or provide a title for the attached content..." : "Paste your notes, ideas, or a block of text here..."}
                        value={inputText}
                        onChange={(e) => setInputText(e.target.value)}
                        onPaste={(e) => {
                            const paste = e.clipboardData.getData('text');
                            setPastedContent(prev => prev ? `${prev}\n\n${paste}` : paste);
                            e.preventDefault();
                        }}
                        rows={6}
                        className="resize-none !border-none !ring-0 !shadow-none !ring-offset-0"
                        disabled={anyProcessing}
                    />
                </div>
              <div className="flex gap-2">
                <Button onClick={handleExplore} disabled={anyProcessing || (!inputText.trim() && !pastedContent.trim())} className="bg-primary hover:bg-primary/90 text-primary-foreground">
                  {isProcessing ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Sparkles className="mr-2 h-4 w-4" />}
                  {activeExploreSessionId && exploredRootTask ? "Update Mind Map" : "Generate Mind Map"}
                </Button>
                {(activeExploreSessionId && exploredRootTask && !isProcessing && isInputAreaVisible) && (
                    <Button variant="outline" onClick={() => setIsInputAreaVisible(false)} disabled={anyProcessing}>
                       <X className="mr-2 h-4 w-4" /> Cancel Edit
                    </Button>
                )}
              </div>
            </div>
          )}
        </div>

      <div className="flex-grow rounded-b-lg border-x border-b overflow-hidden relative min-h-0 min-w-0 flex">
          <div className="h-full w-full relative">
            {anyProcessing ? (
              <div className="w-full h-full flex flex-col items-center justify-center text-muted-foreground p-10 bg-background/80 backdrop-blur-sm z-30 absolute inset-0">
                <Loader2 size={48} className="animate-spin mb-4 text-primary" />
                <p className="text-lg font-medium">AI is exploring the concepts...</p>
              </div>
            ) : null}
            {displayNodes.length > 0 ? (
                <ExploreDisplay 
                  ref={displayRef}
                  nodes={displayNodes}
                  onNodeRemove={handleRemoveNode}
                  onViewDetails={handleViewDetails}
                  onBreakDown={handleBreakDown}
                  onSimplify={handleSimplify}
                  // Controls
                  canUndo={canUndo}
                  canRedo={canRedo}
                  onUndo={handleUndo}
                  onRedo={handleRedo}
                  onExpandAll={handleExpandAll}
                  onCollapseAll={handleCollapseAll}
                  expandedNodes={expandedNodes}
                  setExpandedNodes={setExpandedNodes}
                />
            ) : !isProcessing ? (
                <div className="w-full h-full flex items-center justify-center p-4">
                    <div className="text-center text-muted-foreground py-20 flex flex-col items-center justify-center">
                        <div className="border-2 border-dashed border-muted-foreground/50 rounded-xl p-8 text-center">
                            <Network size={40} className="mx-auto mb-4 opacity-50"/>
                            <h3 className="font-semibold">Your mind map appears here.</h3>
                            <p className="text-sm">Generate a map from text above to get started.</p>
                        </div>
                    </div>
                </div>
            ) : null}

            <AnimatePresence>
              {isTaskDetailPanelVisible && (
                <>
                  <motion.div
                      initial={{ opacity: 0 }}
                      animate={{ opacity: 1 }}
                      exit={{ opacity: 0 }}
                      transition={{ duration: 0.2 }}
                      className="absolute inset-0 bg-black/60 backdrop-blur-sm z-40"
                      onClick={() => setIsTaskDetailPanelVisible(false)}
                  />
                    <motion.div
                        initial={{ opacity: 0, scale: 0.95 }}
                        animate={{ opacity: 1, scale: 1 }}
                        exit={{ opacity: 0, scale: 0.95 }}
                        transition={{ duration: 0.2 }}
                        className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[420px] max-w-[90vw] z-50 shadow-2xl"
                    >
                      <TaskDetailDialog
                          isOpen={isTaskDetailPanelVisible}
                          onClose={() => setIsTaskDetailPanelVisible(false)}
                          task={taskForDetailView}
                          onSave={handleSaveTaskDetails}
                      />
                  </motion.div>
                </>
              )}
            </AnimatePresence>
          </div>
      </div>
    </div>
    
    <Dialog open={isFullTextViewerOpen} onOpenChange={setIsFullTextViewerOpen}>
        <DialogContent className="max-w-3xl">
          <DialogHeader>
            <DialogTitle>{isEditingPastedContent ? "Edit" : "View"} Pasted Content</DialogTitle>
             <DialogDescription>
              {isEditingPastedContent ? "Make changes to the attached content." : "The complete original text used to generate this exploration."}
            </DialogDescription>
          </DialogHeader>
          <div className="py-4">
              <Textarea
                  value={isEditingPastedContent ? editedPastedContent : pastedContent}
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
    </>
  );
}
