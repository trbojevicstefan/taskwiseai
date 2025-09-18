// src/components/dashboard/explore-v2/InteractiveCanvas.tsx
"use client";

import React, { useState, useEffect, useRef } from 'react';
import { DndContext, PointerSensor, useSensor, useSensors, type DragEndEvent, type DragOverEvent, type DragStartEvent } from '@dnd-kit/core';
import { createPortal } from 'react-dom';

import type { CanvasNode } from '@/types/canvas';
import { SvgLines } from './SvgLines';
import { TaskCard } from './TaskCard';

interface InteractiveCanvasProps {
  initialNodes: CanvasNode[];
  onNodesUpdate: (nodes: CanvasNode[]) => void;
}

export const InteractiveCanvas: React.FC<InteractiveCanvasProps> = ({ initialNodes, onNodesUpdate }) => {
  const [nodes, setNodes] = useState<CanvasNode[]>(initialNodes);
  const [activeNode, setActiveNode] = useState<CanvasNode | null>(null);

  const sensors = useSensors(
    useSensor(PointerSensor, {
      activationConstraint: {
        distance: 5,
      },
    })
  );

  useEffect(() => {
    setNodes(initialNodes);
  }, [initialNodes]);

  const handleDragStart = (event: DragStartEvent) => {
    const node = nodes.find(n => n.id === event.active.id);
    if (node) {
      setActiveNode(node);
    }
  };

  const handleDragEnd = (event: DragEndEvent) => {
    const { active, delta } = event;
    const updatedNodes = nodes.map(node => {
      if (node.id === active.id) {
        return {
          ...node,
          position: {
            x: node.position.x + delta.x,
            y: node.position.y + delta.y,
          },
        };
      }
      return node;
    });
    setNodes(updatedNodes);
    onNodesUpdate(updatedNodes);
    setActiveNode(null);
  };
  
  const handleDragOver = (event: DragOverEvent) => {
    const { active, over } = event;
    if (!over || active.id === over.id) return;
    
    const activeNodeIsChild = nodes.find(n => n.id === active.id)?.parentId;
    if (activeNodeIsChild === over.id) return; // Avoid re-parenting to current parent

    setNodes(prevNodes => {
      const updatedNodes = prevNodes.map(node => {
        if (node.id === active.id) {
          // Check if 'over' is a descendant of 'active'
          let current = over.id;
          while (current) {
            const parent = prevNodes.find(n => n.id === current)?.parentId;
            if (parent === active.id) {
              return node; // Avoid creating circular dependencies
            }
            current = parent as any;
          }
          return { ...node, parentId: over.id };
        }
        return node;
      });
      onNodesUpdate(updatedNodes);
      return updatedNodes;
    });
  };

  const handleDetach = (nodeId: string | number) => {
    setNodes(prevNodes => {
      const updatedNodes = prevNodes.map(node => {
        if (node.id === nodeId) {
          return { ...node, parentId: null };
        }
        return node;
      });
      onNodesUpdate(updatedNodes);
      return updatedNodes;
    });
  };

  return (
    <DndContext
      sensors={sensors}
      onDragStart={handleDragStart}
      onDragEnd={handleDragEnd}
      onDragOver={handleDragOver}
    >
      <div className="relative w-full h-full bg-background overflow-auto">
        <SvgLines nodes={nodes} />
        {nodes.map(node => (
          <TaskCard key={node.id} node={node} onDetach={handleDetach} />
        ))}
        {createPortal(
          activeNode ? <TaskCard node={activeNode} isOverlay={true} onDetach={() => {}} disableInteraction={true}/> : null,
          document.body
        )}
      </div>
    </DndContext>
  );
};

    