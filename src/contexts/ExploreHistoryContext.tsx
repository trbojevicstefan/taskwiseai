
// src/contexts/ExploreHistoryContext.tsx
"use client";

import React, { createContext, useContext, useState, useEffect, ReactNode, useCallback } from 'react';
import type { ExploreSession, ExtractedTaskSchema } from '@/types/chat';
import { useAuth } from '@/contexts/AuthContext';
import { useToast } from "@/hooks/use-toast";
import {
  addExploreSessionToFirestore,
  onUserExploreSessionsSnapshot,
  updateExploreSessionInFirestore,
  deleteExploreSessionFromFirestore,
  sanitizeTaskForFirestore,
} from '@/lib/firebase/firestore';

interface ExploreHistoryContextType {
  exploreSessions: ExploreSession[];
  activeExploreSessionId: string | null;
  isLoadingExploreHistory: boolean;
  setActiveExploreSessionId: (sessionId: string | null) => void;
  createNewExploreSession: (inputText: string, exploredTasks: ExtractedTaskSchema[], title?: string) => Promise<ExploreSession | undefined>;
  getActiveExploreSession: () => ExploreSession | undefined;
  updateExploreSessionTitle: (sessionId: string, newTitle: string) => Promise<void>;
  deleteExploreSession: (sessionId: string) => Promise<void>;
  updateActiveExploreSession: (updatedFields: Partial<Omit<ExploreSession, 'id' | 'userId' | 'createdAt' | 'lastActivityAt'>>) => Promise<void>;
  updateExploreSession: (sessionId: string, updatedFields: Partial<Omit<ExploreSession, 'id' | 'userId' | 'createdAt' | 'lastActivityAt'>>) => Promise<void>;
}

const ExploreHistoryContext = createContext<ExploreHistoryContextType | undefined>(undefined);

export const ExploreHistoryProvider = ({ children }: { children: ReactNode }) => {
  const { user } = useAuth();
  const { toast } = useToast();
  const [exploreSessions, setExploreSessions] = useState<ExploreSession[]>([]);
  const [activeExploreSessionId, setActiveExploreSessionIdState] = useState<string | null>(null);
  const [isLoadingExploreHistory, setIsLoadingExploreHistory] = useState(true);

  useEffect(() => {
    if (user?.uid) {
      setIsLoadingExploreHistory(true);
      const unsubscribe = onUserExploreSessionsSnapshot(user.uid, (loadedSessions) => {
        const sanitizedSessions = loadedSessions.map(s => ({
            ...s,
            exploredTasks: (s.exploredTasks || []).map(task => sanitizeTaskForFirestore(task as ExtractedTaskSchema)),
        }));
        setExploreSessions(sanitizedSessions);

        setActiveExploreSessionIdState(prevActiveId => {
            const activeIdStillExists = sanitizedSessions.some(s => s.id === prevActiveId);
            if (activeIdStillExists) {
                return prevActiveId;
            }
            return sanitizedSessions.length > 0 ? sanitizedSessions[0].id : null;
        });

        setIsLoadingExploreHistory(false);
      });
      return () => unsubscribe();
    } else {
      setExploreSessions([]);
      setActiveExploreSessionIdState(null);
      setIsLoadingExploreHistory(false);
    }
  }, [user]);

  const setActiveExploreSessionId = useCallback((sessionId: string | null) => {
    setActiveExploreSessionIdState(sessionId);
  }, []);

  const createNewExploreSession = useCallback(async (inputText: string, exploredTasks: ExtractedTaskSchema[], title?: string): Promise<ExploreSession | undefined> => {
    if (!user?.uid) {
      toast({ title: "Error", description: "You must be logged in.", variant: "destructive" });
      return undefined;
    }
    const now = new Date();
    const sessionTitle = title || inputText.substring(0, 40).split('\n')[0] + (inputText.length > 40 ? '...' : '') || `Exploration ${now.toLocaleTimeString()}`;
    const sanitizedTasks = (exploredTasks || []).map(task => sanitizeTaskForFirestore(task as ExtractedTaskSchema));
    const newSessionData: Omit<ExploreSession, 'id' | 'userId' | 'createdAt' | 'lastActivityAt'> = {
      title: sessionTitle,
      inputText,
      exploredTasks: sanitizedTasks,
      folderId: null,
    };
    try {
      const newSessionId = await addExploreSessionToFirestore(user.uid, newSessionData);
      setActiveExploreSessionIdState(newSessionId);
      return { 
        ...newSessionData, 
        id: newSessionId, 
        userId: user.uid, 
        createdAt: new Date(),
        lastActivityAt: new Date()
      };
    } catch (error) {
      console.error("Failed to create new explore session in Firestore", error);
      toast({ title: "Error", description: "Could not create new exploration.", variant: "destructive" });
      return undefined;
    }
  }, [user, toast]);
  
  const updateExploreSession = useCallback(async (sessionId: string, updatedFields: Partial<Omit<ExploreSession, 'id' | 'userId' | 'createdAt' | 'lastActivityAt'>>) => {
     if (!user?.uid) return;
    let fieldsToUpdate = { ...updatedFields };
    if (fieldsToUpdate.exploredTasks) {
        fieldsToUpdate.exploredTasks = (fieldsToUpdate.exploredTasks || []).map(task => sanitizeTaskForFirestore(task as ExtractedTaskSchema));
    }
     try {
      await updateExploreSessionInFirestore(user.uid, sessionId, fieldsToUpdate);
    } catch (error) {
      console.error(`Failed to update explore session ${sessionId} in Firestore`, error);
      toast({ title: "Error", description: "Could not save exploration changes.", variant: "destructive" });
    }
  }, [user, toast]);
  
  const updateActiveExploreSession = useCallback(async (updatedFields: Partial<Omit<ExploreSession, 'id' | 'userId' | 'createdAt' | 'lastActivityAt'>>) => {
      if(activeExploreSessionId) {
        await updateExploreSession(activeExploreSessionId, updatedFields);
      }
  }, [activeExploreSessionId, updateExploreSession]);

  const getActiveExploreSession = useCallback((): ExploreSession | undefined => {
    return exploreSessions.find(s => s.id === activeExploreSessionId);
  }, [exploreSessions, activeExploreSessionId]);

  const updateExploreSessionTitle = useCallback(async (sessionId: string, newTitle: string) => {
    if (!user?.uid) return;
    try {
      await updateExploreSessionInFirestore(user.uid, sessionId, { title: newTitle });
    } catch (error) {
      console.error("Failed to update exploration title in Firestore", error);
      toast({ title: "Error", description: "Could not update exploration title.", variant: "destructive" });
    }
  }, [user, toast]);

  const deleteExploreSession = useCallback(async (sessionId: string) => {
    if (!user?.uid) return;
    try {
      await deleteExploreSessionFromFirestore(user.uid, sessionId);
      if (activeExploreSessionId === sessionId) {
        setActiveExploreSessionIdState(null);
      }
      toast({ title: "Exploration Deleted", description: "The exploration session has been removed." });
    } catch (error) {
      console.error("Failed to delete exploration from Firestore", error);
      toast({ title: "Error", description: "Could not delete exploration.", variant: "destructive" });
    }
  }, [user, toast, activeExploreSessionId]);

  return (
    <ExploreHistoryContext.Provider value={{ 
      exploreSessions, 
      activeExploreSessionId, 
      isLoadingExploreHistory,
      setActiveExploreSessionId, 
      createNewExploreSession, 
      getActiveExploreSession,
      updateExploreSessionTitle,
      deleteExploreSession,
      updateActiveExploreSession,
      updateExploreSession,
    }}>
      {children}
    </ExploreHistoryContext.Provider>
  );
};

export const useExploreHistory = () => {
  const context = useContext(ExploreHistoryContext);
  if (context === undefined) {
    throw new Error('useExploreHistory must be used within a ExploreHistoryProvider');
  }
  return context;
};
