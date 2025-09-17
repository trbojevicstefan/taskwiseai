// src/components/dashboard/planning/TaskDetailDialog.tsx
"use client";

import React, { useState, useEffect } from 'react';
import type { ExtractedTaskSchema as DisplayTask } from '@/types/chat';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
  DialogClose,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { Calendar } from '@/components/ui/calendar';
import { CalendarIcon, Sparkles, Loader2 } from 'lucide-react';
import { format, parseISO } from 'date-fns';
import { cn } from '@/lib/utils';
import { generateTaskAssistance, type GenerateTaskAssistanceInput, type GenerateTaskAssistanceOutput } from '@/ai/flows/generate-task-assistance-flow';
import { useToast } from "@/hooks/use-toast";
import { ScrollArea } from '@/components/ui/scroll-area';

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
  const [aiAssistanceText, setAiAssistanceText] = useState<string | null>(null);
  const [isGeneratingAssistance, setIsGeneratingAssistance] = useState(false);
  const { toast } = useToast();
  
  useEffect(() => {
    if (task) {
      setTitle(task.title);
      setDescription(task.description || '');
      setPriority(task.priority || 'medium');
      setDueAt(task.dueAt ? (typeof task.dueAt === 'string' ? parseISO(task.dueAt) : new Date(task.dueAt)) : undefined);
      setAiAssistanceText(task.aiAssistanceText || null);
    } else {
      // Reset state when there's no task (e.g., dialog closes)
      setTitle('');
      setDescription('');
      setPriority('medium');
      setDueAt(undefined);
      setAiAssistanceText(null);
    }
  }, [task, isOpen]);

  const handleGenerateAssistance = async () => {
    if (!task) return;
    setIsGeneratingAssistance(true);
    setAiAssistanceText(''); // Clear previous assistance
    toast({ title: "Generating AI Assistance...", description: "Please wait a moment." });
    try {
      const result: GenerateTaskAssistanceOutput = await generateTaskAssistance({
        taskTitle: title,
        taskDescription: description,
      });
      setAiAssistanceText(result.assistanceMarkdown);
      toast({ title: "AI Assistance Ready!", description: "Suggestions are available in the 'AI Assistance' section." });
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
      aiAssistanceText: aiAssistanceText || null, // Ensure we save the new assistance text
    };
    onSave(updatedTask);
    onClose();
  };
  
  if (!isOpen) return null;

  return (
    <Dialog open={isOpen} onOpenChange={onClose}>
      <DialogContent className="sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle>Task Details</DialogTitle>
          <DialogDescription>
            Edit the details of your task or use AI to get help.
          </DialogDescription>
        </DialogHeader>
        <ScrollArea className="max-h-[70vh] p-1">
          <div className="grid gap-4 py-4 pr-4">
            <div className="grid grid-cols-4 items-center gap-4">
              <Label htmlFor="title" className="text-right">
                Title
              </Label>
              <Input
                id="title"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                className="col-span-3"
              />
            </div>
            <div className="grid grid-cols-4 items-start gap-4">
              <Label htmlFor="description" className="text-right pt-2">
                Description
              </Label>
              <Textarea
                id="description"
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                className="col-span-3 min-h-[100px]"
                placeholder="Add a more detailed description..."
              />
            </div>
            <div className="grid grid-cols-4 items-center gap-4">
              <Label htmlFor="priority" className="text-right">
                Priority
              </Label>
              <Select value={priority} onValueChange={(value: DisplayTask['priority']) => setPriority(value)}>
                <SelectTrigger className="col-span-3">
                  <SelectValue placeholder="Select priority" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="low">Low</SelectItem>
                  <SelectItem value="medium">Medium</SelectItem>
                  <SelectItem value="high">High</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div className="grid grid-cols-4 items-center gap-4">
              <Label htmlFor="dueAt" className="text-right">
                Due Date
              </Label>
              <Popover>
                <PopoverTrigger asChild>
                  <Button
                    variant={"outline"}
                    className={cn(
                      "col-span-3 justify-start text-left font-normal",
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
            <div className="grid grid-cols-4 items-start gap-4">
               <div className="text-right pt-2">
                  <Label htmlFor="ai-assistance">
                    AI Assistance
                  </Label>
                  <Button size="sm" variant="ghost" onClick={handleGenerateAssistance} disabled={isGeneratingAssistance} className="mt-2 w-full justify-end">
                    {isGeneratingAssistance ? <Loader2 className="h-4 w-4 animate-spin"/> : <Sparkles className="h-4 w-4"/> }
                  </Button>
               </div>
              <Textarea
                id="ai-assistance"
                value={aiAssistanceText || ""}
                onChange={(e) => setAiAssistanceText(e.target.value)}
                className="col-span-3 min-h-[140px]"
                placeholder="Click the sparkles to generate AI-powered strategies, obstacle analysis, and research pointers for this task."
              />
            </div>
          </div>
        </ScrollArea>
        <DialogFooter>
          <DialogClose asChild>
            <Button type="button" variant="outline">
              Cancel
            </Button>
          </DialogClose>
          <Button type="button" onClick={handleSaveChanges}>
            Save changes
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
