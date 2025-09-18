// src/components/dashboard/explore-v2/ExploreV2PageContent.tsx
"use client";

import React, { useState, useEffect } from 'react';
import { Loader2, Sparkles, LayoutTemplate, PlusCircle, Briefcase, Info } from 'lucide-react';
import { useToast } from "@/hooks/use-toast";
import { extractTasksFromChat, type ExtractTasksFromChatInput, type ExtractTasksFromChatOutput } from '@/ai/flows/extract-tasks';
import type { CanvasNode } from '@/types/canvas';
import { InteractiveCanvas } from './InteractiveCanvas';
import { Card, CardContent, CardFooter, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Textarea } from '@/components/ui/textarea';
import { Button } from '@/components/ui/button';
import { useCanvasHistory } from '@/contexts/CanvasHistoryContext';
import ProjectSelectionDialog, { type Project } from '@/components/dashboard/chat/ProjectSelectionDialog';
import { useAuth } from '@/contexts/AuthContext';
import { useTasks } from '@/contexts/TaskContext';
import { onUserProjectsSnapshot, addProject as addProjectToFirestore, sanitizeTaskForFirestore } from '@/lib/firebase/firestore';
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";


const CARD_WIDTH = 256;
const CARD_HEIGHT = 120; // Approximate height
const PADDING_X = 60;
const PADDING_Y = 40;

export default function ExploreV2PageContent() {
  const { user } = useAuth();
  const { toast } = useToast();
  const { addHierarchicalTasksToBoard } = useTasks();
  const [projects, setProjects] = useState<Project[]>([]);
  const [isLoadingProjects, setIsLoadingProjects] = useState(true);
  const [isProjectDialogVisible, setIsProjectDialogVisible] = useState(false);
  
  const [inputText, setInputText] = useState('');
  const [isProcessing, setIsProcessing] = useState(false);
  const [canvasTasks, setCanvasTasks] = useState<CanvasNode[]>([]);
  const [isCanvasGenerated, setIsCanvasGenerated] = useState(false);

  const {
    activeCanvasSessionId,
    createNewCanvasSession,
    getActiveCanvasSession,
    updateActiveCanvasSession,
    setActiveCanvasSessionId,
  } = useCanvasHistory();

  const activeSession = getActiveCanvasSession();

  useEffect(() => {
    if (activeSession) {
      setInputText(activeSession.inputText);
      setCanvasTasks(activeSession.nodes);
      setIsCanvasGenerated(activeSession.nodes.length > 0);
    } else {
      setInputText('');
      setCanvasTasks([]);
      setIsCanvasGenerated(false);
    }
  }, [activeSession]);


  useEffect(() => {
    if (user) {
      setIsLoadingProjects(true);
      const unsubscribe = onUserProjectsSnapshot(user.uid, (loadedProjects) => {
        setProjects(loadedProjects);
        setIsLoadingProjects(false);
      });
      return () => unsubscribe();
    } else {
      setProjects([]);
      setIsLoadingProjects(false);
    }
  }, [user]);

  const handleNodesUpdate = (updatedNodes: CanvasNode[]) => {
      setCanvasTasks(updatedNodes);
      if (activeCanvasSessionId) {
          updateActiveCanvasSession({ nodes: updatedNodes });
      }
  }

  const handleExplore = async () => {
    if (inputText.trim() === '') {
      toast({ title: "Input Empty", description: "Please enter some text to explore.", variant: "destructive" });
      return;
    }
    setIsProcessing(true);
    setCanvasTasks([]); 

    try {
      const extractInput: ExtractTasksFromChatInput = { message: inputText, requestedDetailLevel: 'detailed' };
      const result: ExtractTasksFromChatOutput = await extractTasksFromChat(extractInput);
      
      let allNodes: CanvasNode[] = [];
      if (result.tasks && result.tasks.length > 0) {
        const processNode = (node: any, parentId: string | null = null, level: number = 0, siblingIndex: number = 0, parentX: number = 0, parentY: number = 0) => {
            const id = `node-${level}-${siblingIndex}-${Math.random().toString(16).slice(2,8)}`;
            
            const x = level === 0 
                ? 50 + (siblingIndex % 4) * (CARD_WIDTH + PADDING_X)
                : parentX + (siblingIndex - ((node.subtasks?.length || 0) / 2)) * (CARD_WIDTH + PADDING_X * 0.5) ;

            const y = level === 0 
                ? 50 + Math.floor(siblingIndex / 4) * (CARD_HEIGHT + PADDING_Y)
                : parentY + CARD_HEIGHT + PADDING_Y;
            
            const newNode: CanvasNode = {
                id,
                title: node.title,
                description: node.description,
                priority: node.priority || 'medium',
                position: { x, y },
                parentId: parentId,
            };
            allNodes.push(newNode);

            if(node.subtasks) {
                node.subtasks.forEach((subtask: any, index: number) => {
                    processNode(subtask, id, level + 1, index, x, y);
                })
            }
        }
        result.tasks.forEach((task, index) => processNode(task, null, 0, index));

        setCanvasTasks(allNodes);
        setIsCanvasGenerated(true); 
        toast({ title: "Canvas Ready!", description: `${result.tasks.length} primary concepts identified.` });

        if (activeCanvasSessionId) {
            updateActiveCanvasSession({ inputText, nodes: allNodes });
        } else {
            createNewCanvasSession(inputText, allNodes, result.sessionTitle);
        }

      } else {
        setCanvasTasks([]);
        setIsCanvasGenerated(false); 
        toast({ title: "No Concepts Found", description: "The AI didn't identify distinct concepts from your input." });
      }
    } catch (error) {
      console.error("Error exploring concepts:", error);
      toast({ title: "AI Error", description: "Could not explore concepts.", variant: "destructive" });
      setIsCanvasGenerated(false); 
    }
    setIsProcessing(false);
  };
  
  const handleStartNew = () => {
      setActiveCanvasSessionId(null);
  }

  const handleAddNewCard = () => {
    const newCard: CanvasNode = {
      id: `manual-card-${Date.now()}`,
      title: "New Idea",
      description: "Click to edit details...",
      priority: 'medium',
      position: { x: 100, y: 100 }, // Position near origin, user can move it
      parentId: null,
    };
    handleNodesUpdate([...canvasTasks, newCard]);
  };

  const handleOpenProjectDialog = () => {
    if (isLoadingProjects) {
        toast({title: "Loading Projects", description: "Please wait for projects to load.", variant: "default"});
        return;
    }
    if (canvasTasks.length === 0) {
      toast({ title: "No Concepts on Canvas", description: "There are no concepts to add to a project.", variant: "destructive"});
      return;
    }
    // We need to convert CanvasNodes to ExtractedTaskSchema to use the existing logic
    const nodeMap = new Map(canvasTasks.map(n => [n.id, { ...n, subtasks: [] as any[] }]));
    const roots: any[] = [];
    canvasTasks.forEach(node => {
        if(node.parentId && nodeMap.has(node.parentId)) {
            nodeMap.get(node.parentId)?.subtasks.push(nodeMap.get(node.id));
        } else {
            roots.push(nodeMap.get(node.id));
        }
    });

    setIsProjectDialogVisible(true);
  };
  
  const handleConfirmProjectSelection = async (project: Project) => {
     if (!user) {
       toast({ title: "Authentication Error", description: "You must be logged in to add tasks.", variant: "destructive" });
       return;
     }

    const nodeMap = new Map(canvasTasks.map(n => [n.id, { ...n, subtasks: [] as any[] }]));
    const roots: any[] = [];
    canvasTasks.forEach(node => {
        if(node.parentId && nodeMap.has(node.parentId)) {
            nodeMap.get(node.parentId)?.subtasks.push(nodeMap.get(node.id));
        } else {
            roots.push(nodeMap.get(node.id));
        }
    });
   
   const addedTaskIds = await addHierarchicalTasksToBoard(roots, project.id, {});
   
   if (addedTaskIds && addedTaskIds.length > 0) {
     toast({ title: "Canvas Added to Project", description: `Canvas concepts added as tasks to project ${project.name}.` });
   } else {
     toast({ title: "Add Failed", description: "Could not add concepts to the project.", variant: "destructive"});
   }
   setIsProjectDialogVisible(false);
  };

  const handleAddNewProjectInDialog = async (newProjectName: string): Promise<Project | undefined> => {
    if (!user) {
      toast({ title: "Authentication Error", description: "You must be logged in to create projects.", variant: "destructive" });
      return undefined;
    }
    if (!newProjectName.trim()) {
      toast({ title: "Invalid Name", description: "Project name cannot be empty.", variant: "destructive" });
      return undefined;
    }
    try {
      const newProjectId = await addProjectToFirestore(user.uid, { name: newProjectName.trim() });
      const newProject = {id: newProjectId, name: newProjectName.trim(), userId: user.uid, createdAt: Date.now()};
      toast({ title: "Project Created", description: `Project "${newProject.name}" added.` });
      return newProject; 
    } catch (error) {
      console.error("Error creating project:", error);
      toast({ title: "Error Creating Project", description: (error as Error).message || "Could not create project.", variant: "destructive" });
      return undefined;
    }
  };


  return (
    <>
      <div className="flex flex-col h-full space-y-4">
          <div className="flex items-center justify-between flex-shrink-0">
            <div className="flex items-center gap-2">
              <LayoutTemplate className="h-7 w-7 text-primary" />
              <h1 className="text-2xl font-bold font-headline">{getActiveCanvasSession()?.title || "Interactive Canvas"}</h1>
            </div>
            <div className="flex items-center gap-2">
                {isCanvasGenerated && (
                  <>
                    <Button onClick={handleAddNewCard} variant="outline" size="sm">
                        <PlusCircle className="mr-2 h-4 w-4"/> New Card
                    </Button>
                    <Button onClick={handleOpenProjectDialog} variant="default" size="sm" disabled={isLoadingProjects}>
                        {isLoadingProjects ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Briefcase className="mr-2 h-4 w-4" />}
                        Add to Project
                    </Button>
                  </>
                )}
                <Button onClick={handleStartNew} variant="outline" size="sm">
                    <PlusCircle className="mr-2 h-4 w-4"/> New Canvas
                </Button>
            </div>
          </div>

        {!isCanvasGenerated ? (
          <Card className="shadow-lg rounded-xl flex-shrink-0 animate-in fade-in-50 duration-500">
              <CardHeader>
              <CardTitle>Generate Concepts on a Canvas</CardTitle>
              <CardDescription>
                Paste your notes, ideas, or a block of text here. The AI will identify the key concepts and place them on an interactive canvas for you to organize.
              </CardDescription>
              </CardHeader>
              <CardContent>
                <Alert className="border-primary/30 bg-primary/5 mb-4">
                  <Info className="h-4 w-4" />
                  <AlertTitle>Pro Tip: Paste Anywhere!</AlertTitle>
                  <AlertDescription>
                    You can use <kbd className="px-1.5 py-0.5 border rounded bg-muted font-mono text-xs">Ctrl+V</kbd> anywhere in the app to bring up this same functionality and send your ideas to any workspace.
                  </AlertDescription>
                </Alert>
                <Textarea
                    placeholder="Start with a brainstorm, meeting notes, or any block of text..."
                    value={inputText}
                    onChange={(e) => setInputText(e.target.value)}
                    rows={6}
                    className="resize-none"
                    disabled={isProcessing}
                />
              </CardContent>
              <CardFooter>
              <Button onClick={handleExplore} disabled={isProcessing || !inputText.trim()} className="bg-primary hover:bg-primary/90 text-primary-foreground">
                  {isProcessing ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Sparkles className="mr-2 h-4 w-4" />}
                  Generate Canvas
              </Button>
              </CardFooter>
          </Card>
        ) : null}
        
        <div className="flex-grow rounded-lg border bg-muted/20 overflow-hidden relative min-h-0">
          <InteractiveCanvas initialNodes={canvasTasks} onNodesUpdate={handleNodesUpdate} />
        </div>
      </div>
      <ProjectSelectionDialog
          isOpen={isProjectDialogVisible}
          onClose={() => setIsProjectDialogVisible(false)}
          onSelectProject={handleConfirmProjectSelection}
          projects={projects}
          task={null} // Pass null because we are adding the whole canvas
          onProjectCreated={handleAddNewProjectInDialog}
          isLoadingProjects={isLoadingProjects}
        />
    </>
  );
}

    