// src/components/dashboard/common/SelectionToolbar.tsx
import React from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Button } from '@/components/ui/button';
import { Copy, UserPlus, Trash2, X, Send, File, MessageCircle, Sheet, Bell, Slack, Ticket, CalendarDays, Brain, FileDown } from 'lucide-react';
import { DropdownMenu, DropdownMenuTrigger, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator } from '@/components/ui/dropdown-menu';
import { SiGoogletasks } from "@icons-pack/react-simple-icons";


interface SelectionToolbarProps {
  selectedCount: number;
  onCopy?: () => void;
  onSend?: (format: 'csv' | 'md' | 'pdf') => void; // For exporting
  onAssign?: () => void;
  onSetDueDate?: () => void;
  onDelete?: () => void;
  onClear: () => void;
  onView?: () => void;
  onGenerateBriefs?: () => void; 
  onShareToSlack?: () => void;
  isSlackConnected?: boolean;
  onPushToGoogleTasks?: () => void;
  isGoogleTasksConnected?: boolean;
}

const SelectionToolbar: React.FC<SelectionToolbarProps> = ({
  selectedCount,
  onCopy,
  onSend,
  onAssign,
  onSetDueDate,
  onDelete,
  onClear,
  onView,
  onGenerateBriefs,
  onShareToSlack,
  isSlackConnected,
  onPushToGoogleTasks,
  isGoogleTasksConnected,
}) => {
  const isOpen = selectedCount > 0;

  return (
    <AnimatePresence>
      {isOpen && (
        <motion.div
          initial={{ y: "100%", opacity: 0 }}
          animate={{ y: 0, opacity: 1 }}
          exit={{ y: "100%", opacity: 0 }}
          transition={{ type: 'spring', stiffness: 300, damping: 30 }}
          className="fixed bottom-4 left-1/2 -translate-x-1/2 w-auto z-50"
        >
          <div className="flex items-center gap-2 p-2 rounded-full bg-background border shadow-2xl">
            <div className="flex items-center gap-3 pr-2">
                 <Button variant="ghost" size="icon" onClick={onClear} className="h-8 w-8 rounded-full">
                    <X size={16} />
                </Button>
                <span className="text-sm font-medium text-foreground whitespace-nowrap">
                {selectedCount} item{selectedCount > 1 ? 's' : ''} selected
                </span>
            </div>
            <div className="h-6 border-l border-border" />
            <div className="flex items-center gap-1">
                {onView && (
                    <Button variant="ghost" size="sm" onClick={onView} className="rounded-full">
                        <Ticket size={16} className="mr-2" /> View
                    </Button>
                )}
                 {onGenerateBriefs && (
                    <Button variant="ghost" size="sm" onClick={onGenerateBriefs} className="rounded-full">
                        <Brain size={16} className="mr-2" /> Briefs
                    </Button>
                )}
                {onAssign && (
                    <Button variant="ghost" size="sm" onClick={onAssign} className="rounded-full">
                        <UserPlus size={16} className="mr-2" /> Assign
                    </Button>
                )}
                {onSetDueDate && (
                    <Button variant="ghost" size="sm" onClick={onSetDueDate} className="rounded-full">
                        <CalendarDays size={16} className="mr-2" /> Due Date
                    </Button>
                )}
                
                <DropdownMenu>
                    <DropdownMenuTrigger asChild>
                         <Button variant="ghost" size="sm" className="rounded-full">
                            <Send size={16} className="mr-2" /> Send / Export
                        </Button>
                    </DropdownMenuTrigger>
                    <DropdownMenuContent align="center">
                        {isGoogleTasksConnected && onPushToGoogleTasks && (
                            <>
                                <DropdownMenuItem onSelect={onPushToGoogleTasks}>
                                     <SiGoogletasks className="mr-2 h-4 w-4" />
                                    Push to Google Tasks
                                </DropdownMenuItem>
                                <DropdownMenuSeparator />
                            </>
                        )}
                        {isSlackConnected && onShareToSlack && (
                            <>
                                <DropdownMenuItem onSelect={onShareToSlack}>
                                    <Slack size={14} className="mr-2" /> Share to Slack
                                </DropdownMenuItem>
                                <DropdownMenuSeparator />
                            </>
                        )}
                        {onCopy && <DropdownMenuItem onSelect={onCopy}><Copy size={14} className="mr-2"/> Copy as Text</DropdownMenuItem>}
                        <DropdownMenuItem onSelect={() => onSend?.('pdf')}><FileDown size={14} className="mr-2"/> Export as PDF</DropdownMenuItem>
                        <DropdownMenuItem onSelect={() => onSend?.('csv')}><FileDown size={14} className="mr-2"/> Export as CSV</DropdownMenuItem>
                        <DropdownMenuItem onSelect={() => onSend?.('md')}><FileDown size={14} className="mr-2"/> Export as Markdown</DropdownMenuItem>
                    </DropdownMenuContent>
                </DropdownMenu>

                {onDelete && (
                    <Button variant="ghost" size="sm" onClick={onDelete} className="text-destructive hover:text-destructive rounded-full">
                        <Trash2 size={16} className="mr-2" /> Delete
                    </Button>
                )}
            </div>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
};

export default SelectionToolbar;
