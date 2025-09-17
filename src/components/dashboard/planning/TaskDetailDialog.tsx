// src/components/dashboard/planning/TaskDetailDialog.tsx
"use client";

import React, { useState, useEffect, useRef } from 'react';
import type { ExtractedTaskSchema as DisplayTask } from '@/types/chat';
import { generateTaskAssistance, type GenerateTaskAssistanceInput, type GenerateTaskAssistanceOutput } from '@/ai/flows/generate-task-assistance-flow';
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Calendar } from '@/components/ui/calendar';
import { CalendarIcon, Sparkles, Loader2, Wand2, X, FileText, Type, ShieldCheck, Flag, GripVertical } from 'lucide-react';
import { format, parseISO } from 'date-fns';
import { cn } from '@/lib/utils';
import { useToast } from "@/hooks/use-toast";
import { Resizable, type ResizableProps } from 'react-resizable';
import Draggable, { type DraggableData, type DraggableEvent } from 'react-draggable';

interface TaskDetailDialogProps {
  isOpen: boolean;
  onClose: () => void;
  task: DisplayTask | null;
  onSave: (updatedTask: DisplayTask) => void;
}

const DetailFieldWrapper = ({ children }: { children: React.ReactNode }) => (
    <div className="p-4 rounded-lg bg-background/40 border border-border/30 hover:bg-background/60 hover:border-primary/30 transition-all group/field">
        {children}
    </div>
);


export default function TaskDetailDialog({ isOpen, onClose, task, onSave }: TaskDetailDialogProps) {
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [priority, setPriority] = useState<DisplayTask['priority']>('medium');
  const [dueAt, setDueAt] = useState<Date | undefined>(undefined);
  const [aiAssistanceText, setAiAssistanceText] = useState<string | null>(null);
  const [isGeneratingAssistance, setIsGeneratingAssistance] = useState(false);
  const { toast } = useToast();

  const [panelSize, setPanelSize] = useState({ width: 400, height: 600 });
  const [position, setPosition] = useState({ x: 50, y: 50 });
  const [isDragging, setIsDragging] = useState(false);
  const nodeRef = useRef(null);


  useEffect(() => {
    if (task) {
      setTitle(task.title);
      setDescription(task.description || '');
      setPriority(task.priority || 'medium');
      setDueAt(task.dueAt ? (typeof task.dueAt === 'string' ? parseISO(task.dueAt) : new Date(task.dueAt)) : undefined);
      setAiAssistanceText(task.aiAssistanceText || null);
    } else {
      setTitle('');
      setDescription('');
      setPriority('medium');
      setDueAt(undefined);
      setAiAssistanceText(null);
    }
  }, [task]);

  const handleGenerateAssistance = async () => {
    if (!task) return;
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


  const handleSaveChanges = () => {
    if (!task) return;
    const updatedTask: DisplayTask = {
      ...task,
      title,
      description,
      priority,
      dueAt: dueAt ? dueAt.toISOString() : null,
      researchBrief: task.researchBrief,
      aiAssistanceText: aiAssistanceText || null,
    };
    onSave(updatedTask);
  };
  
  const onResize: ResizableProps['onResize'] = (event, { size }) => {
    setPanelSize({ width: size.width, height: size.height });
  };
  
  const onDragStart = () => setIsDragging(true);
  const onDragStop = (e: DraggableEvent, data: DraggableData) => {
    setPosition({ x: data.x, y: data.y });
    setIsDragging(false);
  };


  if (!isOpen || !task) return null;

  return (
    <Draggable
      handle=".drag-handle"
      position={position}
      onStart={onDragStart}
      onStop={onDragStop}
      bounds="parent"
      nodeRef={nodeRef}
    >
        <Resizable
            width={panelSize.width}
            height={panelSize.height}
            onResize={onResize}
            minConstraints={[350, 400]}
            maxConstraints={[800, 800]}
            resizeHandles={['se']}
        >
            <div 
                ref={nodeRef}
                className="h-full w-full flex flex-col bg-black/30 backdrop-blur-md border border-white/10 rounded-lg shadow-2xl overflow-hidden"
                style={{ width: panelSize.width, height: panelSize.height }}
            >
                <div className="drag-handle p-2 border-b border-white/10 flex justify-between items-center flex-shrink-0 cursor-move bg-black/20">
                    <div className="flex items-center gap-2">
                        <GripVertical className="h-5 w-5 text-muted-foreground" />
                        <h2 className="text-md font-semibold font-headline truncate" title={title}>{title}</h2>
                    </div>
                    <Button variant="ghost" size="icon" onClick={onClose} className="rounded-full h-7 w-7 hover:bg-white/10">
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
                          className="mt-1 bg-black/20 border-white/20 hover:border-primary/50 focus:border-primary focus:ring-primary/20 transition-all"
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
                          className="mt-1 min-h-[100px] bg-black/20 border-white/20 hover:border-primary/50 focus:border-primary focus:ring-primary/20 transition-all"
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
                          <SelectTrigger id="task-priority" className="mt-1 w-full bg-black/20 border-white/20 hover:border-primary/50 focus:ring-primary/20 transition-all">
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
                                "w-full justify-start text-left font-normal mt-1 bg-black/20 border-white/20 hover:border-primary/50",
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
                                <ShieldCheck className="mr-2 h-4 w-4 transition-transform group-hover/field:scale-110"/>
                                AI Tools
                            </Label>
                            <Button variant="outline" size="sm" onClick={handleGenerateAssistance} disabled={isGeneratingAssistance} className="bg-black/40 border-white/20">
                                {isGeneratingAssistance ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Sparkles className="mr-2 h-4 w-4" />}
                                Generate Assistance
                            </Button>
                        </div>
                        <Textarea
                          id="task-ai-assistance"
                          value={aiAssistanceText || ""}
                          onChange={(e) => setAiAssistanceText(e.target.value)}
                          className="mt-1 min-h-[140px] bg-black/20 border-white/30"
                          placeholder="AI-generated task assistance, obstacles, and strategies will appear here..."
                        />
                      </DetailFieldWrapper>
                  </div>
                </ScrollArea>
                
                <div className="p-3 border-t border-white/10 bg-black/20 grid grid-cols-1 gap-2 flex-shrink-0">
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
        </Resizable>
    </Draggable>
  );
}
