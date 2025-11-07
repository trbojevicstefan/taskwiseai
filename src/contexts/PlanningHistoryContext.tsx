// src/contexts/PlanningHistoryContext.tsx
"use client";

import React, { createContext, useContext, useState, useEffect, ReactNode, useCallback } from 'react';
import type { PlanningSession, ExtractedTaskSchema } from '@/types/chat';
import { useAuth } from '@/contexts/AuthContext';
import { useToast } from "@/hooks/use-toast";
import {
  addPlanningSessionToFirestore,
  onUserPlanningSessionsSnapshot,
  updatePlanningSessionInFirestore,
  deletePlanningSessionFromFirestore,
  sanitizeTaskForFirestore, // Make sure this is imported
  updateMeetingInFirestore,
} from '@/lib/firebase/firestore';

export type DetailLevel = 'light' | 'medium' | 'detailed';

interface PlanningHistoryContextType {
  planningSessions: PlanningSession[];
  activePlanningSessionId: string | null;
  isLoadingPlanningHistory: boolean;
  setActivePlanningSessionId: (sessionId: string | null) => void;
  createNewPlanningSession: (
    inputText: string, 
    extractedTasks: ExtractedTaskSchema[], 
    title?: string, 
    allTaskLevels?: any, // Accept allTaskLevels
    sourceMeetingId?: string
  ) => Promise<PlanningSession | undefined>;
  getActivePlanningSession: () => PlanningSession | undefined;
  updatePlanningSessionTitle: (sessionId: string, newTitle: string) => Promise<void>;
  deletePlanningSession: (sessionId: string) => Promise<void>;
  updateActivePlanningSession: (updatedFields: Partial<Omit<PlanningSession, 'id' | 'userId' | 'createdAt' | 'lastActivityAt'>>) => Promise<void>;
  updatePlanningSession: (sessionId: string, updatedFields: Partial<Omit<PlanningSession, 'id' | 'userId' | 'createdAt' | 'lastActivityAt'>>) => Promise<void>;
}

const PlanningHistoryContext = createContext<PlanningHistoryContextType | undefined>(undefined);

export const PlanningHistoryProvider = ({ children }: { children: ReactNode }) => {
  const { user } = useAuth();
  const { toast } = useToast();
  const [planningSessions, setPlanningSessions] = useState<PlanningSession[]>([]);
  const [activePlanningSessionId, setActivePlanningSessionIdState] = useState<string | null>(null);
  const [isLoadingPlanningHistory, setIsLoadingPlanningHistory] = useState(true);

  useEffect(() => {
    if (user?.uid) {
      setIsLoadingPlanningHistory(true);
      const unsubscribe = onUserPlanningSessionsSnapshot(user.uid, (loadedSessions) => {
        const sanitizedSessions = loadedSessions.map(s => ({
            ...s,
            extractedTasks: (s.extractedTasks || []).map(task => sanitizeTaskForFirestore(task as ExtractedTaskSchema)),
        }));
        setPlanningSessions(sanitizedSessions);

        // Check if the currently active session still exists after the update
        if (prevActiveId => sanitizedSessions.some(s => s.id === prevActiveId)) {
            // If it exists, do nothing, keep it active
        } else {
            // If it doesn't exist (e.g., was deleted), set a new active session
            const sortedSessions = [...sanitizedSessions].sort((a,b) => (b.lastActivityAt?.toMillis() || 0) - (a.lastActivityAt?.toMillis() || 0));
            setActivePlanningSessionIdState(sortedSessions.length > 0 ? sortedSessions[0].id : null);
        }
        
        setIsLoadingPlanningHistory(false);
      });
      return () => unsubscribe();
    } else {
      setPlanningSessions([]);
      setActivePlanningSessionIdState(null);
      setIsLoadingPlanningHistory(false);
    }
  }, [user]);

  const setActivePlanningSessionId = useCallback((sessionId: string | null) => {
    setActivePlanningSessionIdState(sessionId);
  }, []);

  const createNewPlanningSession = useCallback(async (
    inputText: string, 
    extractedTasks: ExtractedTaskSchema[], 
    title?: string, 
    allTaskLevels?: any,
    sourceMeetingId?: string
  ): Promise<PlanningSession | undefined> => {
    if (!user?.uid) {
      toast({ title: "Error", description: "You must be logged in.", variant: "destructive" });
      return undefined;
    }
    const now = new Date();
    const sessionTitle = title || inputText.substring(0, 40).split('\n')[0] + (inputText.length > 40 ? '...' : '') || `Plan ${now.toLocaleTimeString()}`;

    const sanitizedExtractedTasks = (extractedTasks || []).map(task => sanitizeTaskForFirestore(task as ExtractedTaskSchema));

    const newSessionData: Omit<PlanningSession, 'id' | 'userId'| 'createdAt' | 'lastActivityAt'> = {
      title: sessionTitle,
      inputText,
      extractedTasks: sanitizedExtractedTasks,
      folderId: null,
      sourceMeetingId: sourceMeetingId || null,
      allTaskLevels: allTaskLevels || null,
    };
    try {
      const newSessionId = await addPlanningSessionToFirestore(user.uid, newSessionData);
      setActivePlanningSessionIdState(newSessionId);
      return {
        ...newSessionData,
        id: newSessionId,
        userId: user.uid,
        createdAt: new Date(),
        lastActivityAt: new Date()
      };
    } catch (error) {
      console.error("Failed to create new planning session in Firestore", error);
      toast({ title: "Error", description: "Could not create new plan.", variant: "destructive" });
      return undefined;
    }
  }, [user, toast]);
  
  const updatePlanningSession = useCallback(async (sessionId: string, updatedFields: Partial<Omit<PlanningSession, 'id' | 'userId' | 'createdAt' | 'lastActivityAt'>>) => {
    if (!user?.uid) return;
    let fieldsToUpdate = { ...updatedFields };
    if (fieldsToUpdate.extractedTasks) {
        fieldsToUpdate.extractedTasks = (fieldsToUpdate.extractedTasks || []).map(task => sanitizeTaskForFirestore(task as ExtractedTaskSchema));
    }
     try {
      await updatePlanningSessionInFirestore(user.uid, sessionId, fieldsToUpdate);
    } catch (error) {
      console.error(`Failed to update planning session ${sessionId} in Firestore`, error);
      toast({ title: "Error", description: "Could not save plan changes.", variant: "destructive" });
    }
  }, [user, toast]);

  const updateActivePlanningSession = useCallback(async (updatedFields: Partial<Omit<PlanningSession, 'id' | 'userId' | 'createdAt' | 'lastActivityAt'>>) => {
      if(activePlanningSessionId) {
          await updatePlanningSession(activePlanningSessionId, updatedFields);
      }
  }, [activePlanningSessionId, updatePlanningSession]);

  const getActivePlanningSession = useCallback((): PlanningSession | undefined => {
    return planningSessions.find(s => s.id === activePlanningSessionId);
  }, [planningSessions, activePlanningSessionId]);

  const updatePlanningSessionTitle = useCallback(async (sessionId: string, newTitle: string) => {
    if (!user?.uid) return;
    try {
      await updatePlanningSessionInFirestore(user.uid, sessionId, { title: newTitle });
    } catch (error) {
      console.error("Failed to update plan title in Firestore", error);
      toast({ title: "Error", description: "Could not update plan title.", variant: "destructive" });
    }
  }, [user, toast]);

  const deletePlanningSession = useCallback(async (sessionId: string) => {
    if (!user?.uid) return;
    const sessionToDelete = planningSessions.find(s => s.id === sessionId);
    try {
      // First, unlink from the meeting if necessary
      if (sessionToDelete?.sourceMeetingId) {
          await updateMeetingInFirestore(user.uid, sessionToDelete.sourceMeetingId, { planningSessionId: null });
      }
      // Then, delete the planning session document
      await deletePlanningSessionFromFirestore(user.uid, sessionId);
      if (activePlanningSessionId === sessionId) {
        setActivePlanningSessionIdState(null); 
      }
      toast({ title: "Plan Deleted", description: "The planning session has been removed." });
    } catch (error) {
      console.error("Failed to delete plan from Firestore", error);
      toast({ title: "Error", description: "Could not delete plan.", variant: "destructive" });
    }
  }, [user, toast, activePlanningSessionId, planningSessions]);

  return (
    <PlanningHistoryContext.Provider value={{
      planningSessions,
      activePlanningSessionId: activePlanningSessionId,
      isLoadingPlanningHistory,
      setActivePlanningSessionId,
      createNewPlanningSession,
      getActivePlanningSession,
      updatePlanningSessionTitle,
      deletePlanningSession,
      updateActivePlanningSession,
      updatePlanningSession,
    }}>
      {children}
    </PlanningHistoryContext.Provider>
  );
};

export const usePlanningHistory = () => {
  const context = useContext(PlanningHistoryContext);
  if (context === undefined) {
    throw new Error('usePlanningHistory must be used within a PlanningHistoryProvider');
  }
  return context;
};
