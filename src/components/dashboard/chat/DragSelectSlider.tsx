// src/components/dashboard/chat/DragSelectSlider.tsx
import React, { useState, useRef, useCallback, useEffect } from 'react';
import { cn } from '@/lib/utils';
import { GripVertical } from 'lucide-react';

interface DragSelectSliderProps {
    onSelectionChange: (selectedIds: Set<string>) => void;
    onDragStart: () => void;
    onDragEnd: (event: React.MouseEvent | React.TouchEvent | MouseEvent) => void;
}

const SliderHandleIcon = () => (
    <svg width="32" height="48" viewBox="0 0 32 48" fill="none" xmlns="http://www.w3.org/2000/svg" className="cursor-ns-resize">
      <defs>
        <filter id="glow" x="-50%" y="-50%" width="200%" height="200%">
          <feGaussianBlur stdDeviation="3" result="coloredBlur"/>
          <feMerge>
            <feMergeNode in="coloredBlur"/>
            <feMergeNode in="SourceGraphic"/>
          </feMerge>
        </filter>
      </defs>
      <path d="M16 4C18.2091 4 20 5.79086 20 8V40C20 42.2091 18.2091 44 16 44C13.7909 44 12 42.2091 12 40V8C12 5.79086 13.7909 4 16 4Z" fill="url(#paint0_linear_81_2)"/>
      <path d="M16 4C18.2091 4 20 5.79086 20 8V40C20 42.2091 18.2091 44 16 44C13.7909 44 12 42.2091 12 40V8C12 5.79086 13.7909 4 16 4Z" stroke="white" strokeOpacity="0.2" strokeWidth="1"/>
      <g filter="url(#glow)" fill="hsl(var(--chart-2))">
         <circle cx="8" cy="18" r="2"/>
         <circle cx="24" cy="18" r="2"/>
         <circle cx="8" cy="30" r="2"/>
         <circle cx="24" cy="30" r="2"/>
      </g>
      <defs>
        <linearGradient id="paint0_linear_81_2" x1="16" y1="4" x2="16" y2="44" gradientUnits="userSpaceOnUse">
          <stop stopColor="#4A4A4A"/>
          <stop offset="1" stopColor="#2C2C2C"/>
        </linearGradient>
      </defs>
    </svg>
);


export const DragSelectSlider: React.FC<DragSelectSliderProps> = ({ onSelectionChange, onDragStart, onDragEnd }) => {
    const [isDragging, setIsDragging] = useState(false);
    const [handlePosition, setHandlePosition] = useState(0);
    const [dragStartPosition, setDragStartPosition] = useState(0);
    const sliderRef = useRef<HTMLDivElement>(null);

    const handleMouseDown = useCallback((e: React.MouseEvent) => {
        if (!sliderRef.current) return;
        onDragStart();
        setIsDragging(true);
        const startY = e.clientY - sliderRef.current.getBoundingClientRect().top;
        setHandlePosition(startY);
        setDragStartPosition(startY);
        onSelectionChange(new Set()); // Clear selection on new drag
    }, [onSelectionChange, onDragStart]);

    const handleMouseMove = useCallback((e: React.MouseEvent | MouseEvent) => {
        if (!isDragging || !sliderRef.current) return;
        const newY = e.clientY - sliderRef.current.getBoundingClientRect().top;
        setHandlePosition(newY);

        const scrollContainer = document.getElementById('suggestion-scroll-area')?.querySelector('div:first-child') as HTMLElement;
        if (!scrollContainer) return;
        
        const sliderRect = sliderRef.current.getBoundingClientRect();
        const start = Math.min(dragStartPosition, newY) + sliderRect.top;
        const end = Math.max(dragStartPosition, newY) + sliderRect.top;
        
        const newSelectedIds = new Set<string>();
        const allTasks = scrollContainer.querySelectorAll('[data-task-id]');
        
        allTasks.forEach(taskEl => {
            const taskRect = taskEl.getBoundingClientRect();
            const taskId = taskEl.getAttribute('data-task-id');
            const isIntersecting = taskRect.top < end && taskRect.bottom > start;

            if (taskId && isIntersecting) {
                newSelectedIds.add(taskId);
            }
        });
        
        onSelectionChange(newSelectedIds);

    }, [isDragging, dragStartPosition, onSelectionChange]);

    const handleMouseUp = useCallback((e: React.MouseEvent | MouseEvent) => {
        if (isDragging) {
            setIsDragging(false);
            onDragEnd(e);
        }
    }, [isDragging, onDragEnd]);

    useEffect(() => {
        const handleMouseUpGlobal = (e: MouseEvent) => {
            if (isDragging) {
                onDragEnd(e as any);
                setIsDragging(false);
            }
        };

        const handleMouseMoveGlobal = (e: MouseEvent) => {
            if (isDragging) {
                handleMouseMove(e as any);
            }
        }

        window.addEventListener('mousemove', handleMouseMoveGlobal);
        window.addEventListener('mouseup', handleMouseUpGlobal);
        return () => {
            window.removeEventListener('mousemove', handleMouseMoveGlobal);
            window.removeEventListener('mouseup', handleMouseUpGlobal);
        };
    }, [isDragging, handleMouseMove, onDragEnd]);
    
    const trailTop = Math.min(dragStartPosition, handlePosition);
    const trailHeight = Math.abs(handlePosition - dragStartPosition);

    return (
        <div 
            ref={sliderRef}
            className="w-8 flex-shrink-0 relative cursor-ns-resize"
            onMouseDown={handleMouseDown}
        >
             {/* Slider Track */}
            <div className="absolute top-0 left-1/2 -translate-x-1/2 w-1 h-full bg-border/20 rounded-full" />
            
            {/* Trail */}
            {isDragging && (
                 <div 
                    className="absolute left-1/2 -translate-x-1/2 w-2 rounded-full"
                    style={{ 
                        top: `${trailTop}px`, 
                        height: `${trailHeight}px`,
                        background: 'radial-gradient(circle at top, hsl(var(--chart-2)), hsl(var(--chart-3)/0.8), hsl(var(--chart-4)/0.7))',
                        boxShadow: '0 0 8px hsl(var(--chart-2)/0.6)'
                    }}
                />
            )}
            {/* Handle */}
             <div 
                className="absolute left-1/2 -translate-x-1/2 h-12 w-8 flex items-center justify-center handle"
                style={{ 
                    transform: `translateY(${handlePosition - 24}px)`,
                    opacity: isDragging ? 1 : 0,
                    transition: 'opacity 0.2s ease-in-out'
                }}
            >
                <SliderHandleIcon />
            </div>
        </div>
    );
};
