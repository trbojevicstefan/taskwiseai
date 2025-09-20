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
    <svg width="24" height="24" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg" className="text-orange-400">
        <path d="M12 5C12.5523 5 13 5.44772 13 6V18C13 18.5523 12.5523 19 12 19C11.4477 19 11 18.5523 11 18V6C11 5.44772 11.4477 5 12 5Z" fill="currentColor" fillOpacity="0.5"/>
        <path d="M5 10V14C5 14.5523 5.44772 15 6 15H8C8.55228 15 9 14.5523 9 14V10C9 9.44772 8.55228 9 8 9H6C5.44772 9 5 9.44772 5 10Z" fill="currentColor"/>
        <path d="M15 10V14C15 14.5523 15.4477 15 16 15H18C18.5523 15 19 14.5523 19 14V10C19 9.44772 18.5523 9 18 9H16C15.4477 9 15 9.44772 15 10Z" fill="currentColor"/>
    </svg>
);


export const DragSelectSlider: React.FC<DragSelectSliderProps> = ({ onSelectionChange, onDragStart, onDragEnd }) => {
    const [isDragging, setIsDragging] = useState(false);
    const [handlePosition, setHandlePosition] = useState(0);
    const [dragStartPosition, setDragStartPosition] = useState(0);
    const sliderRef = useRef<HTMLDivElement>(null);
    const trailRef = useRef<HTMLDivElement>(null);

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
            className="w-8 bg-muted/20 border-r relative cursor-ns-resize"
            onMouseDown={handleMouseDown}
        >
            {isDragging && (
                 <>
                    <div 
                        ref={trailRef}
                        className="absolute left-0 w-full bg-orange-400/20"
                        style={{ top: `${trailTop}px`, height: `${trailHeight}px` }}
                    />
                    <div 
                        className="absolute left-0 w-full h-8 flex items-center justify-center cursor-grabbing handle"
                        style={{ transform: `translateY(${handlePosition - 16}px)`}}
                    >
                        <SliderHandleIcon />
                    </div>
                </>
            )}
        </div>
    );
};
