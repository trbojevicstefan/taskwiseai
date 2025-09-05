// src/components/dashboard/explore-v2/TaskCard.tsx
import React, { useState } from 'react';
import { useDraggable, useDroppable } from '@dnd-kit/core';
import { CSS } from '@dnd-kit/utilities';
import { Card, CardContent, CardHeader } from '@/components/ui/card';
import { GripVertical, Link, ChevronDown, ChevronRight, MoreVertical } from 'lucide-react';
import type { CanvasNode } from '@/types/canvas';
import { cn } from '@/lib/utils';
import { Button } from '@/components/ui/button';

const priorityBorderColors = {
  high: 'border-l-red-500',
  medium: 'border-l-yellow-500',
  low: 'border-l-green-500',
};

interface TaskCardProps {
  node: CanvasNode;
  isOverlay?: boolean;
  onDetach: (nodeId: string | number) => void;
  disableInteraction?: boolean;
}


export const TaskCard = ({ node, isOverlay = false, onDetach, disableInteraction = false }: TaskCardProps) => {
  const {
    attributes,
    listeners,
    setNodeRef: setDraggableNodeRef,
    transform,
    isDragging,
  } = useDraggable({ id: node.id, disabled: disableInteraction });

  const { setNodeRef: setDroppableNodeRef, isOver } = useDroppable({
      id: node.id,
      data: { type: 'card' },
      disabled: disableInteraction,
  });
  
  const [isExpanded, setIsExpanded] = useState(false);

  const setNodeRef = (element: HTMLElement | null) => {
      setDraggableNodeRef(element);
      setDroppableNodeRef(element);
  };

  const style = transform && !isOverlay ? {
    transform: CSS.Translate.toString(transform),
  } : undefined;

  const priorityClass = priorityBorderColors[node.priority] || 'border-l-border';

  const cardPositionStyle = isOverlay ? {} : {
      position: 'absolute' as const,
      left: `${node.position.x}px`,
      top: `${node.position.y}px`,
  };

  const hasDetails = node.description;

  return (
    <div
        ref={setNodeRef}
        style={{...cardPositionStyle, ...style}}
        className={cn("w-64", isDragging && !isOverlay && "opacity-0")} // Hide original card when dragging
    >
        <Card className={cn(
            "group bg-card shadow-lg hover:shadow-xl transition-all duration-200 border-l-4",
            priorityClass,
            isOver && !isDragging && !disableInteraction && "ring-2 ring-primary ring-offset-2",
            isOverlay && "shadow-2xl scale-105"
        )}>
            <CardHeader
              className="flex flex-row items-center justify-between p-2.5"
              {...listeners}
              {...attributes}
              style={{ cursor: disableInteraction ? 'default' : 'grab' }}
            >
                <div className="flex items-center flex-grow min-w-0">
                    <button
                        onClick={() => setIsExpanded(!isExpanded)}
                        className={cn("flex-shrink-0 h-6 w-6 rounded-md hover:bg-muted/50 inline-flex items-center justify-center", !hasDetails && "invisible")}
                        aria-label={isExpanded ? "Collapse" : "Expand"}
                    >
                      {isExpanded ? <ChevronDown size={14} /> : <ChevronRight size={14} />}
                    </button>
                    <p className="font-semibold text-sm truncate flex-grow pl-1">{node.title}</p>
                </div>
                <MoreVertical size={16} className="text-muted-foreground flex-shrink-0" />
            </CardHeader>
            {isExpanded && node.description && (
                <CardContent className="px-3.5 pt-0 pb-2.5 border-t mt-1 pt-2">
                    <p className="text-xs text-muted-foreground">{node.description}</p>
                </CardContent>
            )}

            {node.parentId && !isOverlay && !disableInteraction && (
                <div className="border-t p-2 flex justify-end">
                    <Button variant="ghost" size="xs" className="text-xs h-auto py-1 px-2" onClick={() => onDetach(node.id)}>
                        <Link size={12} className="mr-1.5 rotate-[-45deg]"/>
                        Detach
                    </Button>
                </div>
            )}
        </Card>
    </div>
  );
};
