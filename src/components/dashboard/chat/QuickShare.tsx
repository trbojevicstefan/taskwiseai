// src/components/dashboard/chat/QuickShare.tsx
"use client";

import React from 'react';
import type { ExtractedTaskSchema } from '@/types/chat';
import { Button } from '@/components/ui/button';
import { MessageSquare, Mail, Phone, Share2 } from 'lucide-react';
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import { cn } from '@/lib/utils';

type ShareDestination = 'slack' | 'email' | 'sms';

interface QuickShareProps {
  task: ExtractedTaskSchema;
  onShare: (destination: ShareDestination, task: ExtractedTaskSchema) => void;
  className?: string;
}

const shareOptions: { destination: ShareDestination, icon: React.ElementType, color: string }[] = [
    { destination: 'slack', icon: MessageSquare, color: 'hover:bg-[#4A154B] hover:text-white' },
    { destination: 'email', icon: Mail, color: 'hover:bg-blue-600 hover:text-white' },
    { destination: 'sms', icon: Phone, color: 'hover:bg-green-600 hover:text-white' },
];

export default function QuickShare({ task, onShare, className }: QuickShareProps) {
  return (
    <Popover>
        <PopoverTrigger asChild>
            <Button variant="ghost" size="sm" className={cn("h-7 group", className)}>
                <Share2 className="mr-2 h-4 w-4 group-hover:text-primary transition-colors"/>
                <span className="group-hover:text-primary transition-colors">Share</span>
            </Button>
        </PopoverTrigger>
        <PopoverContent className="w-auto p-1 bg-background/70 backdrop-blur-sm border-border/50">
            <div className="flex items-center gap-1">
                {shareOptions.map(({ destination, icon: Icon, color }) => (
                    <Button
                        key={destination}
                        variant="ghost"
                        size="icon"
                        className={cn("h-8 w-8", color)}
                        onClick={() => onShare(destination, task)}
                        title={`Share to ${destination}`}
                    >
                        <Icon className="h-4 w-4" />
                    </Button>
                ))}
            </div>
        </PopoverContent>
    </Popover>
  );
}
