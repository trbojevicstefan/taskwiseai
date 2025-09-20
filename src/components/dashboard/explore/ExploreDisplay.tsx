// src/components/dashboard/explore/ExploreDisplay.tsx
"use client";

import React, { useState, useCallback, useMemo, useEffect, useRef, useImperativeHandle } from 'react';
import type { ExtractedTaskSchema as DisplayTask } from '@/types/chat';
import { TransformWrapper, TransformComponent, ReactZoomPanPinchRef } from 'react-zoom-pan-pinch';
import { Button } from '@/components/ui/button';
import { ZoomIn, ZoomOut, RefreshCw, Undo, Redo, Rows, Columns } from 'lucide-react';
import ExploreNode from './ExploreNode';
import ExploreDetailPanel from './ExploreDetailPanel';
import { cn } from '@/lib/utils';

interface ExploreDisplayProps {
  nodes: DisplayTask[] | undefined | null;
  onNodeRemove: (nodeId: string) => void;
  onSaveDetails: (updatedTask: DisplayTask) => void;
  onBreakDown: (node: DisplayTask) => void;
  onSimplify: (node: DisplayTask) => void;
  detailedNodeId: string | null;
  canUndo: boolean;
  canRedo: boolean;
  onUndo: () => void;
  onRedo: () => void;
  onExpandAll: () => void;
  onCollapseAll: () => void;
  expandedNodes: Set<string>;
  setExpandedNodes: React.Dispatch<React.SetStateAction<Set<string>>>;
  onNodeClick: (node: DisplayTask) => void;
  onCloseDetails: () => void;
  taskForDetailView: DisplayTask | null;
}

const NODE_BASE_HEIGHT = 44;
const HORIZONTAL_GAP_BASE = 96;
const VERTICAL_GAP = 50;
const CANVAS_PADDING = 100;
const DETAIL_PANEL_WIDTH = 420;

const ExploreDisplay = React.forwardRef<HTMLDivElement, ExploreDisplayProps>(({
  nodes: initialNodes,
  onNodeRemove,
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
  onNodeClick,
  onCloseDetails,
  taskForDetailView,
}, ref) => {
  const displayNodes = useMemo(() => initialNodes || [], [initialNodes]);
  const transformComponentRef = useRef<ReactZoomPanPinchRef | null>(null);
  const nodeRefs = useRef<Map<string, HTMLDivElement | null>>(new Map());

  const { laidOutNodes, laidOutLines, contentWidth, contentHeight } = useMemo(() => {
    const positionedNodes: { node: DisplayTask; x: number; y: number; level: number, parentX: number | null, parentY: number | null }[] = [];
    const positionedLines: { key: string; d: string, id: string, level: number }[] = [];

    if (!displayNodes || displayNodes.length === 0) {
      return { laidOutNodes: [], laidOutLines: [], contentWidth: 0, contentHeight: 0 };
    }

    const NODE_WIDTH = 256;
    let yOffsetsByLevel: number[] = [0];
    let maxLevel = 0;

    const calculateSubtreeHeight = (node: DisplayTask): number => {
      const renderedHeight = nodeRefs.current.get(node.id)?.offsetHeight || NODE_BASE_HEIGHT;
      if (!expandedNodes.has(node.id) || !node.subtasks || node.subtasks.length === 0) {
        return renderedHeight;
      }
      return node.subtasks.reduce((acc, child) => acc + calculateSubtreeHeight(child) + VERTICAL_GAP, -VERTICAL_GAP);
    };

    const layoutTree = (node: DisplayTask, level: number, parentX: number | null, parentY: number | null) => {
      maxLevel = Math.max(maxLevel, level);
      const x = level * (NODE_WIDTH + HORIZONTAL_GAP_BASE) + CANVAS_PADDING;
      const nodeElement = nodeRefs.current.get(node.id);
      const renderedHeight = nodeElement?.offsetHeight || NODE_BASE_HEIGHT;

      if (yOffsetsByLevel[level] === undefined) yOffsetsByLevel[level] = yOffsetsByLevel[level - 1] || CANVAS_PADDING;

      const subtreeHeight = calculateSubtreeHeight(node);
      const y = yOffsetsByLevel[level] + (subtreeHeight / 2) - (renderedHeight / 2);

      positionedNodes.push({ node, x, y, level, parentX, parentY });

      const currentYForChildren = yOffsetsByLevel[level];
      yOffsetsByLevel[level] += subtreeHeight + VERTICAL_GAP;

      if (parentX !== null && parentY !== null) {
        const parentNodeElement = nodeRefs.current.get(positionedNodes.find(p => p.node.id === node.id)?.parentId || "");
        const parentRenderedHeight = parentNodeElement?.offsetHeight || NODE_BASE_HEIGHT;
        const startX = parentX + NODE_WIDTH;
        const startY = parentY + parentRenderedHeight / 2;
        const endX = x;
        const endY = y + renderedHeight / 2;
        const d = `M${startX},${startY} C${startX + HORIZONTAL_GAP_BASE / 2},${startY} ${endX - HORIZONTAL_GAP_BASE / 2},${endY} ${endX},${endY}`;
        positionedLines.push({ key: `${node.id}-to-${parentX}-${parentY}`, d, id: node.id, level: level });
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

    const totalContentWidth = maxLevel * (NODE_WIDTH + HORIZONTAL_GAP_BASE) + NODE_WIDTH + (CANVAS_PADDING * 2);
    const totalContentHeight = totalYOffset + (CANVAS_PADDING * 2);

    return { laidOutNodes: positionedNodes, laidOutLines: positionedLines, contentWidth: totalContentWidth, contentHeight: totalContentHeight };
  }, [displayNodes, expandedNodes]);

  const toggleNodeExpansion = useCallback((nodeId: string) => {
    setExpandedNodes(prev => {
      const newSet = new Set(prev);
      if (newSet.has(nodeId)) newSet.delete(nodeId);
      else newSet.add(nodeId);
      return newSet;
    });
  }, [setExpandedNodes]);

  useEffect(() => {
    if (transformComponentRef.current && laidOutNodes.length > 0) {
      const { centerView } = transformComponentRef.current;
      centerView(0.95, 200);
    }
  }, [laidOutNodes.length]); // Run only once when nodes are first laid out

  useImperativeHandle(ref, () => ({
    getLayoutDimensions: () => ({ contentWidth, contentHeight }),
  }) as any, [contentWidth, contentHeight]);

  const selectedNodeLayout = laidOutNodes.find(n => n.node.id === detailedNodeId);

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
            
            <div
                className={cn(
                    "absolute inset-0 z-30 bg-black/30 transition-opacity",
                    detailedNodeId ? "opacity-100" : "opacity-0 pointer-events-none"
                )}
                onClick={onCloseDetails}
            />

            <TransformComponent wrapperClass="!w-full !h-full" contentClass="!w-auto !h-auto">
              <div id="explore-canvas-content" className="relative" style={{ width: contentWidth, height: contentHeight }}>
                <svg className="absolute top-0 left-0" width={contentWidth} height={contentHeight} xmlns="http://www.w3.org/2000/svg">
                  <defs>
                      <linearGradient id="line-gradient" x1="0%" y1="0%" x2="100%" y2="0%">
                          <stop offset="0%" style={{stopColor: 'hsl(var(--chart-2))', stopOpacity: 1}} />
                          <stop offset="100%" style={{stopColor: 'hsl(var(--chart-3))', stopOpacity: 1}} />
                      </linearGradient>
                  </defs>
                  <g>{laidOutLines.map(line => (
                      <path
                          key={line.key}
                          d={line.d}
                          fill="none"
                          stroke="url(#line-gradient)"
                          strokeWidth="2"
                          className={cn("animate-line-draw", {"opacity-30": !!detailedNodeId})}
                          style={{'--line-id': `${line.level * 0.15}s`} as React.CSSProperties}
                      />
                  ))}</g>
                </svg>
                <div style={{ position: 'absolute', top: 0, left: 0 }}>
                  {laidOutNodes.map(({ node, x, y, level, parentX, parentY }) => (
                    <ExploreNode
                      key={node.id}
                      ref={el => nodeRefs.current.set(node.id, el)}
                      node={node}
                      level={level}
                      position={{ x, y }}
                      parentPosition={{ x: parentX, y: parentY }}
                      isExpanded={expandedNodes.has(node.id)}
                      onToggleExpand={() => toggleNodeExpansion(node.id)}
                      onRemove={onNodeRemove}
                      onViewDetails={() => onNodeClick(node)}
                      onSaveDetails={onSaveDetails}
                      onBreakDown={onBreakDown}
                      onSimplify={onSimplify}
                      isForExport={false}
                    />
                  ))}
                  {taskForDetailView && selectedNodeLayout && (
                    <div
                      className="absolute z-40 transition-all duration-300"
                      style={{
                        top: selectedNodeLayout.y - 40,
                        left: selectedNodeLayout.x + 256 + 24,
                        width: DETAIL_PANEL_WIDTH,
                        pointerEvents: detailedNodeId ? 'auto' : 'none',
                        opacity: detailedNodeId ? 1 : 0,
                        transform: detailedNodeId ? 'translateX(0)' : 'translateX(-20px)',
                      }}
                    >
                      <ExploreDetailPanel
                        task={taskForDetailView}
                        onClose={onCloseDetails}
                        onSave={onSaveDetails}
                      />
                    </div>
                  )}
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

    