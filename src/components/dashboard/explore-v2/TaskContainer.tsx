// src/components/dashboard/explore-v2/TaskContainer.tsx
import React from 'react';
import { useDroppable } from '@dnd-kit/core';
import { cn } from '@/lib/utils';

interface TaskContainerProps {
  id: string | number;
  children: React.ReactNode;
  className?: string;
}

export const TaskContainer: React.FC<TaskContainerProps> = ({ id, children, className }) => {
  const { setNodeRef, isOver } = useDroppable({
    id: id,
    data: { type: 'container' },
  });

  return (
    <div
      ref={setNodeRef}
      className={cn(
        "p-4 border rounded-lg transition-colors",
        isOver ? "bg-primary/10 border-primary" : "bg-muted/20 border-border",
        className
      )}
    >
      {children}
    </div>
  );
};

    