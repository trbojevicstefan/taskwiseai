// src/components/dashboard/explore/ExploreNode.tsx
"use client";

import React, { useState, useEffect, forwardRef, useRef } from 'react';
import type { ExtractedTaskSchema as DisplayTask } from '@/types/chat';
import { cn } from '@/lib/utils';
import { Button } from '@/components/ui/button';
import { Trash2, Edit3, Brain, Zap, ChevronLeft, ChevronRight, MoreVertical, Wand2, Lightbulb, Sparkles, BrainCircuit, X, Type, FileText, Flag, CalendarIcon } from 'lucide-react';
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
import { generateTaskAssistance, type GenerateTaskAssistanceInput, type GenerateTaskAssistanceOutput } from '@/ai/flows/generate-task-assistance-flow';
import { useToast } from "@/hooks/use-toast";
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { Calendar } from '@/components/ui/calendar';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Loader2 } from 'lucide-react';
import { format, parseISO } from 'date-fns';

interface ExploreNodeProps {
  node: DisplayTask;
  position: { x: number; y: number };
  parentPosition: { x: number | null; y: number | null };
  isExpanded: boolean;
  isDetailed: boolean;
  onToggleExpand: () => void;
  onRemove: (nodeId: string) => void;
  onViewDetails: (nodeId: string) => void;
  onSaveDetails: (updatedTask: DisplayTask) => void;
  onBreakDown: (node: DisplayTask) => void;
  onSimplify: (node: DisplayTask) => void;
  level: number;
  isForExport?: boolean;
}

const levelColorClasses = [
    "bg-slate-800/80 border-slate-700/50 hover:bg-slate-700/80 text-slate-100", // Level 0
    "bg-sky-900/80 border-sky-700/60 hover:bg-sky-800/80 text-sky-100",      // Level 1
    "bg-teal-950/80 border-teal-800/60 hover:bg-teal-900/80 text-teal-100",    // Level 2
    "bg-indigo-950/80 border-indigo-800/60 hover:bg-indigo-900/80 text-indigo-100",// Level 3
    "bg-purple-950/80 border-purple-800/60 hover:bg-purple-900/80 text-purple-100",// Level 4
    "bg-pink-950/80 border-pink-800/60 hover:bg-pink-900/80 text-pink-100"      // Level 5+
];

const levelIcons = [
  { icon: Lightbulb, animationClass: '' },
  { icon: Zap, animationClass: 'animate-card-zap' },
  { icon: BrainCircuit, animationClass: 'animate-card-brain' },
  { icon: Sparkles, animationClass: 'animate-card-sparkle' },
  { icon: Wand2, animationClass: 'animate-card-wind' },
];

const DetailFieldWrapper = ({ children }: { children: React.ReactNode }) => (
    <div className="p-4 rounded-lg bg-background/40 border border-border/30 hover:bg-background/60 hover:border-primary/30 transition-all group/field">
        {children}
    </div>
);


const ExploreNode = forwardRef<HTMLDivElement, ExploreNodeProps>(({
    node,
    position,
    parentPosition,
    isExpanded,
    isDetailed,
    onToggleExpand,
    onRemove,
    onViewDetails,
    onSaveDetails,
    onBreakDown,
    onSimplify,
    level,
    isForExport = false,
}, ref) => {
  const [currentPosition, setCurrentPosition] = useState({ x: parentPosition.x ?? position.x, y: parentPosition.y ?? position.y });
  const [currentOpacity, setCurrentOpacity] = useState(isForExport ? 1 : 0);
  
  const { toast } = useToast();

  // Editable state for detailed view
  const [title, setTitle] = useState(node.title);
  const [description, setDescription] = useState(node.description || '');
  const [priority, setPriority] = useState<DisplayTask['priority']>(node.priority || 'medium');
  const [dueAt, setDueAt] = useState<Date | undefined>(node.dueAt ? (typeof node.dueAt === 'string' ? parseISO(node.dueAt) : new Date(node.dueAt)) : undefined);
  const [aiAssistanceText, setAiAssistanceText] = useState<string | null>(node.aiAssistanceText || null);
  const [isGeneratingAssistance, setIsGeneratingAssistance] = useState(false);

  useEffect(() => {
    setTitle(node.title);
    setDescription(node.description || '');
    setPriority(node.priority || 'medium');
    setDueAt(node.dueAt ? (typeof node.dueAt === 'string' ? parseISO(node.dueAt) : new Date(node.dueAt)) : undefined);
    setAiAssistanceText(node.aiAssistanceText || null);
  }, [node, isDetailed]);

  const handleSaveChanges = () => {
    const updatedTask: DisplayTask = {
      ...node,
      title,
      description,
      priority,
      dueAt: dueAt ? dueAt.toISOString() : null,
      aiAssistanceText,
    };
    onSaveDetails(updatedTask);
  };

  const handleGenerateAssistance = async () => {
    setIsGeneratingAssistance(true);
    setAiAssistanceText('');
    toast({ title: "AI Solving Task...", description: "The AI is formulating a solution..." });
    try {
      const input: GenerateTaskAssistanceInput = {
        taskTitle: title,
        taskDescription: description,
      };
      const result: GenerateTaskAssistanceOutput = await generateTaskAssistance(input);
      setAiAssistanceText(result.assistanceMarkdown);
      toast({ title: "AI Assistance Ready!", description: "Suggestions are available in the 'AI Tools' section." });
    } catch (error) {
      console.error("Error generating task assistance:", error);
      setAiAssistanceText("Failed to get assistance. Please try again.");
      toast({ title: "AI Error", description: "Could not get task assistance.", variant: "destructive" });
    } finally {
      setIsGeneratingAssistance(false);
    }
  };


  useEffect(() => {
    if (isForExport) {
        setCurrentPosition(position);
        return;
    }
    const timer = setTimeout(() => {
        setCurrentPosition(position);
        setCurrentOpacity(1);
    }, 50); 
    return () => clearTimeout(timer);
  }, [position, isForExport]);


  const handleSimplifyClick = () => {
    setCurrentOpacity(0);
    setTimeout(() => {
        onSimplify(node);
    }, 300);
  };

  const handleBreakDownClick = () => {
    if (!isExpanded) {
        onToggleExpand();
    }
    onBreakDown(node);
  }

  const hasSubtasks = node.subtasks && node.subtasks.length > 0;
  const colorClass = levelColorClasses[Math.min(level, levelColorClasses.length - 1)];

  const { icon: IconComponent, animationClass } = levelIcons[level % levelIcons.length];

  const dynamicStyle: React.CSSProperties = isForExport ? {
    position: 'absolute',
    left: position.x,
    top: position.y,
    width: isDetailed ? '420px' : '256px',
    opacity: 1,
  } : {
    position: 'absolute',
    transform: `translate(${currentPosition.x}px, ${currentPosition.y}px)`,
    opacity: currentOpacity,
    transition: 'transform 0.5s cubic-bezier(0.25, 1, 0.5, 1), opacity 0.3s ease-out, width 0.3s ease-out, height 0.3s ease-out',
    width: isDetailed ? '420px' : '256px',
  };

  const renderCollapsedView = () => (
    <div
      className={cn(
        "relative flex items-center min-h-11 rounded-md border shadow-md transition-all duration-200 overflow-hidden",
        "group-hover/node:shadow-xl",
        colorClass,
        isExpanded && animationClass
      )}
    >
      <div
          className="flex-1 min-w-0 text-sm font-semibold px-3 py-2 cursor-pointer h-full flex items-center"
          onClick={() => onViewDetails(node.id)}
          title={node.title}
      >
         {node.title}
      </div>
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button variant="ghost" size="icon" className="h-7 w-7 mr-1.5 opacity-60 group-hover/node:opacity-100 flex-shrink-0">
            <MoreVertical size={14} />
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end" side="bottom">
          <DropdownMenuItem onClick={() => onViewDetails(node.id)}>
            <Edit3 size={14} className="mr-2" /> Expand Details
          </DropdownMenuItem>
           <DropdownMenuSub>
              <DropdownMenuSubTrigger>
                  <Wand2 size={14} className="mr-2" />
                  <span>AI Actions</span>
              </DropdownMenuSubTrigger>
              <DropdownMenuPortal>
                  <DropdownMenuSubContent>
                      <DropdownMenuItem onClick={handleBreakDownClick}>
                          <Brain size={14} className="mr-2" /> AI Break Down
                      </DropdownMenuItem>
                      <DropdownMenuItem onClick={handleSimplifyClick}>
                          <Zap size={14} className="mr-2" /> AI Simplify
                      </DropdownMenuItem>
                  </DropdownMenuSubContent>
              </DropdownMenuPortal>
          </DropdownMenuSub>
          <DropdownMenuSeparator />
           <DropdownMenuItem onClick={() => onRemove(node.id)} className="text-destructive focus:text-destructive">
             <Trash2 size={14} className="mr-2" /> Remove Node
           </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
    </div>
  );

  const renderDetailedView = () => (
    <div className={cn("h-full w-full flex flex-col bg-muted/30 overflow-hidden border rounded-xl border-border/20 backdrop-blur-sm", colorClass)}>
        <div className="p-4 border-b border-border/20 flex justify-between items-center flex-shrink-0 bg-background/30">
            <div className="flex items-center gap-2">
                <h2 className="text-md font-semibold font-headline truncate" title={title}>{title}</h2>
            </div>
            <Button variant="ghost" size="icon" onClick={() => onViewDetails(node.id)} className="rounded-full h-7 w-7">
                <X className="h-4 w-4" />
            </Button>
        </div>
        
        <ScrollArea className="flex-1">
          <div className="p-4 space-y-4">
             <DetailFieldWrapper>
                <Label htmlFor="task-title" className="flex items-center text-sm font-medium text-muted-foreground group-hover/field:text-primary transition-colors">
                    <Type className="mr-2 h-4 w-4 transition-transform group-hover/field:scale-110"/>
                    Title
                </Label>
                <Input
                  id="task-title"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  className="mt-1 bg-transparent border-border/50 hover:border-primary/50 focus:border-primary focus:ring-primary/20 transition-all"
                />
            </DetailFieldWrapper>
          
            <DetailFieldWrapper>
                <Label htmlFor="task-description" className="flex items-center text-sm font-medium text-muted-foreground group-hover/field:text-primary transition-colors">
                    <FileText className="mr-2 h-4 w-4 transition-transform group-hover/field:scale-110"/>
                    Description
                </Label>
                <Textarea
                  id="task-description"
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  className="mt-1 min-h-[100px] bg-transparent border-border/50 hover:border-primary/50 focus:border-primary focus:ring-primary/20 transition-all"
                  placeholder="Add a more detailed description..."
                />
            </DetailFieldWrapper>

            <div className="grid grid-cols-2 gap-4">
              <DetailFieldWrapper>
                <Label htmlFor="task-priority" className="flex items-center text-sm font-medium text-muted-foreground group-hover/field:text-primary transition-colors">
                    <Flag className="mr-2 h-4 w-4 transition-transform group-hover/field:scale-110"/>
                    Priority
                </Label>
                <Select value={priority} onValueChange={(value: DisplayTask['priority']) => setPriority(value)}>
                  <SelectTrigger id="task-priority" className="mt-1 w-full bg-transparent border-border/50 hover:border-primary/50 focus:ring-primary/20 transition-all">
                    <SelectValue placeholder="Select priority" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="low">Low</SelectItem>
                    <SelectItem value="medium">Medium</SelectItem>
                    <SelectItem value="high">High</SelectItem>
                  </SelectContent>
                </Select>
              </DetailFieldWrapper>
              <DetailFieldWrapper>
                <Label htmlFor="task-dueAt" className="flex items-center text-sm font-medium text-muted-foreground group-hover/field:text-primary transition-colors">
                    <CalendarIcon className="mr-2 h-4 w-4 transition-transform group-hover/field:scale-110"/>
                    Due Date
                </Label>
                <Popover>
                  <PopoverTrigger asChild>
                    <Button
                      variant="outline"
                      className={cn(
                        "w-full justify-start text-left font-normal mt-1 bg-transparent border-border/50 hover:border-primary/50",
                        !dueAt && "text-muted-foreground"
                      )}
                    >
                      {dueAt ? format(dueAt, "PPP") : <span>Pick a date</span>}
                    </Button>
                  </PopoverTrigger>
                  <PopoverContent className="w-auto p-0">
                    <Calendar
                      mode="single"
                      selected={dueAt}
                      onSelect={setDueAt}
                      initialFocus
                    />
                  </PopoverContent>
                </Popover>
              </DetailFieldWrapper>
            </div>
          
            <DetailFieldWrapper>
               <div className="flex justify-between items-center mb-2">
                    <Label htmlFor="task-ai-assistance" className="flex items-center text-sm font-medium text-muted-foreground group-hover/field:text-primary transition-colors">
                        <BrainCircuit className="mr-2 h-4 w-4 transition-transform group-hover/field:scale-110"/>
                        AI Tools
                    </Label>
                    <Button variant="outline" size="sm" onClick={handleGenerateAssistance} disabled={isGeneratingAssistance} className="bg-background/40 border-border/50">
                        {isGeneratingAssistance ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Sparkles className="mr-2 h-4 w-4" />}
                        Generate Assistance
                    </Button>
                </div>
                <Textarea
                  id="task-ai-assistance"
                  value={aiAssistanceText || ""}
                  onChange={(e) => setAiAssistanceText(e.target.value)}
                  className="mt-1 min-h-[140px] bg-transparent border-border/50"
                  placeholder="AI-generated task assistance, obstacles, and strategies will appear here..."
                />
              </DetailFieldWrapper>
          </div>
        </ScrollArea>
        
        <div className="p-3 border-t border-border/20 grid grid-cols-1 gap-2 flex-shrink-0">
           <Button
             type="button"
             variant="destructive"
             onClick={handleGenerateAssistance}
             disabled={isGeneratingAssistance}
             className="w-full text-lg h-12 font-bold bg-gradient-to-br from-green-500/80 to-teal-600/80 border-t-2 border-green-300/50 border-x-2 border-green-400/20 text-white shadow-lg shadow-green-500/10 hover:shadow-green-400/20 hover:from-green-500 hover:to-teal-600 gem-button"
           >
             {isGeneratingAssistance ? <Loader2 className="mr-2 h-5 w-5 animate-spin"/> : <Wand2 className="mr-2 h-5 w-5"/>}
            AI Solve Task
          </Button>
          <Button
             type="button"
             onClick={handleSaveChanges}
             className="w-full text-lg h-12 font-bold bg-gradient-to-br from-blue-600/80 to-indigo-700/80 border-t-2 border-blue-300/50 border-x-2 border-blue-400/20 text-white shadow-lg shadow-blue-500/10 hover:shadow-blue-400/20 hover:from-blue-600 hover:to-indigo-700 gem-button"
          >
            Save Changes
          </Button>
        </div>
    </div>
  );


  return (
    <div
      ref={ref}
      style={dynamicStyle}
      className="absolute group/node z-10"
    >
      <div className="relative w-full h-full">
        {isDetailed ? renderDetailedView() : renderCollapsedView()}

        {hasSubtasks && !isDetailed && (
            <button
                onClick={onToggleExpand}
                className="absolute left-[-28px] top-1/2 -translate-y-1/2 h-6 w-6 flex items-center justify-center rounded-full bg-muted hover:bg-accent border text-muted-foreground hover:text-accent-foreground z-10 opacity-0 group-hover/node:opacity-100 transition-opacity"
                aria-label={isExpanded ? "Collapse node" : "Expand node"}
            >
                {isExpanded ? <ChevronLeft size={16} /> : <ChevronRight size={16} />}
            </button>
        )}
      </div>
    </div>
  );
});
ExploreNode.displayName = "ExploreNode";

export default ExploreNode;
