
// src/components/dashboard/chat/RadialMenu.tsx
import React, { useEffect, useRef } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { UserPlus, CalendarDays, ExternalLink, Share2, X } from 'lucide-react';

interface RadialMenuProps {
  state: { open: boolean; x: number; y: number };
  onClose: () => void;
  onAssign: () => void;
  onSetDueDate: () => void;
  onShare: () => void;
  onExport: (format: 'md' | 'csv' | 'pdf') => void;
}

const menuItems = [
  { icon: UserPlus, label: 'Assign', action: 'onAssign' },
  { icon: CalendarDays, label: 'Due Date', action: 'onSetDueDate' },
  { icon: Share2, label: 'Share', action: 'onShare' },
  { icon: ExternalLink, label: 'Export', action: 'onExport' },
];

const RADIUS = 80;

export const RadialMenu: React.FC<RadialMenuProps> = ({ state, onClose, onAssign, onSetDueDate, onShare, onExport }) => {
  const menuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handleEscape = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        onClose();
      }
    };
    const handleClickOutside = (event: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(event.target as Node)) {
        onClose();
      }
    };

    if (state.open) {
      document.addEventListener('keydown', handleEscape);
      document.addEventListener('mousedown', handleClickOutside);
    }

    return () => {
      document.removeEventListener('keydown', handleEscape);
      document.removeEventListener('mousedown', handleClickOutside);
    };
  }, [state.open, onClose]);

  const handleAction = (actionKey: string) => {
    switch (actionKey) {
      case 'onAssign': onAssign(); break;
      case 'onSetDueDate': onSetDueDate(); break;
      case 'onShare': onShare(); break;
      case 'onExport': onExport('md'); break; // Default to md for now
    }
    onClose();
  };

  return (
    <AnimatePresence>
      {state.open && (
        <div
          ref={menuRef}
          className="fixed z-50"
          style={{
            left: state.x,
            top: state.y,
            transform: 'translate(-50%, -50%)',
          }}
        >
          <motion.div
            initial={{ scale: 0.5, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            exit={{ scale: 0.5, opacity: 0 }}
            transition={{ type: 'spring', stiffness: 400, damping: 25 }}
            className="relative w-40 h-40"
          >
            {menuItems.map((item, index) => {
              const angle = (index / menuItems.length) * 2 * Math.PI - (Math.PI / 2);
              const x = RADIUS * Math.cos(angle);
              const y = RADIUS * Math.sin(angle);
              return (
                <motion.button
                  key={item.label}
                  initial={{ x: 0, y: 0, scale: 0 }}
                  animate={{ x, y, scale: 1 }}
                  exit={{ scale: 0 }}
                  transition={{ type: 'spring', stiffness: 300, damping: 20, delay: 0.05 * index }}
                  onClick={() => handleAction(item.action)}
                  className="absolute left-1/2 top-1/2 -ml-6 -mt-6 gem-icon-button w-12 h-12 bg-primary/80 backdrop-blur-md"
                  title={item.label}
                >
                  <item.icon className="h-6 w-6 text-primary-foreground" />
                </motion.button>
              );
            })}
            <motion.button
              initial={{ scale: 0 }}
              animate={{ scale: 1 }}
              exit={{ scale: 0 }}
              transition={{ type: 'spring', stiffness: 500, damping: 30, delay: 0.1 }}
              className="absolute left-1/2 top-1/2 -ml-5 -mt-5 gem-icon-button w-10 h-10 bg-destructive"
              onClick={onClose}
              title="Close"
            >
              <X className="h-5 w-5 text-destructive-foreground" />
            </motion.button>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
};
