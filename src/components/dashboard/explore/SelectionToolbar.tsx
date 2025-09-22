// src/components/dashboard/explore/SelectionToolbar.tsx
import React from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Button } from '@/components/ui/button';
import { Copy, UserPlus, Trash2, X, Send, File, MessageCircle, Sheet, Bell, Slack, Ticket } from 'lucide-react';
import { DropdownMenu, DropdownMenuTrigger, DropdownMenuContent, DropdownMenuItem } from '@/components/ui/dropdown-menu';

interface SelectionToolbarProps {
  selectedCount: number;
  onCopy: () => void;
  onSend: () => void;
  onAssign: () => void;
  onDelete: () => void;
  onClear: () => void;
  onView: () => void;
}

const SelectionToolbar: React.FC<SelectionToolbarProps> = ({
  selectedCount,
  onCopy,
  onSend,
  onAssign,
  onDelete,
  onClear,
  onView,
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
                <Button variant="ghost" size="sm" onClick={onView} className="rounded-full">
                    <Ticket size={16} className="mr-2" /> View
                </Button>
                <Button variant="ghost" size="sm" onClick={onCopy} className="rounded-full">
                    <Copy size={16} className="mr-2" /> Copy
                </Button>
                 <DropdownMenu>
                    <DropdownMenuTrigger asChild>
                       <Button variant="ghost" size="sm" className="rounded-full">
                           <Send size={16} className="mr-2" /> Send
                       </Button>
                    </DropdownMenuTrigger>
                    <DropdownMenuContent>
                        <DropdownMenuItem><Slack size={14} className="mr-2" /> Slack</DropdownMenuItem>
                        <DropdownMenuItem><MessageCircle size={14} className="mr-2" /> Email</DropdownMenuItem>
                        <DropdownMenuItem><File size={14} className="mr-2" /> Notion</DropdownMenuItem>
                        <DropdownMenuItem><Sheet size={14} className="mr-2" /> Google Docs</DropdownMenuItem>
                        <DropdownMenuItem><Bell size={14} className="mr-2" /> Google Sheets</DropdownMenuItem>
                    </DropdownMenuContent>
                </DropdownMenu>
                <Button variant="ghost" size="sm" onClick={onAssign} className="rounded-full">
                    <UserPlus size={16} className="mr-2" /> Assign
                </Button>
                <Button variant="ghost" size="sm" onClick={onDelete} className="text-destructive hover:text-destructive rounded-full">
                    <Trash2 size={16} className="mr-2" /> Delete
                </Button>
            </div>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
};

export default SelectionToolbar;
