// src/components/dashboard/common/ShareToSlackDialog.tsx
"use client";

import React, { useState, useEffect } from 'react';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Textarea } from '@/components/ui/textarea';
import { Label } from '@/components/ui/label';
import { Checkbox } from '@/components/ui/checkbox';
import { Loader2, Send } from 'lucide-react';
import { useToast } from '@/hooks/use-toast';
import type { ExtractedTaskSchema } from '@/types/chat';
import { getFirebaseServices } from '@/lib/firebase/config';
import { getFunctions, httpsCallable } from 'firebase/functions';

interface SlackChannel {
  id: string;
  name: string;
}

interface ShareToSlackDialogProps {
  isOpen: boolean;
  onClose: () => void;
  tasks: ExtractedTaskSchema[];
  sessionTitle: string;
}

export default function ShareToSlackDialog({ isOpen, onClose, tasks, sessionTitle }: ShareToSlackDialogProps) {
  const [channels, setChannels] = useState<SlackChannel[]>([]);
  const [selectedChannel, setSelectedChannel] = useState<string | null>(null);
  const [customMessage, setCustomMessage] = useState('');
  const [includeBriefs, setIncludeBriefs] = useState(true);
  const [isLoading, setIsLoading] = useState(false);
  const [isFetchingChannels, setIsFetchingChannels] = useState(false);
  const { toast } = useToast();

  useEffect(() => {
    if (isOpen) {
      const fetchChannels = async () => {
        setIsFetchingChannels(true);
        try {
          const { app } = getFirebaseServices();
          if (!app) throw new Error("Firebase not initialized");
          
          const functions = getFunctions(app, 'us-central1');
          const fetchSlackChannelsFn = httpsCallable(functions, 'fetchSlackChannels');
          
          const result = await fetchSlackChannelsFn();
          const fetchedChannels = (result.data as any).channels || [];

          setChannels(fetchedChannels);
          if (fetchedChannels.length > 0) {
            setSelectedChannel(fetchedChannels[0].id);
          }
        } catch (error: any) {
          console.error("Failed to fetch Slack channels:", error);
          const errorMessage = error.details?.message || error.message || "Could not load your Slack channels.";
          toast({
            title: "Error Fetching Channels",
            description: errorMessage,
            variant: "destructive",
          });
        } finally {
          setIsFetchingChannels(false);
        }
      };
      fetchChannels();
    }
  }, [isOpen, toast]);

  const handleShare = async () => {
    if (!selectedChannel) {
      toast({ title: "No channel selected", variant: "destructive" });
      return;
    }
    if (tasks.length === 0) {
      toast({ title: "No tasks to share", variant: "destructive" });
      return;
    }

    setIsLoading(true);
    toast({ title: "Sharing to Slack..." });

    try {
        const { app } = getFirebaseServices();
        if (!app) throw new Error("Firebase not initialized");
        const functions = getFunctions(app, 'us-central1');
        const shareTasksToSlackFn = httpsCallable(functions, 'shareTasksToSlack');
        
        const result = await shareTasksToSlackFn({
            tasks: tasks as any,
            channelId: selectedChannel,
            customMessage: customMessage,
            sourceTitle: sessionTitle,
            includeAiContent: includeBriefs,
        });

        const data = result.data as any;
        if (data.success) {
            toast({ title: "Shared to Slack!", description: `Tasks were posted to #${channels.find(c => c.id === selectedChannel)?.name}.` });
            onClose();
        } else {
            throw new Error(data.error || "Unknown error occurred.");
        }
    } catch (error: any) {
      console.error("Failed to share to Slack:", error);
      toast({
        title: "Error Sharing to Slack",
        description: error.details?.message || error.message || "An unexpected error occurred.",
        variant: "destructive"
      });
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <Dialog open={isOpen} onOpenChange={onClose}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Share Tasks to Slack</DialogTitle>
          <DialogDescription>
            Select a channel and add an optional message to share {tasks.length} task(s).
          </DialogDescription>
        </DialogHeader>
        <div className="py-4 space-y-4">
          <div className="space-y-2">
            <Label htmlFor="slack-channel">Channel</Label>
            <Select value={selectedChannel || ''} onValueChange={setSelectedChannel} disabled={isFetchingChannels}>
              <SelectTrigger id="slack-channel">
                <SelectValue placeholder={isFetchingChannels ? "Loading channels..." : "Select a channel..."} />
              </SelectTrigger>
              <SelectContent>
                {isFetchingChannels ? (
                    <div className="flex items-center justify-center p-4">
                        <Loader2 className="h-4 w-4 animate-spin mr-2" /> Loading...
                    </div>
                ) : (
                    channels.map((channel) => (
                      <SelectItem key={channel.id} value={channel.id}>
                        # {channel.name}
                      </SelectItem>
                    ))
                )}
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-2">
            <Label htmlFor="custom-message">Optional Message</Label>
            <Textarea
              id="custom-message"
              placeholder="Add some context for your team..."
              value={customMessage}
              onChange={(e) => setCustomMessage(e.target.value)}
            />
          </div>
          <div className="flex items-center space-x-2">
            <Checkbox
              id="include-briefs"
              checked={includeBriefs}
              onCheckedChange={(checked) => setIncludeBriefs(Boolean(checked))}
            />
            <Label htmlFor="include-briefs" className="text-sm font-medium leading-none peer-disabled:cursor-not-allowed peer-disabled:opacity-70">
              Include AI Briefs & Assistance
            </Label>
          </div>
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={onClose} disabled={isLoading}>
            Cancel
          </Button>
          <Button onClick={handleShare} disabled={isLoading || isFetchingChannels || !selectedChannel}>
            {isLoading ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Send className="mr-2 h-4 w-4" />}
            Share
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
