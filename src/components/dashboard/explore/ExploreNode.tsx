// src/components/dashboard/explore/ExploreNode.tsx
"use client";

import React, { useRef, useEffect } from 'react';
import type { ExtractedTaskSchema as DisplayTask } from '@/types/chat';
import { cn } from '@/lib/utils';
import { Button } from '@/components/ui/button';
import { Trash2, Edit3, Brain, Zap, ChevronLeft, ChevronRight, MoreVertical, Wand2, Lightbulb, Sparkles, BrainCircuit, Share2, CheckCircle2 } from 'lucide-react';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
  DropdownMenuSub,
  DropdownMenuSubTrigger,
  DropdownMenuPortal,
  DropdownMenuSubContent,
} from "@/components/ui/dropdown-menu";

interface ExploreNodeProps {
  node: DisplayTask;
  position: { x: number; y: number };
  parentPosition: { x: number | null; y: number | null };
  isExpanded: boolean;
  onToggleExpand: () => void;
  onRemove: (nodeId: string) => void;
  onViewDetails: (nodeId: string) => void;
  onSaveDetails: (updatedTask: DisplayTask) => void;
  onBreakDown: (node: DisplayTask) => void;
  onSimplify: (node: DisplayTask) => void;
  level: number;
  isForExport?: boolean;
}

const levelColorClasses = [
    "bg-slate-800/80 border-slate-700/50 hover:bg-slate-700/80 text-slate-100", // Level 0
    "bg-sky-900/80 border-sky-700/60 hover:bg-sky-800/80 text-sky-100",      // Level 1
    "bg-teal-950/80 border-teal-800/60 hover:bg-teal-900/80 text-teal-100",    // Level 2
    "bg-indigo-950/80 border-indigo-800/60 hover:bg-indigo-900/80 text-indigo-100",// Level 3
    "bg-purple-950/80 border-purple-800/60 hover:bg-purple-900/80 text-purple-100",// Level 4
    "bg-pink-950/80 border-pink-800/60 hover:bg-pink-900/80 text-pink-100"      // Level 5+
];

const levelIcons = [
  { icon: Lightbulb, animationClass: 'animate-card-zap' }, // Use zap for lightbulb glow
  { icon: Zap, animationClass: 'animate-card-zap' },
  { icon: BrainCircuit, animationClass: 'animate-card-brain' },
  { icon: Sparkles, animationClass: 'animate-card-sparkle' },
  { icon: Wand2, animationClass: 'animate-card-wind' },
];

const ExploreNode = React.forwardRef<HTMLDivElement, ExploreNodeProps>(({
    node,
    position,
    parentPosition,
    isExpanded,
    onToggleExpand,
    onRemove,
    onViewDetails,
    onBreakDown,
    onSimplify,
    level,
    isForExport = false,
}, ref) => {
  const hoverTimeoutRef = useRef<NodeJS.Timeout | null>(null);

  const handleMouseEnter = () => {
    if (!isExpanded && node.subtasks && node.subtasks.length > 0) {
      hoverTimeoutRef.current = setTimeout(() => {
        onToggleExpand();
      }, 700); // 700ms delay for "long hover"
    }
  };

  const handleMouseLeave = () => {
    if (hoverTimeoutRef.current) {
      clearTimeout(hoverTimeoutRef.current);
      hoverTimeoutRef.current = null;
    }
  };

  useEffect(() => {
    return () => {
      if (hoverTimeoutRef.current) {
        clearTimeout(hoverTimeoutRef.current);
      }
    };
  }, []);

  const handleSimplifyClick = () => {
    onSimplify(node);
  };

  const handleBreakDownClick = () => {
    if (!isExpanded) onToggleExpand();
    onBreakDown(node);
  }

  const hasSubtasks = node.subtasks && node.subtasks.length > 0;
  const colorClass = levelColorClasses[Math.min(level, levelColorClasses.length - 1)];
  const { icon: IconComponent, animationClass } = levelIcons[level % levelIcons.length];

  const dynamicStyle: React.CSSProperties = {
    position: 'absolute',
    transform: `translate(${position.x}px, ${position.y}px)`,
    width: '256px',
    transition: 'transform 0.5s cubic-bezier(0.25, 1, 0.5, 1)'
  };

  return (
    <div 
      ref={ref} 
      style={dynamicStyle} 
      className="absolute group/node z-10"
      onMouseEnter={handleMouseEnter}
      onMouseLeave={handleMouseLeave}
    >
      <div className="relative w-full h-full">
        <div
          className={cn(
            "relative flex items-center min-h-11 rounded-md border shadow-md transition-all duration-200 overflow-visible",
            "group-hover/node:shadow-xl",
            colorClass,
            animationClass
          )}
        >
          <div className="flex-shrink-0 pl-2 pr-1">
             <IconComponent size={16} className="opacity-70" />
          </div>
          <div
              className="flex-1 min-w-0 text-sm font-semibold px-2 py-2 cursor-pointer h-full flex items-center"
              onClick={() => onViewDetails(node.id)}
              title={node.title}
          >
            {node.title}
          </div>
          
          {/* Quick Actions - Appear on Node Hover */}
          <div className="absolute right-[-10px] top-1/2 -translate-y-1/2 translate-x-full flex items-center gap-1.5 p-1 bg-sky-900/80 border border-sky-700/60 rounded-full opacity-0 group-hover/node:opacity-100 transition-opacity duration-300">
            <Button variant="ghost" size="icon" className="h-7 w-7 rounded-full bg-sky-800/80 hover:bg-sky-700 text-sky-200" title="Share"><Share2 size={14} /></Button>
            <Button variant="ghost" size="icon" className="h-7 w-7 rounded-full bg-sky-800/80 hover:bg-sky-700 text-sky-200" title="Edit" onClick={() => onViewDetails(node.id)}><Edit3 size={14} /></Button>
            <Button variant="ghost" size="icon" className="h-7 w-7 rounded-full bg-sky-800/80 hover:bg-sky-700 text-sky-200" title="Complete"><CheckCircle2 size={14} /></Button>
          </div>
          
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button variant="ghost" size="icon" className="h-7 w-7 mr-1.5 opacity-60 group-hover/node:opacity-100 flex-shrink-0">
                <MoreVertical size={14} />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" side="bottom">
              <DropdownMenuItem onClick={() => onViewDetails(node.id)}>
                <Edit3 size={14} className="mr-2" /> View/Edit Details
              </DropdownMenuItem>
              <DropdownMenuSub>
                <DropdownMenuSubTrigger>
                  <Wand2 size={14} className="mr-2" /><span>AI Actions</span>
                </DropdownMenuSubTrigger>
                <DropdownMenuPortal>
                  <DropdownMenuSubContent>
                    <DropdownMenuItem onClick={handleBreakDownClick}><Brain size={14} className="mr-2" /> AI Break Down</DropdownMenuItem>
                    <DropdownMenuItem onClick={handleSimplifyClick}><Zap size={14} className="mr-2" /> AI Simplify</DropdownMenuItem>
                  </DropdownMenuSubContent>
                </DropdownMenuPortal>
              </DropdownMenuSub>
              <DropdownMenuSeparator />
              <DropdownMenuItem onClick={() => onRemove(node.id)} className="text-destructive focus:text-destructive">
                <Trash2 size={14} className="mr-2" /> Remove Node
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
        {hasSubtasks && (
          <button
            onClick={onToggleExpand}
            className="absolute left-[-28px] top-1/2 -translate-y-1/2 h-6 w-6 flex items-center justify-center rounded-full bg-muted hover:bg-accent border text-muted-foreground hover:text-accent-foreground z-10 opacity-0 group-hover/node:opacity-100 transition-opacity"
            aria-label={isExpanded ? "Collapse node" : "Expand node"}
          >
            {isExpanded ? <ChevronLeft size={16} /> : <ChevronRight size={16} />}
          </button>
        )}
      </div>
    </div>
  );
});
ExploreNode.displayName = "ExploreNode";

export default ExploreNode;
