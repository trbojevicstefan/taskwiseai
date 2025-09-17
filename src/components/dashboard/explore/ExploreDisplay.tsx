// src/components/dashboard/explore/ExploreDisplay.tsx
"use client";

import React, { useState, useCallback, useMemo, useEffect, useRef, useImperativeHandle } from 'react';
import type { ExtractedTaskSchema as DisplayTask } from '@/types/chat';
import { TransformWrapper, TransformComponent, ReactZoomPanPinchRef } from 'react-zoom-pan-pinch';
import { Button } from '@/components/ui/button';
import { ZoomIn, ZoomOut, RefreshCw, Undo, Redo, Rows, Columns } from 'lucide-react';
import ExploreNode from './ExploreNode';
import { cn } from '@/lib/utils';

interface ExploreDisplayProps {
  nodes: DisplayTask[] | undefined | null;
  onNodeRemove: (nodeId: string) => void;
  onViewDetails: (nodeId: string) => void;
  onSaveDetails: (updatedTask: DisplayTask) => void;
  onBreakDown: (node: DisplayTask) => void;
  onSimplify: (node: DisplayTask) => void;
  detailedNodeId: string | null;
  // Controls
  canUndo: boolean;
  canRedo: boolean;
  onUndo: () => void;
  onRedo: () => void;
  onExpandAll: () => void;
  onCollapseAll: () => void;
  expandedNodes: Set<string>;
  setExpandedNodes: React.Dispatch<React.SetStateAction<Set<string>>>;
}

const NODE_BASE_HEIGHT = 44;
const HORIZONTAL_GAP_BASE = 96;
const VERTICAL_GAP = 50;
const CANVAS_PADDING = 100;

// Helper to find a node by ID in the tree
const findNodeRecursive = (nodes: DisplayTask[], nodeId: string): DisplayTask | null => {
  for (const node of nodes) {
    if (node.id === nodeId) return node;
    if (node.subtasks) {
      const found = findNodeRecursive(node.subtasks, nodeId);
      if (found) return found;
    }
  }
  return null;
};


const ExploreDisplay = React.forwardRef<HTMLDivElement, ExploreDisplayProps>(({
  nodes: initialNodes,
  onNodeRemove,
  onViewDetails,
  onSaveDetails,
  onBreakDown,
  onSimplify,
  detailedNodeId,
  canUndo,
  canRedo,
  onUndo,
  onRedo,
  onExpandAll,
  onCollapseAll,
  expandedNodes,
  setExpandedNodes,
}, ref) => {
  const displayNodes = useMemo(() => initialNodes || [], [initialNodes]);
  const transformComponentRef = useRef<ReactZoomPanPinchRef | null>(null);
  const nodeRefs = useRef<Map<string, HTMLDivElement | null>>(new Map());

  const { laidOutNodes, laidOutLines, contentWidth, contentHeight } = useMemo(() => {
    const positionedNodes: { node: DisplayTask; x: number; y: number; level: number, parentX: number | null, parentY: number | null }[] = [];
    const positionedLines: { key: string; d: string }[] = [];

    if (!displayNodes || displayNodes.length === 0) {
      return { laidOutNodes: [], laidOutLines: [], contentWidth: 0, contentHeight: 0 };
    }

    const NODE_WIDTH = 256; 
    let yOffsetsByLevel: number[] = [0];
    let maxLevel = 0;

    const calculateSubtreeHeight = (node: DisplayTask): number => {
      const isDetailed = node.id === detailedNodeId;
      // Use a fixed larger height for the detailed view, or get the dynamic height for normal nodes.
      const renderedHeight = isDetailed ? 600 : (nodeRefs.current.get(node.id)?.offsetHeight || NODE_BASE_HEIGHT);

      if (!expandedNodes.has(node.id) || !node.subtasks || node.subtasks.length === 0) {
        return renderedHeight;
      }
      return node.subtasks.reduce((acc, child) => acc + calculateSubtreeHeight(child) + VERTICAL_GAP, -VERTICAL_GAP);
    };

    const layoutTree = (node: DisplayTask, level: number, parentX: number | null, parentY: number | null) => {
      maxLevel = Math.max(maxLevel, level);
      const isDetailed = node.id === detailedNodeId;
      const nodeWidth = isDetailed ? 420 : NODE_WIDTH; // Larger width for detailed node
      const x = level * (NODE_WIDTH + HORIZONTAL_GAP_BASE) + CANVAS_PADDING;
      
      const nodeElement = nodeRefs.current.get(node.id);
      const renderedHeight = isDetailed ? 600 : (nodeElement?.offsetHeight || NODE_BASE_HEIGHT);

      if (yOffsetsByLevel[level] === undefined) yOffsetsByLevel[level] = yOffsetsByLevel[level - 1] || CANVAS_PADDING;

      const subtreeHeight = calculateSubtreeHeight(node);
      const y = yOffsetsByLevel[level] + (subtreeHeight / 2) - (renderedHeight / 2);

      positionedNodes.push({ node, x, y, level, parentX, parentY });

      const currentYForChildren = yOffsetsByLevel[level];
      yOffsetsByLevel[level] += subtreeHeight + VERTICAL_GAP;

      if (parentX !== null && parentY !== null) {
        const parentNode = findNodeRecursive(displayNodes, node.parentId || '');
        const parentIsDetailed = parentNode?.id === detailedNodeId;
        const parentRenderedWidth = parentIsDetailed ? 420 : NODE_WIDTH;
        const parentNodeElement = nodeRefs.current.get(positionedNodes.find(p => p.node.id === node.id)?.node.parentId || "");
        const parentRenderedHeight = parentIsDetailed ? 600 : (parentNodeElement?.offsetHeight || NODE_BASE_HEIGHT);

        const startX = parentX + parentRenderedWidth;
        const startY = parentY + parentRenderedHeight / 2;
        const endX = x;
        const endY = y + renderedHeight / 2;

        const d = `M${startX},${startY} C${startX + HORIZONTAL_GAP_BASE / 2},${startY} ${endX - HORIZONTAL_GAP_BASE / 2},${endY} ${endX},${endY}`;
        positionedLines.push({ key: `${node.id}-to-${parentX}-${parentY}`, d });
      }

      if (expandedNodes.has(node.id) && node.subtasks) {
        yOffsetsByLevel[level + 1] = currentYForChildren;
        for (const child of node.subtasks) {
          layoutTree(child, level + 1, x, y);
        }
      }
    };

    let totalYOffset = CANVAS_PADDING;
    displayNodes.forEach(rootNode => {
      yOffsetsByLevel = [totalYOffset];
      layoutTree(rootNode, 0, null, null);
      totalYOffset = Math.max(...yOffsetsByLevel.filter(y => y !== undefined));
    });

    const totalContentWidth = maxLevel * (NODE_WIDTH + HORIZONTAL_GAP_BASE) + 420 + (CANVAS_PADDING * 2);
    const totalContentHeight = totalYOffset + (CANVAS_PADDING * 2);

    return { laidOutNodes: positionedNodes, laidOutLines: positionedLines, contentWidth: totalContentWidth, contentHeight: totalContentHeight };
  }, [displayNodes, expandedNodes, detailedNodeId]);

  const toggleNodeExpansion = useCallback((nodeId: string) => {
    setExpandedNodes(prev => {
      const newSet = new Set(prev);
      if (newSet.has(nodeId)) {
        newSet.delete(nodeId);
      } else {
        newSet.add(nodeId);
      }
      return newSet;
    });

  }, [setExpandedNodes]);

  useEffect(() => {
    if (transformComponentRef.current && laidOutNodes.length > 0) {
        const { centerView } = transformComponentRef.current;
        centerView(0.95, 200);
    }
  }, [laidOutNodes.length > 0]); // Re-center only when nodes first appear

  useImperativeHandle(ref, () => ({
    getLayoutDimensions: () => ({ contentWidth, contentHeight }),
  }) as any, [contentWidth, contentHeight]);


  return (
    <div className="h-full w-full relative">
      <TransformWrapper
        ref={transformComponentRef}
        initialScale={1}
        minScale={0.1}
        maxScale={2.5}
        limitToBounds={false}
        doubleClick={{ disabled: true }}
        centerOnInit
        initialPositionX={0}
        initialPositionY={0}
      >
        {({ zoomIn, zoomOut, resetTransform }) => (
          <>
            <div className="absolute top-2 right-2 z-20 bg-card p-1 rounded-md border shadow-sm flex gap-1 flex-wrap justify-end">
              <Button variant="ghost" size="icon" onClick={() => zoomIn(0.2)}><ZoomIn size={16}/></Button>
              <Button variant="ghost" size="icon" onClick={() => zoomOut(0.2)}><ZoomOut size={16}/></Button>
              <Button variant="ghost" size="icon" onClick={() => resetTransform()}><RefreshCw size={16}/></Button>
              <div className="w-full sm:w-auto h-px sm:h-auto sm:w-px bg-border mx-1 my-1 sm:my-0"></div>
              <Button variant="ghost" size="icon" onClick={onUndo} disabled={!canUndo}><Undo size={16}/></Button>
              <Button variant="ghost" size="icon" onClick={onRedo} disabled={!canRedo}><Redo size={16}/></Button>
              <div className="w-full sm:w-auto h-px sm:h-auto sm:w-px bg-border mx-1 my-1 sm:my-0"></div>
              <Button variant="ghost" size="icon" onClick={onExpandAll}><Rows size={16}/></Button>
              <Button variant="ghost" size="icon" onClick={onCollapseAll}><Columns size={16}/></Button>
            </div>
            <TransformComponent wrapperClass="!w-full !h-full" contentClass="!w-auto !h-auto">
              <div id="explore-canvas-content" className="relative" style={{ width: contentWidth, height: contentHeight }}>
                 <svg
                    className="absolute top-0 left-0"
                    width={contentWidth}
                    height={contentHeight}
                    xmlns="http://www.w3.org/2000/svg"
                  >
                    <g>
                      {laidOutLines.map(line => (
                        <path
                          key={line.key}
                          d={line.d}
                          fill="none"
                          strokeWidth="1.5"
                          className={cn("stroke-current text-primary/50")}
                        />
                      ))}
                    </g>
                  </svg>
                    <div style={{ position: 'absolute', top: 0, left: 0 }}>
                        {laidOutNodes.map(({node, x, y, level, parentX, parentY}) => (
                            <ExploreNode
                                key={node.id}
                                ref={el => nodeRefs.current.set(node.id, el)}
                                node={node}
                                level={level}
                                position={{x, y}}
                                parentPosition={{x: parentX, y: parentY}}
                                isExpanded={expandedNodes.has(node.id)}
                                isDetailed={detailedNodeId === node.id}
                                onToggleExpand={() => toggleNodeExpansion(node.id)}
                                onRemove={onNodeRemove}
                                onViewDetails={onViewDetails}
                                onSaveDetails={onSaveDetails}
                                onBreakDown={onBreakDown}
                                onSimplify={onSimplify}
                                isForExport={false}
                            />
                        ))}
                    </div>
              </div>
            </TransformComponent>
          </>
        )}
      </TransformWrapper>
    </div>
  );
});
ExploreDisplay.displayName = "ExploreDisplay";

export default ExploreDisplay;
