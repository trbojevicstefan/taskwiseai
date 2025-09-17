// src/components/auth/OnboardingWizard.tsx
"use client";

import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { useAuth } from '@/contexts/AuthContext';
import { useFolders } from '@/contexts/FolderContext';
import { usePlanningHistory } from '@/contexts/PlanningHistoryContext';
import { useToast } from '@/hooks/use-toast';
import { useRouter } from 'next/navigation';

import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Loader2, Building, FolderPlus, Sparkles, Check } from 'lucide-react';
import { Logo } from '@/components/ui/logo';
import { extractTasksFromChat } from '@/ai/flows/extract-tasks';
import { sanitizeTaskForFirestore } from '@/lib/firebase/firestore';
import type { ExtractedTaskSchema } from '@/types/chat';

const Step = ({ step, currentStep, children }: { step: number; currentStep: number; children: React.ReactNode }) => {
    return currentStep === step ? <motion.div initial={{ opacity: 0, x: 50 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -50 }} transition={{ duration: 0.3 }}>{children}</motion.div> : null;
};

const OnboardingWizard = () => {
    const { user, updateUserProfile, completeOnboarding } = useAuth();
    const { addFolder } = useFolders();
    const { createNewPlanningSession, setActivePlanningSessionId } = usePlanningHistory();
    const { toast } = useToast();
    const router = useRouter();

    const [currentStep, setCurrentStep] = useState(1);
    const [isLoading, setIsLoading] = useState(false);

    // State to collect all data
    const [workspaceName, setWorkspaceName] = useState('');
    const [folderName, setFolderName] = useState('');
    const [planTopic, setPlanTopic] = useState('');

    useEffect(() => {
        if (user?.workspace?.name) {
            setWorkspaceName(user.workspace.name);
        }
    }, [user]);

    const handleNextStep = () => {
        if (currentStep === 1) {
            if (!workspaceName.trim()) {
                toast({ title: "Workspace name cannot be empty.", variant: "destructive" });
                return;
            }
            setCurrentStep(2);
        } else if (currentStep === 2) {
            if (!folderName.trim()) {
                toast({ title: "Folder name cannot be empty.", variant: "destructive" });
                return;
            }
            setCurrentStep(3);
        }
    };
    
    const handleFinishOnboarding = async () => {
        if (!planTopic.trim()) {
            toast({ title: "Please enter a topic for your first plan.", variant: "destructive" });
            return;
        }

        setIsLoading(true);
        toast({ title: "Setting up your account...", description: "Please wait a moment." });

        try {
            // Step 1: Update Workspace Name
            await updateUserProfile({ workspace: { name: workspaceName.trim() } });
            
            // Step 2: Create Folder
            // Note: addFolder returns void, we don't need to wait for a return value here
            await addFolder({ name: folderName.trim(), parentId: null });

            // Step 3: Generate Plan
            const result = await extractTasksFromChat({ message: planTopic });
            let newDisplayTasks: ExtractedTaskSchema[] = [];
            if (result.tasks && result.tasks.length > 0) {
                const assignUniqueIds = (tasks: any[], parentId = `plan-task-${Date.now()}`): ExtractedTaskSchema[] =>
                    tasks.map((task, index) => ({
                        ...task,
                        id: `${parentId}-${index}`,
                        subtasks: task.subtasks ? assignUniqueIds(task.subtasks, `${parentId}-${index}`) : null
                    }));
                newDisplayTasks = assignUniqueIds(result.tasks);
            }

            // Create the new planning session
            const newSession = await createNewPlanningSession(planTopic, newDisplayTasks.map(t => sanitizeTaskForFirestore(t)), planTopic);
            if(newSession) {
                setActivePlanningSessionId(newSession.id);
            }

            // Step 4: Finalize Onboarding
            await completeOnboarding();

            toast({ title: "Welcome to TaskWiseAI!", description: "Your first plan has been created." });
            router.push('/planning');

        } catch (error) {
            console.error("Onboarding submission error:", error);
            toast({ title: "An error occurred", description: "Could not complete your account setup. Please try again.", variant: "destructive" });
        } finally {
            setIsLoading(false);
        }
    };

    const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
        if (e.key === 'Enter') {
            e.preventDefault();
            if (currentStep === 3) {
                handleFinishOnboarding();
            } else {
                handleNextStep();
            }
        }
    };

    const stepsContent = [
        {
            icon: Building,
            title: `Welcome, ${user?.displayName || 'User'}!`,
            description: "Let's start by giving your workspace a name. This helps you organize everything.",
            input: <Input placeholder="e.g., My Company, Side Hustle, etc." value={workspaceName} onChange={(e) => setWorkspaceName(e.target.value)} disabled={isLoading} onKeyDown={handleKeyDown}/>,
            buttonText: "Set Name & Continue",
            action: handleNextStep,
        },
        {
            icon: FolderPlus,
            title: "Create Your First Project Folder",
            description: "Folders are how you organize different projects or areas of your life. Let's create one.",
            input: <Input placeholder="e.g., Q3 Marketing, Website Redesign..." value={folderName} onChange={(e) => setFolderName(e.target.value)} disabled={isLoading} onKeyDown={handleKeyDown}/>,
            buttonText: "Create Folder & Continue",
            action: handleNextStep,
        },
        {
            icon: Sparkles,
            title: "Create Your First AI-Powered Plan",
            description: "What's the first thing you want to plan? Give us a topic, and we'll break it down for you.",
            input: <Input placeholder="e.g., Launch a new podcast, Plan a trip to Japan..." value={planTopic} onChange={(e) => setPlanTopic(e.target.value)} disabled={isLoading} onKeyDown={handleKeyDown}/>,
            buttonText: "Generate Plan & Finish",
            action: handleFinishOnboarding,
        }
    ];

    return (
        <div className="fixed inset-0 z-[200] flex items-center justify-center p-4">
            <div className="w-full max-w-md mx-auto">
                 <AnimatePresence mode="wait">
                    {stepsContent.map((step, index) => (
                        currentStep === index + 1 && (
                             <Step key={index} step={index + 1} currentStep={currentStep}>
                                <div className="text-center p-6 bg-card border rounded-lg shadow-2xl">
                                    <div className="flex justify-center mb-6">
                                        <Logo size="md" />
                                    </div>
                                    <div className="w-12 h-12 bg-primary/10 text-primary rounded-full flex items-center justify-center mx-auto mb-4">
                                        <step.icon size={24} />
                                    </div>
                                    <h2 className="text-2xl font-bold font-headline mb-2">{step.title}</h2>
                                    <p className="text-muted-foreground mb-6">{step.description}</p>
                                    
                                    <div className="mb-6">
                                        {step.input}
                                    </div>

                                    <Button size="lg" className="w-full" onClick={step.action} disabled={isLoading}>
                                        {isLoading ? <Loader2 className="mr-2 h-5 w-5 animate-spin" /> : (currentStep === 3 ? <Check className="mr-2 h-5 w-5" /> : null)}
                                        {isLoading ? "Setting up..." : step.buttonText}
                                    </Button>
                                </div>
                            </Step>
                        )
                    ))}
                 </AnimatePresence>
                 <div className="flex justify-center gap-2 mt-6">
                    {stepsContent.map((_, index) => (
                        <div key={index} className={
                            `w-2.5 h-2.5 rounded-full transition-all duration-300 ${currentStep === index + 1 ? 'bg-primary scale-125' : 'bg-muted'}`
                        }/>
                    ))}
                 </div>
            </div>
        </div>
    );
};

export default OnboardingWizard;
