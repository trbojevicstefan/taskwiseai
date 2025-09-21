// src/components/dashboard/chat/TaskDisplayItem.tsx
"use client";

import React, { useState } from 'react';
import type { ExtractedTaskSchema } from '@/types/chat';
import { cn } from '@/lib/utils';
import { Button } from '@/components/ui/button';
import { ChevronDown, ChevronRight, MoreVertical, XCircle, Brain, Zap as SimplifyIcon, Edit3, Flame } from 'lucide-react';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";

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
  getCheckboxState: (task: ExtractedTaskSchema) => 'checked' | 'unchecked' | 'indeterminate';
  currentSelectedIds: Set<string>;
}> = ({ task, onDismissSuggestion, onBreakDown, onSimplify, onViewDetails, isProcessing, level = 0, isSelected, isIndeterminate, onToggleSelection, getCheckboxState, currentSelectedIds }) => {
  const [isExpanded, setIsExpanded] = useState(true);
  const hasSubtasks = task.subtasks && task.subtasks.length > 0;

  const handleCheckboxChange = (checked: boolean | 'indeterminate') => {
     onToggleSelection(task.id, checked as boolean);
  };

  return (
    <div className={cn("py-1", level > 0 && "ml-4 pl-3 border-l-2 border-border/30")} data-task-id={task.id}>
      <div className={cn("flex items-start justify-between group p-1 rounded-md transition-colors",
        isSelected ? "bg-gradient-to-r from-amber-500/10 via-orange-500/20 to-red-500/10" : "hover:bg-muted/50"
      )}>
        <div className="flex items-start flex-1 min-w-0">
          <button
              onClick={() => handleCheckboxChange(!isSelected)}
              className={cn(
                  "mr-2 mt-1 shrink-0 flame-button",
                  isSelected && "is-lit",
                  task.addedToProjectId && "opacity-50 cursor-not-allowed"
              )}
              aria-label={`Select task ${task.title}`}
              disabled={!!task.addedToProjectId || isProcessing}
          >
              <Flame className="flame-icon" />
          </button>
          
          <div className="flex-1 min-w-0">
            <div className="flex items-center">
              {hasSubtasks && (
                <Button variant="ghost" size="icon" className="h-6 w-6 mr-1 shrink-0" onClick={() => setIsExpanded(!isExpanded)}>
                  {isExpanded ? <ChevronDown size={14} /> : <ChevronRight size={14} />}
                </Button>
              )}
              {!hasSubtasks && <div className="w-7 h-6 mr-1 shrink-0" />} {/* Placeholder for alignment */}
              <span className={cn("text-sm cursor-pointer hover:underline min-w-0", level === 0 ? "font-semibold text-card-foreground" : "font-normal text-muted-foreground", isSelected && "text-foreground", task.addedToProjectId && "line-through text-muted-foreground/70")} onClick={() => onViewDetails(task)}>{task.title}</span>
            </div>
            {task.description && <p className={cn("text-xs text-muted-foreground mt-0.5 ml-8 pr-1 cursor-pointer hover:underline", isSelected && "text-foreground", task.addedToProjectId && "line-through text-muted-foreground/70")} onClick={() => onViewDetails(task)}>{task.description}</p>}
          </div>

        </div>
        <div className="opacity-0 group-hover:opacity-100 transition-opacity flex items-center shrink-0">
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
              isProcessing={isProcessing}
              level={level + 1}
              isSelected={currentSelectedIds.has(subtask.id)}
              isIndeterminate={getCheckboxState(subtask) === 'indeterminate'}
              onToggleSelection={onToggleSelection}
              getCheckboxState={getCheckboxState}
              currentSelectedIds={currentSelectedIds}
            />
          ))}
        </div>
      )}
    </div>
  );
};

export default TaskDisplayItem;
