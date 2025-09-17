
// src/components/dashboard/explore/ExploreNode.tsx
"use client";

import React, { useState, useEffect, forwardRef, useRef } from 'react';
import type { ExtractedTaskSchema as DisplayTask } from '@/types/chat';
import { cn } from '@/lib/utils';
import { Button } from '@/components/ui/button';
import { Trash2, Edit3, Brain, Zap, ChevronLeft, ChevronRight, MoreVertical, Wand2, Lightbulb, Sparkles, BrainCircuit } from 'lucide-react';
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
  onViewDetails: (node: DisplayTask) => void;
  onBreakDown: (node: DisplayTask) => void;
  onSimplify: (node: DisplayTask) => void;
  level: number;
  isForExport?: boolean;
}

const levelColorClasses = [
    "bg-slate-100 border-slate-300 hover:bg-slate-200 text-slate-800 dark:bg-slate-800/80 dark:border-slate-700/50 dark:hover:bg-slate-700/80 dark:text-slate-100", // Level 0
    "bg-sky-100 border-sky-300 hover:bg-sky-200 text-sky-800 dark:bg-sky-900/80 dark:border-sky-700/60 dark:hover:bg-sky-800/80 dark:text-sky-100",      // Level 1
    "bg-teal-50 border-teal-200 hover:bg-teal-100 text-teal-800 dark:bg-teal-950/80 dark:border-teal-800/60 dark:hover:bg-teal-900/80 dark:text-teal-100",    // Level 2
    "bg-indigo-100 border-indigo-200 hover:bg-indigo-200 text-indigo-800 dark:bg-indigo-950/80 dark:border-indigo-800/60 dark:hover:bg-indigo-900/80 dark:text-indigo-100",// Level 3
    "bg-purple-100 border-purple-200 hover:bg-purple-200 text-purple-800 dark:bg-purple-950/80 dark:border-purple-800/60 dark:hover:bg-purple-900/80 dark:text-purple-100",// Level 4
    "bg-pink-100 border-pink-200 hover:bg-pink-200 text-pink-800 dark:bg-pink-950/80 dark:border-pink-800/60 dark:hover:bg-pink-900/80 dark:text-pink-100"      // Level 5+
];

// Array of icons for different levels, with associated animation classes
const levelIcons = [
  { icon: Lightbulb, animationClass: '' }, // Level 0 has default glow
  { icon: Zap, animationClass: 'animate-card-zap' },
  { icon: BrainCircuit, animationClass: 'animate-card-brain' },
  { icon: Sparkles, animationClass: 'animate-card-sparkle' },
  { icon: Wand2, animationClass: 'animate-card-wind' },
];


const ExploreNode = forwardRef<HTMLDivElement, ExploreNodeProps>(({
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
  const [currentPosition, setCurrentPosition] = useState({ x: parentPosition.x ?? position.x, y: parentPosition.y ?? position.y });
  const [currentOpacity, setCurrentOpacity] = useState(isForExport ? 1 : 0);
  const containerRef = useRef<HTMLDivElement>(null);
  const hoverTimeoutRef = useRef<NodeJS.Timeout | null>(null);


  useEffect(() => {
    if (isForExport) {
        setCurrentPosition(position);
        return;
    }
    const timer = setTimeout(() => {
        setCurrentPosition(position);
        setCurrentOpacity(1);
    }, 50); 
    return () => clearTimeout(timer);
  }, [position, isForExport]);

  const handleMouseEnter = () => {
    if (node.subtasks && node.subtasks.length > 0 && !isExpanded) {
      hoverTimeoutRef.current = setTimeout(() => {
        onToggleExpand();
      }, 500); // 0.5 seconds delay
    }
  };

  const handleMouseLeave = () => {
    if (hoverTimeoutRef.current) {
      clearTimeout(hoverTimeoutRef.current);
      hoverTimeoutRef.current = null;
    }
  };

  const handleSimplifyClick = () => {
    setCurrentOpacity(0);
    setTimeout(() => {
        onSimplify(node);
    }, 300);
  };

  const handleBreakDownClick = () => {
    if (!isExpanded) {
        onToggleExpand();
    }
    onBreakDown(node);
  }

  const hasSubtasks = node.subtasks && node.subtasks.length > 0;
  const colorClass = levelColorClasses[Math.min(level, levelColorClasses.length - 1)];

  // Select an icon and its animation based on the level
  const { icon: IconComponent, animationClass } = levelIcons[level % levelIcons.length];

  const dynamicStyle: React.CSSProperties = isForExport ? {
    position: 'absolute',
    left: position.x,
    top: position.y,
    width: '256px',
    opacity: 1,
  } : {
    position: 'absolute',
    transform: `translate(${currentPosition.x}px, ${currentPosition.y}px)`,
    opacity: currentOpacity,
    transition: 'transform 0.5s cubic-bezier(0.25, 1, 0.5, 1), opacity 0.3s ease-out',
    width: '256px',
  };
  
    useEffect(() => {
    const el = containerRef.current;
    if (!el || isForExport) return;

    const onMouseMove = (e: MouseEvent) => {
      const { left, top, width, height } = el.getBoundingClientRect();
      const x = e.clientX - left - width / 2;
      const y = e.clientY - top - height / 2;
      const rotateX = (y / height) * -20;
      const rotateY = (x / width) * 20;
      el.style.setProperty('--rotate-x', `${rotateX}deg`);
      el.style.setProperty('--rotate-y', `${rotateY}deg`);
    };

    const onMouseLeave = () => {
      el.style.setProperty('--rotate-x', `0deg`);
      el.style.setProperty('--rotate-y', `0deg`);
    };

    el.addEventListener('mousemove', onMouseMove);
    el.addEventListener('mouseleave', onMouseLeave);

    return () => {
      el.removeEventListener('mousemove', onMouseMove);
      el.removeEventListener('mouseleave', onMouseLeave);
    };
  }, [isForExport]);



  return (
    <div
      ref={ref}
      style={dynamicStyle}
      className="absolute perspective-container group/node"
      onMouseEnter={handleMouseEnter}
      onMouseLeave={handleMouseLeave}
    >
        <div ref={containerRef} className="relative w-full three-d-card">
             {hasSubtasks && isExpanded && (
                <div 
                  className="absolute top-[-15px] left-[-25px] z-20 group-hover/node:scale-125 transition-transform duration-300"
                  style={{ animationDelay: `${level * 100}ms` }}
                >
                    <IconComponent size={24} className="text-yellow-400 drop-shadow-[0_0_8px_rgba(250,204,21,0.9)] animate-wave-breath" style={{ animationDuration: '2.5s' }} />
                </div>
            )}
            <div
                className={cn(
                    "relative flex items-center min-h-11 rounded-md border shadow-md transition-all duration-200 overflow-hidden",
                    "group-hover/node:shadow-xl",
                    colorClass,
                    isExpanded && animationClass // Apply animation class when expanded
                )}
            >
                <div
                    className="flex-1 min-w-0 text-sm font-semibold px-3 py-2 cursor-pointer h-full flex items-center"
                    onClick={() => onViewDetails(node)}
                    title={node.title}
                >
                   {node.title}
                </div>
                <DropdownMenu>
                  <DropdownMenuTrigger asChild>
                    <Button variant="ghost" size="icon" className="h-7 w-7 mr-1.5 opacity-60 group-hover/node:opacity-100 flex-shrink-0">
                      <MoreVertical size={14} />
                    </Button>
                  </DropdownMenuTrigger>
                  <DropdownMenuContent align="end" side="bottom">
                    <DropdownMenuItem onClick={() => onViewDetails(node)}>
                      <Edit3 size={14} className="mr-2" /> View/Edit Details
                    </DropdownMenuItem>
                     <DropdownMenuSub>
                        <DropdownMenuSubTrigger>
                            <Wand2 size={14} className="mr-2" />
                            <span>AI Actions</span>
                        </DropdownMenuSubTrigger>
                        <DropdownMenuPortal>
                            <DropdownMenuSubContent>
                                <DropdownMenuItem onClick={handleBreakDownClick}>
                                    <Brain size={14} className="mr-2" /> AI Break Down
                                </DropdownMenuItem>
                                <DropdownMenuItem onClick={handleSimplifyClick}>
                                    <Zap size={14} className="mr-2" /> AI Simplify
                                </DropdownMenuItem>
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
  );
});
ExploreNode.displayName = "ExploreNode";

export default ExploreNode;
