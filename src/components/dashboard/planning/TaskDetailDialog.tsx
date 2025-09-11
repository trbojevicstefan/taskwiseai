// src/components/dashboard/planning/TaskDetailDialog.tsx
"use client";

import React, { useState, useEffect } from 'react';
import type { ExtractedTaskSchema as DisplayTask } from '@/types/chat';
import { generateResearchBrief, type GenerateResearchBriefInput, type GenerateResearchBriefOutput } from '@/ai/flows/generate-research-brief-flow';
import { generateTaskAssistance, type GenerateTaskAssistanceInput, type GenerateTaskAssistanceOutput } from '@/ai/flows/generate-task-assistance-flow';
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
  SheetDescription,
  SheetFooter,
  SheetClose,
} from "@/components/ui/sheet";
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
    toast({ title: "Getting AI Assistance...", description: "The AI is thinking..." });
    try {
      const input: GenerateTaskAssistanceInput = {
        taskTitle: title,
        taskDescription: description,
      };
      const result: GenerateTaskAssistanceOutput = await generateTaskAssistance(input);
      setAiAssistanceText(result.assistanceMarkdown);
      toast({ title: "AI Assistance Ready!", description: "Suggestions are available below." });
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
      dueAt: dueAt ? dueAt.toISOString() : null, // Ensure null is used for empty dates
      researchBrief: researchBrief || null,
      aiAssistanceText: aiAssistanceText || null,
    };
    onSave(updatedTask);
  };

  const handleDialogClose = () => {
    onClose();
  };


  if (!task) return null;

  return (
    <Sheet open={isOpen} onOpenChange={(open) => { if (!open) handleDialogClose(); }}>
      <SheetContent className="w-full sm:max-w-3xl flex flex-col p-0">
        <SheetHeader className="p-6 border-b">
          <SheetTitle className="text-2xl font-headline">Task Details</SheetTitle>
          <SheetDescription>
            View, edit, and enhance your task with AI-powered tools.
          </SheetDescription>
        </SheetHeader>
        
        <ScrollArea className="flex-1">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-8 p-6">
            {/* Left Column for Core Details */}
            <div className="md:col-span-2 space-y-6">
              <div>
                <Label htmlFor="task-title" className="text-base font-semibold">Title</Label>
                <Input
                  id="task-title"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  className="mt-1 text-lg h-12"
                />
              </div>
              <div>
                <Label htmlFor="task-description" className="text-base font-semibold">Description</Label>
                <Textarea
                  id="task-description"
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  className="mt-1 min-h-[150px] text-base"
                  placeholder="Add a more detailed description..."
                />
              </div>
            </div>

            {/* Right Column for Metadata and Actions */}
            <div className="md:col-span-1 space-y-6">
              <div className="p-4 rounded-lg bg-muted/50 border space-y-4">
                  <div>
                    <Label htmlFor="task-priority" className="font-semibold">Priority</Label>
                    <Select value={priority} onValueChange={(value: DisplayTask['priority']) => setPriority(value)}>
                      <SelectTrigger id="task-priority" className="mt-1">
                        <SelectValue placeholder="Select priority" />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="low">Low</SelectItem>
                        <SelectItem value="medium">Medium</SelectItem>
                        <SelectItem value="high">High</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                  <div>
                    <Label htmlFor="task-dueAt" className="font-semibold">Due Date</Label>
                    <Popover>
                      <PopoverTrigger asChild>
                        <Button
                          variant="outline"
                          className={cn(
                            "w-full justify-start text-left font-normal mt-1",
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
            </div>
          </div>
          
          {/* AI Tools Section */}
          <div className="px-6 pb-6 space-y-6">
            <div className="border-t pt-6">
               <div className="flex justify-between items-center mb-2">
                  <Label htmlFor="task-research-brief" className="text-base font-semibold">AI Research Brief</Label>
                  <Button variant="outline" size="sm" onClick={handleGenerateBrief} disabled={isGeneratingBrief || isGeneratingAssistance}>
                      {isGeneratingBrief ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Sparkles className="mr-2 h-4 w-4" />}
                      Generate Brief
                  </Button>
              </div>
              <Textarea
                id="task-research-brief"
                value={researchBrief || ""}
                onChange={(e) => setResearchBrief(e.target.value)}
                className="mt-1 min-h-[150px] bg-muted/30"
                placeholder="AI-generated research brief will appear here..."
              />
            </div>
             <div>
              <div className="flex justify-between items-center mb-2">
                  <Label htmlFor="task-ai-assistance" className="text-base font-semibold">AI Task Assistance</Label>
                  <Button variant="outline" size="sm" onClick={handleGenerateAssistance} disabled={isGeneratingAssistance || isGeneratingBrief}>
                      {isGeneratingAssistance ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Wand2 className="mr-2 h-4 w-4" />}
                      Get Assistance
                  </Button>
              </div>
              <Textarea
                id="task-ai-assistance"
                value={aiAssistanceText || ""}
                onChange={(e) => setAiAssistanceText(e.target.value)}
                className="mt-1 min-h-[150px] bg-muted/30"
                placeholder="AI-generated task assistance, obstacles, and strategies will appear here..."
              />
            </div>
          </div>

        </ScrollArea>
        
        <SheetFooter className="p-6 border-t bg-background">
          <SheetClose asChild>
            <Button type="button" variant="outline" onClick={handleDialogClose}>Cancel</Button>
          </SheetClose>
          <Button type="button" onClick={handleSaveChanges}>Save Changes</Button>
        </SheetFooter>
         <SheetClose asChild>
          <button className="absolute right-4 top-4 rounded-sm opacity-70 ring-offset-background transition-opacity hover:opacity-100 focus:outline-none focus:ring-2 focus:ring-ring focus:ring-offset-2 disabled:pointer-events-none data-[state=open]:bg-accent data-[state=open]:text-muted-foreground">
            <X className="h-5 w-5" />
            <span className="sr-only">Close</span>
          </button>
        </SheetClose>
      </SheetContent>
    </Sheet>
  );
}
