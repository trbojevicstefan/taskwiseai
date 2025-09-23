// src/components/dashboard/chat/TaskDisplayItem.tsx
"use client";

import React, { useState } from 'react';
import type { ExtractedTaskSchema } from '@/types/chat';
import { cn } from '@/lib/utils';
import { Button } from '@/components/ui/button';
import { ChevronDown, ChevronRight, MoreVertical, XCircle, Brain, Zap as SimplifyIcon, Edit3, Flame, User as UserIcon, CheckCircle2, UserPlus } from 'lucide-react';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import QuickShare from './QuickShare';
import { Card, CardHeader, CardTitle, CardContent } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Avatar, AvatarImage, AvatarFallback } from '@/components/ui/avatar';


const getInitials = (name: string) => name ? name.split(' ').map(n => n[0]).join('').toUpperCase().substring(0, 2) : 'U';

// Extend the schema for display purposes
interface DisplayTask extends ExtractedTaskSchema {
    isPersonGroup?: boolean;
}

const TaskDisplayItem: React.FC<{
  task: DisplayTask;
  onDismissSuggestion: (suggestionId: string) => void;
  onBreakDown: (task: ExtractedTaskSchema) => void;
  onSimplify: (task: ExtractedTaskSchema) => void;
  onViewDetails: (task: ExtractedTaskSchema) => void;
  onAssignPerson: (task: ExtractedTaskSchema) => void;
  isProcessing: boolean;
  taskBeingProcessedId: string | null;
  level?: number;
  isSelected: boolean;
  isIndeterminate: boolean;
  onToggleSelection: (taskId: string, isSelected: boolean) => void;
  getCheckboxState: (task: ExtractedTaskSchema) => 'checked' | 'unchecked' | 'indeterminate';
  currentSelectedIds: Set<string>;
}> = ({
  task,
  onDismissSuggestion,
  onBreakDown,
  onSimplify,
  onViewDetails,
  onAssignPerson,
  isProcessing,
  taskBeingProcessedId,
  level = 0,
  isSelected,
  isIndeterminate,
  onToggleSelection,
  getCheckboxState,
  currentSelectedIds,
}) => {
  const [isExpanded, setIsExpanded] = useState(true);
  const hasSubtasks = task.subtasks && task.subtasks.length > 0;

  const handleCheckboxChange = (checked: boolean | 'indeterminate') => {
     onToggleSelection(task.id, checked as boolean);
  };
  
  const handleSelectAllSubtasks = () => {
    if (!task.subtasks) return;
    // Check if ALL direct children are fully checked
    const areAllChildrenChecked = task.subtasks.every(sub => getCheckboxState(sub) === 'checked');

    // If all are checked, unselect them. Otherwise, select them all.
    task.subtasks.forEach(sub => {
        onToggleSelection(sub.id, !areAllChildrenChecked);
    });
  };

  const areAllSubtasksInSectionSelected = (): boolean => {
    if (!task.subtasks || task.subtasks.length === 0) return false;
    return task.subtasks.every(sub => {
      const state = getCheckboxState(sub);
      return state === 'checked';
    });
  };


  // This is the new top-level rendering for Person groups
  if (level === 0 && task.isPersonGroup) {
    return (
        <Card data-task-id={task.id} className={cn("w-full overflow-hidden shadow-lg border text-left rounded-xl bg-background/50", isSelected ? "border-primary" : "")}>
            <CardHeader 
                className="p-3 border-b flex flex-row items-center justify-between cursor-pointer"
                onClick={() => setIsExpanded(!isExpanded)}
            >
                <div className="flex items-center gap-2 flex-grow min-w-0">
                    <ChevronDown className={cn("h-5 w-5 text-muted-foreground transition-transform", !isExpanded && "-rotate-90")} />
                    
                    <button
                        onClick={(e) => { e.stopPropagation(); handleSelectAllSubtasks(); }}
                        className={cn("flame-button", areAllSubtasksInSectionSelected() && "is-lit")}
                        aria-label='Select all sub-tasks'
                    >
                        <Flame className="flame-icon" />
                    </button>
                    
                    {task.id === 'general-tasks-group' ? (
                       <UserIcon className="h-5 w-5 text-muted-foreground" />
                    ) : (
                       <Avatar className="h-6 w-6">
                           <AvatarImage src={`https://api.dicebear.com/8.x/initials/svg?seed=${task.title}`} />
                           <AvatarFallback>{getInitials(task.title)}</AvatarFallback>
                       </Avatar>
                    )}

                    <CardTitle className="text-base truncate">{task.title}</CardTitle>
                    <Badge variant="secondary" className="font-mono text-xs">{task.subtasks?.length || 0}</Badge>
                </div>
            </CardHeader>
            {isExpanded && (
                <CardContent className="p-3 text-sm">
                {task.subtasks && task.subtasks.length > 0 ? (
                    task.subtasks.map(subtask => (
                        <TaskDisplayItem
                            key={subtask.id}
                            task={subtask}
                            onDismissSuggestion={onDismissSuggestion}
                            onBreakDown={onBreakDown}
                            onSimplify={onSimplify}
                            onViewDetails={onViewDetails}
                            onAssignPerson={onAssignPerson}
                            isProcessing={isProcessing}
                            taskBeingProcessedId={taskBeingProcessedId}
                            level={level + 1}
                            isSelected={currentSelectedIds.has(subtask.id)}
                            isIndeterminate={getCheckboxState(subtask) === 'indeterminate'}
                            onToggleSelection={onToggleSelection}
                            getCheckboxState={getCheckboxState}
                            currentSelectedIds={currentSelectedIds}
                        />
                    ))
                ) : (
                    <p className="text-muted-foreground text-xs px-4 py-2">No specific action items found for this topic.</p>
                )}
                </CardContent>
            )}
        </Card>
    );
  }

  // Sub-task rendering (without Card) - this remains the same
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
                    <Button variant="ghost" size="icon" className="h-7 w-7 ml-1" disabled={isProcessing && task.id !== taskBeingProcessedId}>
                       <MoreVertical size={16} />
                    </Button>
                  </DropdownMenuTrigger>
                  <DropdownMenuContent align="end">
                    <DropdownMenuItem onClick={() => onViewDetails(task)} disabled={isProcessing}>
                      <Edit3 className="mr-2 h-4 w-4" />
                      View/Edit Details
                    </DropdownMenuItem>
                    <DropdownMenuItem onClick={() => onAssignPerson(task)} disabled={isProcessing}>
                      <UserPlus className="mr-2 h-4 w-4" />
                      Assign Person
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
              onAssignPerson={onAssignPerson}
              isProcessing={isProcessing}
              taskBeingProcessedId={taskBeingProcessedId}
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
