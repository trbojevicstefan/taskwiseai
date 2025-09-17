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
    const [workspaceName, setWorkspaceName] = useState('');
    const [folderName, setFolderName] = useState('');
    const [planTopic, setPlanTopic] = useState('');

    const [isLoading, setIsLoading] = useState(false);

    useEffect(() => {
        if (user?.workspace?.name) {
            setWorkspaceName(user.workspace.name);
        }
    }, [user]);

    const handleNextStep = async () => {
        if (currentStep === 1) {
            if (!workspaceName.trim()) {
                toast({ title: "Workspace name cannot be empty.", variant: "destructive" });
                return;
            }
            setIsLoading(true);
            try {
                await updateUserProfile({ workspace: { name: workspaceName.trim() } });
                toast({ title: `Workspace set to "${workspaceName.trim()}"` });
                setCurrentStep(2);
            } catch (error) {
                console.error("Onboarding error at step 1:", error);
                toast({ title: "An error occurred", description: "Could not save workspace name.", variant: "destructive" });
            } finally {
                setIsLoading(false);
            }
        } else if (currentStep === 2) {
            if (!folderName.trim()) {
                toast({ title: "Folder name cannot be empty.", variant: "destructive" });
                return;
            }
            setIsLoading(true);
            try {
                await addFolder({ name: folderName.trim(), parentId: null });
                setCurrentStep(3);
            } catch (error) {
                console.error("Onboarding error at step 2:", error);
                toast({ title: "An error occurred", description: "Could not create folder.", variant: "destructive" });
            } finally {
                setIsLoading(false);
            }
        } else if (currentStep === 3) {
             if (!planTopic.trim()) {
                toast({ title: "Please enter a topic for your first plan.", variant: "destructive" });
                return;
            }
            setIsLoading(true);
            try {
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

                const newSession = await createNewPlanningSession(planTopic, newDisplayTasks.map(t => sanitizeTaskForFirestore(t)), planTopic);
                if(newSession) {
                    setActivePlanningSessionId(newSession.id);
                }

                await completeOnboarding();
                toast({ title: "Welcome to TaskWiseAI!", description: "Your first plan has been created." });
                router.push('/planning');
            } catch (error) {
                console.error("Onboarding error at step 3:", error);
                toast({ title: "An error occurred", description: "Could not create your first plan.", variant: "destructive" });
            } finally {
                setIsLoading(false);
            }
        }
    };
    
    const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
        if (e.key === 'Enter') {
            e.preventDefault();
            handleNextStep();
        }
    };

    const stepsContent = [
        {
            icon: Building,
            title: `Welcome, ${user?.displayName || 'User'}!`,
            description: "Let's start by giving your workspace a name. This helps you organize everything.",
            input: <Input placeholder="e.g., My Company, Side Hustle, etc." value={workspaceName} onChange={(e) => setWorkspaceName(e.target.value)} disabled={isLoading} onKeyDown={handleKeyDown}/>,
            buttonText: "Set Name & Continue"
        },
        {
            icon: FolderPlus,
            title: "Create Your First Project Folder",
            description: "Folders are how you organize different projects or areas of your life. Let's create one.",
            input: <Input placeholder="e.g., Q3 Marketing, Website Redesign..." value={folderName} onChange={(e) => setFolderName(e.target.value)} disabled={isLoading} onKeyDown={handleKeyDown}/>,
            buttonText: "Create Folder & Continue"
        },
        {
            icon: Sparkles,
            title: "Create Your First AI-Powered Plan",
            description: "What's the first thing you want to plan? Give us a topic, and we'll break it down for you.",
            input: <Input placeholder="e.g., Launch a new podcast, Plan a trip to Japan..." value={planTopic} onChange={(e) => setPlanTopic(e.target.value)} disabled={isLoading} onKeyDown={handleKeyDown}/>,
            buttonText: "Generate Plan & Finish"
        }
    ];

    return (
        <div className="fixed inset-0 z-[200] bg-background/95 backdrop-blur-sm flex items-center justify-center p-4">
            <div className="w-full max-w-md mx-auto">
                 <div className="text-center mb-8">
                    <Logo size="lg" className="justify-center"/>
                 </div>
                 <AnimatePresence mode="wait">
                    {stepsContent.map((step, index) => (
                        currentStep === index + 1 && (
                             <Step key={index} step={index + 1} currentStep={currentStep}>
                                <div className="text-center p-6 bg-card border rounded-lg shadow-2xl">
                                    <div className="w-12 h-12 bg-primary/10 text-primary rounded-full flex items-center justify-center mx-auto mb-4">
                                        <step.icon size={24} />
                                    </div>
                                    <h2 className="text-2xl font-bold font-headline mb-2">{step.title}</h2>
                                    <p className="text-muted-foreground mb-6">{step.description}</p>
                                    
                                    <div className="mb-6">
                                        {step.input}
                                    </div>

                                    <Button size="lg" className="w-full" onClick={handleNextStep} disabled={isLoading}>
                                        {isLoading ? <Loader2 className="mr-2 h-5 w-5 animate-spin" /> : (currentStep === 3 ? <Check className="mr-2 h-5 w-5" /> : null)}
                                        {isLoading ? "Processing..." : step.buttonText}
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
