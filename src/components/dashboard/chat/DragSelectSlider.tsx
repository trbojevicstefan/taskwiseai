// src/components/dashboard/chat/DragSelectSlider.tsx
import React, { useState, useRef, useCallback } from 'react';
import { cn } from '@/lib/utils';

interface DragSelectSliderProps {
    onSelectionChange: (selectedIds: Set<string>) => void;
    onDragStart: () => void;
    onDragEnd: (event: MouseEvent | TouchEvent) => void;
}

const SliderHandleIcon = () => (
    <svg width="24" height="48" viewBox="0 0 24 48" fill="none" xmlns="http://www.w3.org/2000/svg" className="cursor-ns-resize drop-shadow-lg">
        <path d="M2 10C2 8.89543 2.89543 8 4 8H20C21.1046 8 22 8.89543 22 10V38C22 39.1046 21.1046 40 20 40H4C2.89543 40 2 39.1046 2 38V10Z" fill="hsl(var(--background))" />
        <path d="M1 12C1 10.3431 2.34315 9 4 9H20C21.6569 9 23 10.3431 23 12V20H1V12Z" fill="hsl(var(--muted))" />
        <rect x="4" y="23" width="16" height="2" rx="1" fill="hsl(var(--muted-foreground))" />
        <path d="M2 10C2 8.89543 2.89543 8 4 8H20C21.1046 8 22 8.89543 22 10V11H2V10Z" fill="white" fillOpacity="0.1" />
    </svg>
);


export const DragSelectSlider: React.FC<DragSelectSliderProps> = ({ onSelectionChange, onDragStart, onDragEnd }) => {
    const [isDragging, setIsDragging] = useState(false);
    const [handlePosition, setHandlePosition] = useState(24);
    const [dragStartPosition, setDragStartPosition] = useState(0);
    const sliderRef = useRef<HTMLDivElement>(null);
    const trailRef = useRef<HTMLDivElement>(null);
    const scrollIntervalRef = useRef<NodeJS.Timeout | null>(null);
    const animationFrameRef = useRef<number | null>(null);

    const stopScrolling = useCallback(() => {
      if (scrollIntervalRef.current) {
        clearInterval(scrollIntervalRef.current);
        scrollIntervalRef.current = null;
      }
    }, []);

    const updateSelection = useCallback(() => {
      if (!trailRef.current) return;
      const scrollContainer = document.getElementById('suggestion-scroll-area');
      if (!scrollContainer) return;

      const trailRect = trailRef.current.getBoundingClientRect();
      const newSelectedIds = new Set<string>();

      const taskElements = scrollContainer.querySelectorAll('[data-task-id]');
      taskElements.forEach(taskEl => {
          const taskRect = taskEl.getBoundingClientRect();
          if (taskRect.top < trailRect.bottom && taskRect.bottom > trailRect.top) {
              const taskId = (taskEl as HTMLElement).getAttribute('data-task-id');
              if (taskId) {
                  newSelectedIds.add(taskId);
              }
          }
      });
      onSelectionChange(newSelectedIds);
    }, [onSelectionChange]);

    const handleMouseMove = useCallback((e: MouseEvent) => {
        if (animationFrameRef.current) {
          cancelAnimationFrame(animationFrameRef.current);
        }
        animationFrameRef.current = requestAnimationFrame(() => {
            if (!sliderRef.current) return;
            const sliderRect = sliderRef.current.getBoundingClientRect();
            let newY = e.clientY - sliderRect.top;
            newY = Math.max(0, Math.min(newY, sliderRect.height));
            setHandlePosition(newY);

            const scrollContainer = document.getElementById('suggestion-scroll-area')?.querySelector('div:first-child') as HTMLElement;
            if (scrollContainer) {
                const containerRect = scrollContainer.getBoundingClientRect();
                const scrollThreshold = 60;
                stopScrolling();
                if (e.clientY < containerRect.top + scrollThreshold) {
                    scrollIntervalRef.current = setInterval(() => {
                        scrollContainer.scrollTop -= 20;
                        updateSelection();
                    }, 20);
                } else if (e.clientY > containerRect.bottom - scrollThreshold) {
                    scrollIntervalRef.current = setInterval(() => {
                        scrollContainer.scrollTop += 20;
                        updateSelection();
                    }, 20);
                }
            }
            updateSelection();
        });
    }, [stopScrolling, updateSelection]);

    const handleMouseUp = useCallback((e: MouseEvent) => {
        setIsDragging(false);
        stopScrolling();
        if (animationFrameRef.current) {
            cancelAnimationFrame(animationFrameRef.current);
        }
        window.removeEventListener('mousemove', handleMouseMove);
        window.removeEventListener('mouseup', handleMouseUp);
        document.body.style.userSelect = '';
        onDragEnd(e);
    }, [handleMouseMove, onDragEnd, stopScrolling]);

    const handleMouseDown = useCallback((e: React.MouseEvent) => {
        if (!sliderRef.current) return;
        
        setIsDragging(true);
        const startY = e.clientY - sliderRef.current.getBoundingClientRect().top;
        setHandlePosition(startY);
        setDragStartPosition(startY);
        
        onDragStart();
        onSelectionChange(new Set()); 

        window.addEventListener('mousemove', handleMouseMove);
        window.addEventListener('mouseup', handleMouseUp);
        document.body.style.userSelect = 'none';
    }, [onDragStart, onSelectionChange, handleMouseMove, handleMouseUp]);
    
    const trailTop = Math.min(dragStartPosition, handlePosition);
    const trailHeight = Math.abs(handlePosition - dragStartPosition);

    return (
        <div 
            ref={sliderRef}
            className="w-8 flex-shrink-0 relative cursor-ns-resize"
            onMouseDown={handleMouseDown}
        >
            <div className="absolute top-0 left-1/2 -translate-x-1/2 w-[2px] h-full bg-border/20 rounded-full" />
            <div className="absolute top-0 left-1/2 -translate-x-1/2 w-full h-full flex flex-col justify-between py-6">
                {Array.from({ length: 20 }).map((_, i) => (
                  <div key={i} className="w-full h-px bg-border/30" />
                ))}
            </div>
            
            {isDragging && (
                 <div 
                    ref={trailRef}
                    className="absolute left-1/2 -translate-x-1/2 w-2 rounded-full"
                    style={{ 
                        top: `${trailTop}px`, 
                        height: `${trailHeight}px`,
                        background: 'linear-gradient(to bottom, hsl(var(--chart-2)/0.9), hsl(var(--chart-3)/0.7), hsl(var(--chart-4)/0.6))',
                        boxShadow: '0 0 12px hsl(var(--chart-2)/0.7)'
                    }}
                />
            )}
             <div 
                className="absolute left-1/2 -translate-x-1/2 h-12 w-6 flex items-center justify-center handle transition-opacity duration-200"
                style={{ 
                    top: `calc(${handlePosition}px - 24px)`,
                }}
            >
                <SliderHandleIcon />
            </div>
        </div>
    );
};
