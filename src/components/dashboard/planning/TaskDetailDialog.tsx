
// src/components/dashboard/planning/TaskDetailDialog.tsx
"use client";

import React, { useState, useEffect } from 'react';
import type { ExtractedTaskSchema as DisplayTask } from '@/types/chat';
import { generateResearchBrief, type GenerateResearchBriefInput, type GenerateResearchBriefOutput } from '@/ai/flows/generate-research-brief-flow';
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
import { CalendarIcon, Sparkles, Loader2, Wand2, X } from 'lucide-react';
import { format, parseISO } from 'date-fns';
import { cn } from '@/lib/utils';
import { useToast } from "@/hooks/use-toast";

interface TaskDetailDialogProps {
  isOpen: boolean;
  onClose: () => void;
  task: DisplayTask | null;
  onSave: (updatedTask: DisplayTask) => void;
}

export default function TaskDetailDialog({ isOpen, onClose, task, onSave }: TaskDetailDialogProps) {
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [priority, setPriority] = useState<DisplayTask['priority']>('medium');
  const [dueAt, setDueAt] = useState<Date | undefined>(undefined);
  const [researchBrief, setResearchBrief] = useState<string | null>(null);
  const [isGeneratingBrief, setIsGeneratingBrief] = useState(false);
  const [aiAssistanceText, setAiAssistanceText] = useState<string | null>(null);
  const [isGeneratingAssistance, setIsGeneratingAssistance] = useState(false);
  const { toast } = useToast();

  useEffect(() => {
    if (task) {
      setTitle(task.title);
      setDescription(task.description || '');
      setPriority(task.priority || 'medium');
      setDueAt(task.dueAt ? (typeof task.dueAt === 'string' ? parseISO(task.dueAt) : new Date(task.dueAt)) : undefined);
      setResearchBrief(task.researchBrief || null);
      setAiAssistanceText(task.aiAssistanceText || null);
    } else {
      // Reset state when there's no task
      setTitle('');
      setDescription('');
      setPriority('medium');
      setDueAt(undefined);
      setResearchBrief(null);
      setAiAssistanceText(null);
    }
  }, [task]);

  const handleGenerateBrief = async () => {
    if (!task) return;
    setIsGeneratingBrief(true);
    setResearchBrief('');
    toast({ title: "Generating Research Brief...", description: "The AI is working on it." });
    try {
      const input: GenerateResearchBriefInput = {
        taskTitle: title,
        taskDescription: description,
      };
      const result: GenerateResearchBriefOutput = await generateResearchBrief(input);
      setResearchBrief(result.researchBrief);
      toast({ title: "Research Brief Generated!", description: "The brief has been added below." });
    } catch (error) {
      console.error("Error generating research brief:", error);
      setResearchBrief("Failed to generate brief. Please try again.");
      toast({ title: "AI Error", description: "Could not generate research brief.", variant: "destructive" });
    } finally {
      setIsGeneratingBrief(false);
    }
  };

  const handleGenerateAssistance = async () => {
    if (!task) return;
    setIsGeneratingAssistance(true);
    setAiAssistanceText('');
    toast({ title: "AI Solving Task...", description: "This will use 1 Task Credit. The AI is formulating a solution..." });
    try {
      const input: GenerateTaskAssistanceInput = {
        taskTitle: title,
        taskDescription: description,
      };
      const result: GenerateTaskAssistanceOutput = await generateTaskAssistance(input);
      setAiAssistanceText(result.assistanceMarkdown);
      toast({ title: "AI Assistance Ready!", description: "Suggestions are available in the 'AI Task Assistance' section." });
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
      researchBrief: researchBrief || null,
      aiAssistanceText: aiAssistanceText || null,
    };
    onSave(updatedTask);
  };


  if (!isOpen || !task) return null;

  return (
    <div className="h-full w-full flex flex-col bg-card/70 backdrop-blur-sm">
        <div className="p-6 border-b flex justify-between items-center flex-shrink-0">
            <div>
                <h2 className="text-xl font-semibold font-headline">Task Details</h2>
                <p className="text-sm text-muted-foreground">View, edit, and enhance your task with AI-powered tools.</p>
            </div>
            <Button variant="ghost" size="icon" onClick={onClose} className="rounded-full hover:bg-muted/50">
                <X className="h-4 w-4" />
            </Button>
        </div>
        
        <ScrollArea className="flex-1">
          <div className="p-6 space-y-6">
            
            {/* Core Details */}
            <div className="space-y-4">
              <div>
                <Label htmlFor="task-title" className="text-sm font-medium text-muted-foreground">Title</Label>
                <Input
                  id="task-title"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  className="mt-1 bg-background/50 border-border/50 hover:border-primary/50 focus:border-primary focus:ring-primary/20 transition-all"
                />
              </div>
              <div>
                <Label htmlFor="task-description" className="text-sm font-medium text-muted-foreground">Description</Label>
                <Textarea
                  id="task-description"
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  className="mt-1 min-h-[100px] bg-background/50 border-border/50 hover:border-primary/50 focus:border-primary focus:ring-primary/20 transition-all"
                  placeholder="Add a more detailed description..."
                />
              </div>
            </div>

            {/* Metadata Grid */}
            <div className="grid grid-cols-2 gap-4">
              <div className="p-4 rounded-lg bg-background/40 border border-border/30">
                <Label htmlFor="task-priority" className="text-sm font-medium text-muted-foreground">Priority</Label>
                <Select value={priority} onValueChange={(value: DisplayTask['priority']) => setPriority(value)}>
                  <SelectTrigger id="task-priority" className="mt-1 w-full bg-background border-border/50 hover:border-primary/50 focus:ring-primary/20 transition-all">
                    <SelectValue placeholder="Select priority" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="low">Low</SelectItem>
                    <SelectItem value="medium">Medium</SelectItem>
                    <SelectItem value="high">High</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div className="p-4 rounded-lg bg-background/40 border border-border/30">
                <Label htmlFor="task-dueAt" className="text-sm font-medium text-muted-foreground">Due Date</Label>
                <Popover>
                  <PopoverTrigger asChild>
                    <Button
                      variant="outline"
                      className={cn(
                        "w-full justify-start text-left font-normal mt-1 bg-background border-border/50 hover:border-primary/50",
                        !dueAt && "text-muted-foreground"
                      )}
                    >
                      <CalendarIcon className="mr-2 h-4 w-4" />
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
              </div>
            </div>
          
            {/* AI Tools Section */}
            <div className="space-y-6">
              <div className="border-t border-border/30 pt-6">
                 <div className="flex justify-between items-center mb-2">
                    <Label htmlFor="task-research-brief" className="text-sm font-medium text-muted-foreground">AI Research Brief</Label>
                    <Button variant="outline" size="sm" onClick={handleGenerateBrief} disabled={isGeneratingBrief || isGeneratingAssistance} className="bg-background/80">
                        {isGeneratingBrief ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Sparkles className="mr-2 h-4 w-4" />}
                        Generate Brief
                    </Button>
                </div>
                <Textarea
                  id="task-research-brief"
                  value={researchBrief || ""}
                  onChange={(e) => setResearchBrief(e.target.value)}
                  className="mt-1 min-h-[140px] bg-background/50 border-border/30"
                  placeholder="AI-generated research brief will appear here..."
                />
              </div>
               <div>
                <div className="flex justify-between items-center mb-2">
                    <Label htmlFor="task-ai-assistance" className="text-sm font-medium text-muted-foreground">AI Task Assistance</Label>
                    <Button variant="outline" size="sm" onClick={handleGenerateAssistance} disabled={isGeneratingAssistance || isGeneratingBrief} className="bg-background/80">
                        {isGeneratingAssistance ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Wand2 className="mr-2 h-4 w-4" />}
                        Get Assistance
                    </Button>
                </div>
                <Textarea
                  id="task-ai-assistance"
                  value={aiAssistanceText || ""}
                  onChange={(e) => setAiAssistanceText(e.target.value)}
                  className="mt-1 min-h-[140px] bg-background/50 border-border/30"
                  placeholder="AI-generated task assistance, obstacles, and strategies will appear here..."
                />
              </div>
            </div>
          </div>
        </ScrollArea>
        
        <div className="p-4 border-t bg-card/80 flex justify-end gap-2 flex-shrink-0">
          <Button type="button" variant="destructive" onClick={handleGenerateAssistance} disabled={isGeneratingAssistance || isGeneratingBrief}>
             {isGeneratingAssistance ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Wand2 className="mr-2 h-4 w-4" />}
            AI Solve Task
          </Button>
          <Button type="button" onClick={handleSaveChanges} className="bg-primary hover:bg-primary/90 text-primary-foreground">Save Changes</Button>
        </div>
    </div>
  );
}
