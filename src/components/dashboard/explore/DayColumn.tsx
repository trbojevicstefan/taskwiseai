// src/components/dashboard/explore/DayColumn.tsx
import React from 'react';
import type { DayData, ChatSession } from './types';
import { format } from 'date-fns';
import { cn } from '@/lib/utils';
import { motion, AnimatePresence } from 'framer-motion';
import { ScrollArea } from '@/components/ui/scroll-area';
import SessionCard from './SessionCard';
import type { ExtractedTaskSchema } from '@/types/chat';

interface DayColumnProps {
  day: DayData;
  isActive: boolean;
  onHoverStart: () => void;
  onHoverEnd: () => void;
  selectedTaskIds: Set<string>;
  onToggleTask: (taskId: string, isSelected: boolean) => void;
  onToggleSession: (session: any, isSelected: boolean) => void;
  onToggleDay: (day: DayData, isSelected: boolean) => void;
  onViewDetails: (task: ExtractedTaskSchema, session: ChatSession) => void;
}

const getHeatColor = (count: number) => {
  if (count === 0) return "bg-gray-400/50";
  if (count < 20) return "bg-yellow-400";
  if (count < 100) return "bg-orange-500";
  return "bg-red-600";
};

const DayColumn: React.FC<DayColumnProps> = ({ 
    day, 
    isActive, 
    onHoverStart, 
    onHoverEnd, 
    selectedTaskIds, 
    onToggleTask, 
    onToggleSession, 
    onToggleDay, 
    onViewDetails 
}) => {
  
  return (
    <motion.div
        layout
        onHoverStart={onHoverStart}
        onHoverEnd={onHoverEnd}
        onClick={onHoverStart} // For mobile tap
        className="relative flex flex-col items-center justify-center border-r border-neutral-700 cursor-pointer overflow-hidden h-full"
        animate={{
            flex: isActive ? 5 : day.tasks === 0 ? 0.5 : 1,
            boxShadow: isActive ? "0 0 30px rgba(255,140,0,0.6)" : "0 0 0px rgba(0,0,0,0)",
        }}
        transition={{ type: "spring", stiffness: 200, damping: 20 }}
    >
        <div className="absolute top-4 text-xs opacity-70">{format(day.date, 'E')}</div>
        <motion.div
            className={cn("w-6 h-6 rounded-full", getHeatColor(day.totalTasks))}
            animate={{ scale: isActive ? 1.5 : 1 }}
            transition={{ type: "spring", stiffness: 200, damping: 15 }}
        />
        <AnimatePresence>
            {isActive && (
            <motion.div
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -20, transition: { duration: 0.2 } }}
                transition={{ duration: 0.3 }}
                className="absolute top-20 bottom-4 w-full px-2"
            >
                <div className="text-center mb-4">
                    <p className="text-lg font-semibold">{day.totalTasks} Tasks</p>
                    <p className="text-sm font-bold">{format(day.date, 'MMMM d')}</p>
                </div>
                <ScrollArea className="h-full">
                    <div className="p-1 space-y-4">
                        {day.sessions.map(session => (
                            <SessionCard
                                key={session.id}
                                session={session}
                                selectedTaskIds={selectedTaskIds}
                                onToggleSession={onToggleSession}
                                onToggleTask={onToggleTask}
                                onViewDetails={onViewDetails}
                                isExpanded={isActive}
                            />
                        ))}
                    </div>
                </ScrollArea>
            </motion.div>
            )}
        </AnimatePresence>
    </motion.div>
  );
};

export default DayColumn;
