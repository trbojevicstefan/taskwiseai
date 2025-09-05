// src/components/dashboard/tasks/TaskColumn.tsx
"use client";

import type { Task } from './TaskCard'; // TaskCard still defines the base Task structure
import TaskCard from './TaskCard';
import { ScrollArea } from '@/components/ui/scroll-area';
import { PlusCircle } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';
import type { NestedTask } from './TaskBoardPageContent'; // Import NestedTask

interface TaskColumnProps {
  title: string;
  tasks: NestedTask[]; // Expect NestedTask[] now
  status: 'todo' | 'inprogress' | 'done' | 'recurring';
  onEditTask: (task: Task) => void; // onEditTask might still operate on base Task type for simplicity in form
  onDeleteTask: (taskId: string) => void;
  onAddTask: (status: 'todo' | 'inprogress' | 'done' | 'recurring') => void;
}

const columnStyles = {
  todo: {
    borderColorClass: 'border-primary',
    titleColorClass: 'text-primary',
  },
  inprogress: {
    borderColorClass: 'border-yellow-400',
    titleColorClass: 'text-yellow-400',
  },
  done: {
    borderColorClass: 'border-green-500',
    titleColorClass: 'text-green-500',
  },
  recurring: {
    borderColorClass: 'border-purple-500',
    titleColorClass: 'text-purple-500',
  },
};


export default function TaskColumn({ title, tasks, status, onEditTask, onDeleteTask, onAddTask }: TaskColumnProps) {
  const styles = columnStyles[status];
  return (
    <div className={cn(
      "flex flex-col w-full sm:w-80 md:w-96 rounded-lg shadow-md border-t-4 bg-card",
      styles.borderColorClass
    )}>
      <div className="flex justify-between items-center p-4 border-b border-border">
        <h3 className={cn("text-lg font-semibold font-headline", styles.titleColorClass)}>{title}</h3>
        <span className={cn(
            "text-sm font-medium px-2 py-0.5 rounded-full",
            styles.titleColorClass,
            status === 'todo' && 'bg-primary/10',
            status === 'inprogress' && 'bg-yellow-400/10',
            status === 'done' && 'bg-green-500/10',
            status === 'recurring' && 'bg-purple-500/10'
        )}>
          {tasks.length} {/* This now counts only top-level tasks in this column */}
        </span>
      </div>
      <ScrollArea className="flex-1 p-4 h-[calc(100vh-20rem)]">
        {tasks.length === 0 ? (
          <p className="text-sm text-muted-foreground text-center py-10">No tasks here yet.</p>
        ) : (
          tasks.map(task => (
            <TaskCard 
              key={task.id} 
              task={task} 
              onEdit={onEditTask} 
              onDelete={onDeleteTask} 
              nestingLevel={0} // Top-level tasks in column have nestingLevel 0
            />
          ))
        )}
      </ScrollArea>
      <div className="p-3 border-t border-border">
        <Button variant="ghost" className="w-full justify-start text-muted-foreground hover:text-primary hover:bg-primary/10" onClick={() => onAddTask(status)}>
          <PlusCircle className="h-4 w-4 mr-2" />
          Add Task
        </Button>
      </div>
    </div>
  );
}
