
"use client";

import React, { useState } from 'react';
import { useRouter } from 'next/navigation';
import { usePasteAction } from '@/contexts/PasteActionContext';
import { useChatHistory } from '@/contexts/ChatHistoryContext';
import { usePlanningHistory } from '@/contexts/PlanningHistoryContext';
import { useExploreHistory } from '@/contexts/ExploreHistoryContext';
import { useMeetingHistory } from '@/contexts/MeetingHistoryContext';
import { useToast } from '@/hooks/use-toast';
import { processPastedContent } from '@/ai/flows/process-pasted-content';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Loader2, MessageSquare, Brain, Search } from 'lucide-react';
import { cn } from '@/lib/utils';

type Destination = 'chat' | 'plan' | 'explore' | 'meeting';

const destinationOptions = [
    { id: 'chat' as Destination, label: 'Chat', icon: MessageSquare, description: 'Start a conversation', color: 'text-blue-500' },
    { id: 'plan' as Destination, label: 'Plan', icon: Brain, description: 'Create a structured plan', color: 'text-fuchsia-500' },
    { id: 'explore' as Destination, label: 'Explore', icon: Search, description: 'Visualize concepts', color: 'text-orange-500' },
];

const PasteActionDialog = () => {
    const router = useRouter();
    const { toast } = useToast();
    const { isDialogOpen, closePasteDialog, pastedText } = usePasteAction();
    const { createNewSession: createNewChatSession } = useChatHistory();
    const { createNewPlanningSession } = usePlanningHistory();
    const { createNewExploreSession } = useExploreHistory();
    const { createNewMeeting } = useMeetingHistory();

    const [isProcessing, setIsProcessing] = useState(false);

    const handleClose = () => {
        closePasteDialog();
        setIsProcessing(false);
    };

    const handleSelection = async (destination: Destination) => {
        if (!pastedText) return;

        setIsProcessing(true);
        toast({ title: 'AI is processing your content...', description: 'Please wait a moment.' });

        try {
            const result = await processPastedContent({ pastedText });
            
            if (result.isMeeting && result.meeting) {
                const { meeting } = result;
                const newMeeting = await createNewMeeting(meeting);
                if (newMeeting) {
                    toast({ title: 'Meeting Processed!', description: `Created new meeting record: "${newMeeting.title}"` });
                    router.push(`/meetings/${newMeeting.id}`);
                }
            } else {
                 // It's general text, send to the selected destination
                const { tasks, titleSuggestion } = result;
                switch (destination) {
                    case 'chat':
                        const newChatSession = await createNewChatSession({ id: `msg-${Date.now()}`, text: pastedText, sender: 'user', timestamp: Date.now(), name: 'You' }, titleSuggestion);
                        if (newChatSession) {
                            toast({ title: 'Success!', description: `Created new chat: "${titleSuggestion}"` });
                            router.push('/chat');
                        }
                        break;
                    case 'plan':
                        await createNewPlanningSession(pastedText, tasks, titleSuggestion);
                        toast({ title: 'Success!', description: `Created new plan: "${titleSuggestion}"` });
                        router.push('/planning');
                        break;
                    case 'explore':
                         await createNewExploreSession(pastedText, tasks, titleSuggestion);
                         toast({ title: 'Success!', description: `Created new exploration: "${titleSuggestion}"` });
                         router.push('/explore');
                        break;
                }
            }

            handleClose();
        } catch (error) {
            console.error("Error processing pasted content:", error);
            toast({ title: 'AI Error', description: 'Could not process the pasted content. Please try again.', variant: 'destructive' });
            setIsProcessing(false);
        }
    };

    const OptionCard = ({ option, onSelect, disabled }: { option: { id: any, label: string, icon?: React.ElementType, description: string, color?: string }, onSelect: (id: any) => void, disabled: boolean }) => (
        <Card
            className={cn(
                "p-4 text-center hover:shadow-lg hover:border-primary transition-all cursor-pointer",
                disabled && "opacity-50 cursor-not-allowed"
            )}
            onClick={() => !disabled && onSelect(option.id)}
        >
            {option.icon && <option.icon className={cn("h-8 w-8 mx-auto mb-2", option.color || "text-primary")} />}
            <h3 className="font-semibold">{option.label}</h3>
            <p className="text-xs text-muted-foreground mt-1">{option.description}</p>
        </Card>
    );

    const renderContent = () => {
        if (isProcessing) {
            return (
                <div className="flex flex-col items-center justify-center gap-4 py-16">
                    <Loader2 className="h-12 w-12 animate-spin text-primary" />
                    <p className="text-muted-foreground">AI is analyzing your content...</p>
                </div>
            );
        }

        return (
            <>
                <DialogHeader>
                    <DialogTitle>Process Pasted Content</DialogTitle>
                    <DialogDescription>The AI will automatically detect if this is a meeting transcript. Otherwise, choose where to send the generated tasks.</DialogDescription>
                </DialogHeader>
                <div className="grid grid-cols-3 gap-4 py-4">
                    {destinationOptions.map(opt => <OptionCard key={opt.id} option={opt} onSelect={handleSelection} disabled={isProcessing} />)}
                </div>
            </>
        );
    };

    return (
        <Dialog open={isDialogOpen} onOpenChange={handleClose}>
            <DialogContent className="sm:max-w-xl">
                {renderContent()}
            </DialogContent>
        </Dialog>
    );
};

export default PasteActionDialog;
