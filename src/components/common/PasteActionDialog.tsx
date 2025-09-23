
"use client";

import React, { useState } from 'react';
import { useRouter } from 'next/navigation';
import { motion, AnimatePresence } from 'framer-motion';
import { usePasteAction } from '@/contexts/PasteActionContext';
import { useChatHistory } from '@/contexts/ChatHistoryContext';
import { usePlanningHistory } from '@/contexts/PlanningHistoryContext';
import { useExploreHistory } from '@/contexts/ExploreHistoryContext';
import { useMeetingHistory } from '@/contexts/MeetingHistoryContext';
import { useToast } from '@/hooks/use-toast';
import { processPastedContent } from '@/ai/flows/process-pasted-content';

import { Button } from '@/components/ui/button';
import { Loader2, MessageSquare, Brain, Search, X } from 'lucide-react';
import CreatingMeetingAnimation from '../auth/CreatingMeetingAnimation';

const Step = ({ children }: { children: React.ReactNode }) => (
    <motion.div
      initial={{ opacity: 0, scale: 0.95, y: 20 }}
      animate={{ opacity: 1, scale: 1, y: 0 }}
      exit={{ opacity: 0, scale: 0.95, y: -20 }}
      transition={{ type: 'spring', stiffness: 400, damping: 30, duration: 0.3 }}
      className="h-full w-full"
    >
      {children}
    </motion.div>
);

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
        // Don't close if it's processing
        if (isProcessing) return;
        closePasteDialog();
    };

    const handleSelection = async (destination: 'chat' | 'plan' | 'explore' | 'meeting') => {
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
                 const { tasks, titleSuggestion } = result;
                switch (destination) {
                    case 'chat':
                        await createNewChatSession({ title: titleSuggestion, initialMessage: { id: `msg-${Date.now()}`, text: pastedText, sender: 'user', timestamp: Date.now(), name: 'You' }});
                        toast({ title: 'Success!', description: `Created new chat: "${titleSuggestion}"` });
                        router.push('/chat');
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
        } catch (error) {
            console.error("Error processing pasted content:", error);
            toast({ title: 'AI Error', description: 'Could not process the pasted content. Please try again.', variant: 'destructive' });
        } finally {
            // We are navigating away, so resetting state and closing isn't as critical,
            // but it's good practice.
            setIsProcessing(false);
            closePasteDialog();
        }
    };

    const renderContent = () => {
        if (isProcessing) {
            return (
                 <Step key="processing">
                    <div className="animated-gradient-border-wrapper--active h-full">
                        <div className="p-6 bg-card rounded-xl shadow-2xl flex flex-col h-full items-center justify-center text-center">
                            <CreatingMeetingAnimation />
                            <h2 className="text-xl font-bold font-headline mt-6">AI is Analyzing Your Content</h2>
                            <p className="text-muted-foreground mt-2">Just a moment while we structure your pasted text...</p>
                        </div>
                    </div>
                </Step>
            );
        }

        return (
             <Step key="selection">
                <div className="animated-gradient-border-wrapper--active h-full">
                    <div className="p-6 bg-card rounded-xl shadow-2xl flex flex-col h-full">
                        <div className="flex-shrink-0 mb-4">
                            <h2 className="text-2xl font-bold font-headline">Content Pasted!</h2>
                            <p className="text-muted-foreground">The AI will automatically detect if this is a meeting. Otherwise, choose a destination below.</p>
                        </div>

                        <div className="flex-grow my-4 p-4 bg-background/50 rounded-lg border overflow-hidden relative">
                             <div className="absolute inset-0 bg-gradient-to-t from-background via-background/80 to-transparent pointer-events-none" />
                             <pre className="text-xs text-muted-foreground whitespace-pre-wrap font-mono break-all max-h-full overflow-y-auto">
                                <code>{pastedText}</code>
                            </pre>
                        </div>
                        
                        <div className="flex-shrink-0 grid grid-cols-1 md:grid-cols-3 gap-3">
                             <Button variant="outline" className="h-auto py-3 justify-start text-left" onClick={() => handleSelection('chat')}>
                                <MessageSquare className="mr-4 h-6 w-6 text-blue-500"/>
                                <div>
                                    <p className="font-semibold">Start Chat</p>
                                    <p className="text-xs text-muted-foreground">Have a conversation about it.</p>
                                </div>
                            </Button>
                             <Button variant="outline" className="h-auto py-3 justify-start text-left" onClick={() => handleSelection('plan')}>
                                <Brain className="mr-4 h-6 w-6 text-fuchsia-500"/>
                                <div>
                                    <p className="font-semibold">Create Plan</p>
                                    <p className="text-xs text-muted-foreground">Break it down into tasks.</p>
                                </div>
                             </Button>
                              <Button variant="outline" className="h-auto py-3 justify-start text-left" onClick={() => handleSelection('explore')}>
                                 <Search className="mr-4 h-6 w-6 text-orange-500"/>
                                 <div>
                                     <p className="font-semibold">Explore Visually</p>
                                     <p className="text-xs text-muted-foreground">Create an interactive mind map.</p>
                                 </div>
                              </Button>
                        </div>
                    </div>
                </div>
            </Step>
        );
    };

    if (!isDialogOpen) {
        return null;
    }

    return (
        <div className="fixed inset-0 z-[200] flex items-center justify-center p-4 bg-background/80 backdrop-blur-sm">
             <Button variant="ghost" size="icon" className="absolute top-4 right-4 h-9 w-9 rounded-full bg-background/50 border" onClick={handleClose}>
                <X size={20}/>
             </Button>
            <div className="w-full max-w-2xl mx-auto h-[90vh] max-h-[700px]">
                 <AnimatePresence mode="wait">
                    {renderContent()}
                 </AnimatePresence>
            </div>
        </div>
    );
};

export default PasteActionDialog;
