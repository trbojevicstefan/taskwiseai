// src/components/dashboard/planning/HierarchicalTaskItem.tsx
"use client";

import React, { useState } from 'react';
import type { ExtractedTaskSchema as DisplayTask } from '@/types/chat';
import { cn } from '@/lib/utils';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { ChevronDown, ChevronUp, Brain, Edit3, MoreVertical, Loader2, Trash2, Zap as SimplifyIcon } from 'lucide-react'; // Added Trash2, SimplifyIcon
import { Badge } from '@/components/ui/badge';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
  DropdownMenuSeparator,
} from "@/components/ui/dropdown-menu";

interface HierarchicalTaskItemProps {
  task: DisplayTask;
  level?: number;
  isSelected: boolean;
  isIndeterminate: boolean;
  onToggleSelection: (taskId: string, isSelected: boolean) => void;
  currentSelectedIds: Set<string>;
  allDisplayTasks: DisplayTask[];
  onBreakDown: (task: DisplayTask) => void;
  onViewDetails: (task: DisplayTask) => void;
  onDeleteTask: (task: DisplayTask) => void; // Added
  onSimplifyTask: (task: DisplayTask) => void; // Added
  getCheckboxState: (task: DisplayTask, currentSelectedIds: Set<string>, allDisplayTasks: DisplayTask[]) => 'checked' | 'unchecked' | 'indeterminate';
  isProcessingSubtasksGlobal: boolean; 
  taskForSubtaskGenerationId: string | null; 
}

const HierarchicalTaskItem: React.FC<HierarchicalTaskItemProps> = ({
  task,
  level = 0,
  isSelected,
  isIndeterminate,
  onToggleSelection,
  currentSelectedIds,
  allDisplayTasks,
  onBreakDown,
  onViewDetails,
  onDeleteTask, // Added
  onSimplifyTask, // Added
  getCheckboxState,
  isProcessingSubtasksGlobal,
  taskForSubtaskGenerationId,
}) => {
  const [isExpanded, setIsExpanded] = useState(true);
  const hasSubtasks = task.subtasks && task.subtasks.length > 0;
  const isCurrentlyBeingProcessed = task.id === taskForSubtaskGenerationId && isProcessingSubtasksGlobal;

  return (
    <div className={cn("py-1.5", level > 0 && "ml-4 pl-3 border-l border-border/20")}>
      <div className="flex items-center group">
        <Checkbox
          id={`plan-task-select-${task.id}`}
          checked={isIndeterminate ? 'indeterminate' : isSelected}
          onCheckedChange={(checked) => onToggleSelection(task.id, checked as boolean)}
          className="mr-2 shrink-0 border-primary data-[state=checked]:bg-primary data-[state=checked]:text-primary-foreground data-[state=indeterminate]:bg-primary/50 data-[state=indeterminate]:text-primary-foreground"
          aria-label={`Select task ${task.title}`}
          disabled={isProcessingSubtasksGlobal}
        />
        {hasSubtasks && (
          <Button variant="ghost" size="icon" className="h-6 w-6 mr-1 shrink-0" onClick={() => setIsExpanded(!isExpanded)}>
            {isExpanded ? <ChevronDown size={14} /> : <ChevronUp size={14} />}
          </Button>
        )}
        {!hasSubtasks && <div className="w-6 h-6 mr-1 shrink-0" />}
        
        <span 
          className={cn("text-sm truncate cursor-pointer hover:underline flex-grow", level === 0 ? "font-semibold text-foreground" : "font-normal text-muted-foreground")} 
          onClick={() => onViewDetails(task)}
        >
          {task.title}
        </span>
        
        <Badge
            variant={task.priority === 'high' ? 'destructive' : task.priority === 'medium' ? 'secondary' : 'outline'}
            className="ml-2 capitalize text-xs px-1.5 py-0.5 shrink-0"
        >
            {task.priority}
        </Badge>

        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button variant="ghost" size="icon" className="h-7 w-7 ml-1 opacity-50 group-hover:opacity-100" disabled={isProcessingSubtasksGlobal && !isCurrentlyBeingProcessed}>
              {isCurrentlyBeingProcessed ? <Loader2 size={16} className="animate-spin" /> : <MoreVertical size={16} />}
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end">
            <DropdownMenuItem onClick={() => onViewDetails(task)} disabled={isProcessingSubtasksGlobal}>
              <Edit3 className="mr-2 h-4 w-4" />
              View/Edit Details
            </DropdownMenuItem>
            <DropdownMenuItem onClick={() => onBreakDown(task)} disabled={isProcessingSubtasksGlobal || isCurrentlyBeingProcessed}>
              <Brain className="mr-2 h-4 w-4" />
              Break down with AI
            </DropdownMenuItem>
            <DropdownMenuItem onClick={() => onSimplifyTask(task)} disabled={isProcessingSubtasksGlobal || isCurrentlyBeingProcessed}>
              <SimplifyIcon className="mr-2 h-4 w-4" />
              Simplify with AI
            </DropdownMenuItem>
            <DropdownMenuSeparator />
            <DropdownMenuItem onClick={() => onDeleteTask(task)} disabled={isProcessingSubtasksGlobal} className="text-destructive focus:text-destructive">
              <Trash2 className="mr-2 h-4 w-4" />
              Delete Task
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>

      </div>
      {task.description && (
        <p 
            className={cn("text-xs text-muted-foreground mt-0.5 ml-12 cursor-pointer hover:underline")}
            onClick={() => onViewDetails(task)}
        >
            {task.description.substring(0,100)}{task.description.length > 100 ? "..." : ""}
        </p>
      )}
      {isExpanded && hasSubtasks && (
        <div className="mt-1">
          {task.subtasks.map(subtask => (
            <HierarchicalTaskItem
              key={subtask.id}
              task={subtask}
              level={level + 1}
              isSelected={currentSelectedIds.has(subtask.id)}
              isIndeterminate={getCheckboxState(subtask, currentSelectedIds, allDisplayTasks) === 'indeterminate'}
              onToggleSelection={onToggleSelection}
              currentSelectedIds={currentSelectedIds}
              allDisplayTasks={allDisplayTasks}
              onBreakDown={onBreakDown}
              onViewDetails={onViewDetails}
              onDeleteTask={onDeleteTask}
              onSimplifyTask={onSimplifyTask}
              getCheckboxState={getCheckboxState}
              isProcessingSubtasksGlobal={isProcessingSubtasksGlobal}
              taskForSubtaskGenerationId={taskForSubtaskGenerationId}
            />
          ))}
        </div>
      )}
    </div>
  );
};

export default HierarchicalTaskItem;
