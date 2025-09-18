// src/components/dashboard/chat/QuickShare.tsx
"use client";

import React from 'react';
import type { ExtractedTaskSchema } from '@/types/chat';
import { Button } from '@/components/ui/button';
import { MessageSquare, Mail, Phone, Share2, Zap } from 'lucide-react';
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import { cn } from '@/lib/utils';
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from '@/components/ui/tooltip';


type ShareDestination = 'slack' | 'email' | 'sms' | 'n8n';

interface QuickShareProps {
  task: ExtractedTaskSchema;
  onShare: (destination: ShareDestination, task: ExtractedTaskSchema) => void;
  className?: string;
}

const shareOptions: { destination: ShareDestination, icon: React.ElementType, label: string, className: string }[] = [
    { destination: 'slack', icon: MessageSquare, label: 'Share to Slack', className: 'gem-icon-button-slack' },
    { destination: 'email', icon: Mail, label: 'Share via Email', className: 'gem-icon-button-email' },
    { destination: 'sms', icon: Phone, label: 'Send as SMS', className: 'gem-icon-button-sms' },
    { destination: 'n8n', icon: Zap, label: 'Trigger n8n Workflow', className: 'gem-icon-button-n8n' },
];

export default function QuickShare({ task, onShare, className }: QuickShareProps) {
  return (
    <Popover>
        <PopoverTrigger asChild>
            <Button variant="ghost" size="icon" className={cn("h-7 w-7 group", className)}>
                <Share2 className="h-4 w-4 text-muted-foreground group-hover:text-primary transition-colors"/>
            </Button>
        </PopoverTrigger>
        <PopoverContent className="w-auto p-2 bg-background/70 backdrop-blur-sm border-border/50">
            <div className="flex items-center gap-2">
                <TooltipProvider>
                    {shareOptions.map(({ destination, icon: Icon, label, className: btnClass }) => (
                        <Tooltip key={destination}>
                            <TooltipTrigger asChild>
                                <button
                                    onClick={() => onShare(destination, task)}
                                    title={label}
                                    className={cn("gem-icon-button", btnClass)}
                                >
                                    <Icon className="h-5 w-5" />
                                </button>
                            </TooltipTrigger>
                            <TooltipContent>
                                <p>{label}</p>
                            </TooltipContent>
                        </Tooltip>
                    ))}
                </TooltipProvider>
            </div>
        </PopoverContent>
    </Popover>
  );
}
