// src/components/dashboard/explore/SessionCard.tsx
import React, { useState } from 'react';
import type { ChatSession, ExtractedTaskSchema } from '@/types/chat';
import { Card, CardHeader, CardTitle, CardContent } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { AnimatePresence, motion } from 'framer-motion';
import TaskItem from './TaskItem';
import { ChevronDown, Flame } from 'lucide-react';
import { cn } from '@/lib/utils';

const getTaskAndAllDescendantIds = (task: any): string[] => {
  const ids = [task.id];
  if (task.subtasks) {
    task.subtasks.forEach((sub: any) => ids.push(...getTaskAndAllDescendantIds(sub)));
  }
  return ids;
};

interface SessionCardProps {
  session: ChatSession;
  selectedTaskIds: Set<string>;
  onToggleSession: (session: ChatSession, isSelected: boolean) => void;
  onToggleTask: (taskId: string, isSelected: boolean) => void;
  onViewDetails: (task: ExtractedTaskSchema, session: ChatSession) => void;
  isExpanded: boolean;
}

const SessionCard: React.FC<SessionCardProps> = ({ session, selectedTaskIds, onToggleSession, onToggleTask, onViewDetails, isExpanded }) => {
  const [isTasksVisible, setIsTasksVisible] = useState(true);

  const allTaskIdsInSession = session.suggestedTasks.flatMap(getTaskAndAllDescendantIds);
  const selectedTaskCount = allTaskIdsInSession.filter(id => selectedTaskIds.has(id)).length;
  
  const areAllTasksInSessionSelected = allTaskIdsInSession.length > 0 && selectedTaskCount === allTaskIdsInSession.length;

  const handleToggleSession = (e: React.MouseEvent) => {
    e.stopPropagation();
    onToggleSession(session, !areAllTasksInSessionSelected);
  };
  
  return (
     <Card className="shadow-md bg-neutral-800/50 border border-neutral-700/80 flex flex-col text-white">
      <CardHeader 
        className="p-3 flex flex-row items-center justify-between space-y-0 cursor-pointer"
        onClick={() => setIsTasksVisible(!isTasksVisible)}
      >
        <div className={cn("flex items-center gap-2 min-w-0 flex-1")}>
            <div className="flex items-center gap-2">
                <ChevronDown className={cn("h-4 w-4 transition-transform text-muted-foreground", !isTasksVisible && "-rotate-90")} />
                <CardTitle className={cn("text-sm font-semibold truncate")} title={session.title}>
                  {`Chat: ${session.title}`}
                </CardTitle>
            </div>
            <Badge variant="secondary" className="font-mono text-xs bg-neutral-700 text-neutral-300">
              {selectedTaskCount > 0
                ? `${selectedTaskCount}/${allTaskIdsInSession.length}`
                : allTaskIdsInSession.length}
            </Badge>
        </div>
        <div className="flex items-center space-x-2" onClick={handleToggleSession}>
          <button
              className={cn(
                  "flame-button",
                  areAllTasksInSessionSelected && "is-lit",
              )}
              aria-label='Select all tasks in session'
          >
              <Flame className="flame-icon text-neutral-400" />
          </button>
        </div>
      </CardHeader>
      <AnimatePresence initial={false}>
        {isTasksVisible && (
          <motion.div
            key="content"
            initial="collapsed"
            animate="open"
            exit="collapsed"
            variants={{
              open: { opacity: 1, height: "auto" },
              collapsed: { opacity: 0, height: 0 }
            }}
            transition={{ duration: 0.3, ease: "easeInOut" }}
            className="overflow-hidden"
          >
            {session.suggestedTasks && session.suggestedTasks.length > 0 && (
              <CardContent className="p-3 border-t border-neutral-700/80">
                <div className="space-y-1 text-sm">
                  {session.suggestedTasks.map((task: ExtractedTaskSchema) => (
                    <TaskItem key={task.id} task={task} selectedIds={selectedTaskIds} onToggle={onToggleTask} onViewDetails={(task) => onViewDetails(task, session)} />
                  ))}
                </div>
              </CardContent>
            )}
          </motion.div>
        )}
      </AnimatePresence>
    </Card>
  );
};

export default SessionCard;
