// src/components/dashboard/chat/DragSelectSlider.tsx
import React, { useState, useRef, useCallback, useEffect } from 'react';
import { cn } from '@/lib/utils';
import { GripVertical } from 'lucide-react';

interface DragSelectSliderProps {
    onSelectionChange: (selectedIds: Set<string>) => void;
    onDragEnd: (event: React.MouseEvent | React.TouchEvent | MouseEvent) => void;
}

export const DragSelectSlider: React.FC<DragSelectSliderProps> = ({ onSelectionChange, onDragEnd }) => {
    const [isDragging, setIsDragging] = useState(false);
    const [handlePosition, setHandlePosition] = useState(0);
    const [dragStartPosition, setDragStartPosition] = useState(0);
    const sliderRef = useRef<HTMLDivElement>(null);
    const trailRef = useRef<HTMLDivElement>(null);

    const handleMouseDown = useCallback((e: React.MouseEvent) => {
        if (!sliderRef.current) return;
        setIsDragging(true);
        const startY = e.clientY - sliderRef.current.getBoundingClientRect().top;
        setHandlePosition(startY);
        setDragStartPosition(startY);
        onSelectionChange(new Set()); // Clear selection on new drag
    }, [onSelectionChange]);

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
                setIsDragging(false);
                onDragEnd(e as any);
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
    }, [isDragging, handleMouseMove, handleMouseUp, onDragEnd]);
    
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
                        <GripVertical className="text-orange-400"/>
                    </div>
                </>
            )}
        </div>
    );
};
