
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
import type { StyleOption } from '@/types/paste-options'; // Corrected import
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Loader2, MessageSquare, Brain, Search, LayoutTemplate, Bot, Code, Sparkles, ChevronLeft, Users } from 'lucide-react';
import { cn } from '@/lib/utils';
import type { ExtractedTaskSchema } from '@/types/chat';

type Destination = 'chat' | 'plan' | 'explore';

const destinationOptions = [
    { id: 'chat' as Destination, label: 'Chat', icon: MessageSquare, description: 'Start a conversation', color: 'text-blue-500' },
    { id: 'plan' as Destination, label: 'Plan', icon: Brain, description: 'Create a structured plan', color: 'text-fuchsia-500' },
    { id: 'explore' as Destination, label: 'Explore', icon: Search, description: 'Visualize concepts', color: 'text-orange-500' },
];

const styleOptions = [
    { id: 'meeting_transcript', label: 'Meeting Transcript', icon: Users, description: 'Assign tasks to people' },
    { id: 'general', label: 'General', icon: Sparkles, description: 'Professional & clear tasks' },
    { id: 'vibe_coding', label: 'Vibe Coding', icon: Code, description: 'Casual, dev-focused slang' },
    { id: 'ai', label: 'AI Persona', icon: Bot, description: 'Emulate a specific AI model' },
];

const aiModelOptions = [
    { id: 'ai_gemini', label: 'Gemini', description: 'Creative and multi-modal' },
    { id: 'ai_chatgpt', label: 'ChatGPT', description: 'Logical and well-structured' },
    { id: 'ai_claude', label: 'Claude', description: 'Thoughtful and helpful' },
];

const PasteActionDialog = () => {
    const router = useRouter();
    const { toast } = useToast();
    const { isDialogOpen, closePasteDialog, pastedText } = usePasteAction();
    const { createNewSession: createNewChatSession } = useChatHistory();
    const { createNewPlanningSession } = usePlanningHistory();
    const { createNewExploreSession } = useExploreHistory();
    const { createNewMeeting } = useMeetingHistory();

    const [step, setStep] = useState(1);
    const [selectedDestination, setSelectedDestination] = useState<Destination | null>(null);
    const [selectedStyle, setSelectedStyle] = useState<StyleOption | null>(null);
    const [isProcessing, setIsProcessing] = useState(false);

    const handleClose = () => {
        closePasteDialog();
        // Reset state on close after a short delay
        setTimeout(() => {
            setStep(1);
            setSelectedDestination(null);
            setSelectedStyle(null);
            setIsProcessing(false);
        }, 300);
    };

    const handleDestinationSelect = (destination: Destination) => {
        setSelectedDestination(destination);
        setStep(2);
    };

    const handleStyleSelect = async (style: 'general' | 'vibe_coding' | 'ai' | 'meeting_transcript') => {
        if (style === 'ai') {
            setStep(3); // Go to AI model selection
        } else {
            await handleFinalSelection(style);
        }
    };

    const handleAiModelSelect = async (modelStyle: StyleOption) => {
        await handleFinalSelection(modelStyle);
    };

    const handleBack = () => {
        if (step > 1) {
            setStep(step - 1);
        }
    };

    const handleFinalSelection = async (finalStyle: StyleOption) => {
        if (!pastedText || !selectedDestination) return;

        setIsProcessing(true);
        toast({ title: 'AI is processing your content...', description: 'Please wait a moment.' });

        try {
            const result = await processPastedContent({ pastedText, style: finalStyle });
            
            // For meeting transcripts, we now get a meeting object.
            if (result.meeting) {
                const { meeting } = result;
                const newMeeting = await createNewMeeting(meeting);
                if (newMeeting) {
                    toast({ title: 'Meeting Processed!', description: `Created new meeting record: "${newMeeting.title}"` });

                    // Now, create the linked chat or plan
                    switch (selectedDestination) {
                        case 'chat':
                            await createNewChatSession(undefined, `Chat about "${newMeeting.title}"`, newMeeting.id);
                            router.push('/chat');
                            break;
                        case 'plan':
                            await createNewPlanningSession(newMeeting.summary, newMeeting.extractedTasks, `Plan from "${newMeeting.title}"`, newMeeting.id);
                            router.push('/planning');
                            break;
                        case 'explore':
                             // Explorations don't have a direct meeting link yet, but we can use the tasks.
                             await createNewExploreSession(newMeeting.summary, newMeeting.extractedTasks, newMeeting.title);
                             router.push('/explore');
                            break;
                    }
                }
            } else {
                 // Fallback for non-meeting styles
                const { tasks, titleSuggestion } = result;
                switch (selectedDestination) {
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

    const renderStepContent = () => {
        if (isProcessing) {
            return (
                <div className="flex flex-col items-center justify-center gap-4 py-16">
                    <Loader2 className="h-12 w-12 animate-spin text-primary" />
                    <p className="text-muted-foreground">AI is working its magic...</p>
                </div>
            );
        }

        switch (step) {
            case 1:
                return (
                    <>
                        <DialogHeader>
                            <DialogTitle>Send Pasted Content To...</DialogTitle>
                            <DialogDescription>Where should we process this content?</DialogDescription>
                        </DialogHeader>
                        <div className="grid grid-cols-2 gap-4 py-4">
                            {destinationOptions.map(opt => <OptionCard key={opt.id} option={opt} onSelect={handleDestinationSelect} disabled={isProcessing} />)}
                        </div>
                    </>
                );
            case 2:
                return (
                    <>
                        <DialogHeader>
                            <DialogTitle>Choose a Style</DialogTitle>
                            <DialogDescription>How should the AI break down the tasks?</DialogDescription>
                        </DialogHeader>
                        <div className="grid grid-cols-2 gap-4 py-4">
                             {styleOptions.map(opt => <OptionCard key={opt.id} option={opt as any} onSelect={handleStyleSelect} disabled={isProcessing} />)}
                        </div>
                    </>
                );
            case 3:
                return (
                    <>
                        <DialogHeader>
                            <DialogTitle>Select AI Persona</DialogTitle>
                            <DialogDescription>Which AI model style should we use?</DialogDescription>
                        </DialogHeader>
                        <div className="grid grid-cols-3 gap-4 py-4">
                            {aiModelOptions.map(opt => <OptionCard key={opt.id} option={opt as any} onSelect={handleAiModelSelect} disabled={isProcessing} />)}
                        </div>
                    </>
                );
            default:
                return null;
        }
    };

    return (
        <Dialog open={isDialogOpen} onOpenChange={handleClose}>
            <DialogContent className="sm:max-w-xl">
                <div className="relative">
                    {step > 1 && !isProcessing && (
                         <Button variant="ghost" size="icon" className="absolute top-0 left-0" onClick={handleBack}>
                            <ChevronLeft className="h-4 w-4" />
                         </Button>
                    )}
                    {renderStepContent()}
                </div>
            </DialogContent>
        </Dialog>
    );
};

export default PasteActionDialog;
