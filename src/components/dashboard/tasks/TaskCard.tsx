// src/components/dashboard/tasks/TaskCard.tsx
"use client";
import React from 'react';
import type { NestedTask } from './TaskBoardPageContent';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { useSortable } from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import { GripVertical, Edit, Trash2 } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { formatDistanceToNow } from 'date-fns';

export type Task = NestedTask; // For clarity within this component

const priorityStyles = {
  high: 'border-l-destructive',
  medium: 'border-l-yellow-500',
  low: 'border-l-primary/50',
};

const getInitials = (name: string | null | undefined) => {
    if (!name) return '?';
    return name.split(' ').map(n => n[0]).join('').toUpperCase().substring(0, 2);
};

const SubTaskItem: React.FC<{ task: Task }> = ({ task }) => (
    <div className="ml-5 pl-3 border-l border-dashed border-border/50 py-1 text-sm text-muted-foreground">
        - {task.title}
    </div>
);

export default function TaskCard({ task, onEdit, onDelete, nestingLevel }: { task: Task, onEdit: (task: Task) => void, onDelete: (taskId: string) => void, nestingLevel: number }) {
  const {
    attributes,
    listeners,
    setNodeRef,
    transform,
    transition,
    isDragging,
  } = useSortable({ id: task.id });

  const style = {
    transform: CSS.Transform.toString(transform),
    transition,
    opacity: isDragging ? 0.5 : 1,
  };

  return (
    <Card ref={setNodeRef} style={style} className={`mb-4 bg-card/80 backdrop-blur-sm border-l-4 ${priorityStyles[task.priority]}`}>
      <CardHeader className="p-3 flex flex-row items-center justify-between">
        <CardTitle className="text-base font-semibold truncate flex-1" title={task.title}>{task.title}</CardTitle>
        <div className="flex items-center gap-1">
            <button {...attributes} {...listeners} className="cursor-grab p-1 text-muted-foreground hover:bg-muted rounded-md active:cursor-grabbing">
                <GripVertical className="h-5 w-5" />
            </button>
        </div>
      </CardHeader>
      <CardContent className="p-3 pt-0">
        {task.description && <p className="text-sm text-muted-foreground mb-3">{task.description}</p>}
        
        {task.children && task.children.length > 0 && (
            <div className="space-y-1 mb-3">
                <p className="text-xs font-semibold text-muted-foreground">Subtasks:</p>
                {task.children.map(child => <SubTaskItem key={child.id} task={child} />)}
            </div>
        )}

        <div className="flex justify-between items-center text-xs text-muted-foreground">
          {task.assignee ? (
            <div className="flex items-center gap-2">
                <Avatar className="h-6 w-6">
                    <AvatarImage src={task.assignee.photoURL || `https://api.dicebear.com/8.x/initials/svg?seed=${task.assignee.name}`} />
                    <AvatarFallback>{getInitials(task.assignee.name)}</AvatarFallback>
                </Avatar>
                <span>{task.assignee.name}</span>
            </div>
          ) : <div></div>}
           {task.dueAt && (
             <Badge variant="outline" className="font-mono">
               {formatDistanceToNow(new Date(task.dueAt as string), { addSuffix: true })}
             </Badge>
           )}
        </div>
      </CardContent>
    </Card>
  );
}

    