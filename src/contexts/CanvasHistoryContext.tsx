// src/contexts/CanvasHistoryContext.tsx
"use client";

import React, { createContext, useContext, useState, useEffect, ReactNode, useCallback } from 'react';
import type { CanvasSession, CanvasNode } from '@/types/canvas';
import { useAuth } from '@/contexts/AuthContext';
import { useToast } from "@/hooks/use-toast";
import {
  addDoc,
  collection,
  query,
  where,
  orderBy,
  onSnapshot,
  updateDoc,
  deleteDoc,
  doc,
  serverTimestamp,
} from 'firebase/firestore';
import { getFirebaseServices } from '@/lib/firebase/config';

interface CanvasHistoryContextType {
  canvasSessions: CanvasSession[];
  activeCanvasSessionId: string | null;
  isLoadingCanvasHistory: boolean;
  setActiveCanvasSessionId: (sessionId: string | null) => void;
  createNewCanvasSession: (inputText: string, nodes: CanvasNode[], title?: string) => Promise<CanvasSession | undefined>;
  getActiveCanvasSession: () => CanvasSession | undefined;
  updateCanvasSessionTitle: (sessionId: string, newTitle: string) => Promise<void>;
  deleteCanvasSession: (sessionId: string) => Promise<void>;
  updateActiveCanvasSession: (updatedFields: Partial<Omit<CanvasSession, 'id' | 'userId' | 'createdAt' | 'lastActivityAt'>>) => Promise<void>;
}

const CanvasHistoryContext = createContext<CanvasHistoryContextType | undefined>(undefined);

export const CanvasHistoryProvider = ({ children }: { children: ReactNode }) => {
  const { user } = useAuth();
  const { toast } = useToast();
  const [canvasSessions, setCanvasSessions] = useState<CanvasSession[]>([]);
  const [activeCanvasSessionId, setActiveCanvasSessionIdState] = useState<string | null>(null);
  const [isLoadingCanvasHistory, setIsLoadingCanvasHistory] = useState(true);

  const canvasSessionCollectionPath = (userId: string) => `users/${userId}/canvasSessions`;

  useEffect(() => {
    if (user?.uid) {
      setIsLoadingCanvasHistory(true);
      const { db } = getFirebaseServices();
      if (!db) {
        setIsLoadingCanvasHistory(false);
        return;
      }
      const q = query(collection(db, canvasSessionCollectionPath(user.uid)), orderBy("lastActivityAt", "desc"));
      
      const unsubscribe = onSnapshot(q, (snapshot) => {
        const loadedSessions = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as CanvasSession));
        setCanvasSessions(loadedSessions);

        setActiveCanvasSessionIdState(prevActiveId => {
            const activeIdStillExists = loadedSessions.some(s => s.id === prevActiveId);
            if (activeIdStillExists) return prevActiveId;
            return loadedSessions.length > 0 ? loadedSessions[0].id : null;
        });
        setIsLoadingCanvasHistory(false);
      });
      return () => unsubscribe();
    } else {
      setCanvasSessions([]);
      setActiveCanvasSessionIdState(null);
      setIsLoadingCanvasHistory(false);
    }
  }, [user]);

  const setActiveCanvasSessionId = useCallback((sessionId: string | null) => {
    setActiveCanvasSessionIdState(sessionId);
  }, []);

  const createNewCanvasSession = useCallback(async (inputText: string, nodes: CanvasNode[], title?: string): Promise<CanvasSession | undefined> => {
    if (!user?.uid) {
      toast({ title: "Error", description: "You must be logged in.", variant: "destructive" });
      return undefined;
    }
    const { db } = getFirebaseServices();
    if (!db) return;

    const now = new Date();
    const sessionTitle = title || inputText.substring(0, 40).split('\n')[0] + (inputText.length > 40 ? '...' : '') || `Canvas ${now.toLocaleTimeString()}`;
    
    const newSessionData = {
      userId: user.uid,
      title: sessionTitle,
      inputText,
      nodes,
      createdAt: serverTimestamp(),
      lastActivityAt: serverTimestamp(),
    };
    try {
      const docRef = await addDoc(collection(db, canvasSessionCollectionPath(user.uid)), newSessionData);
      setActiveCanvasSessionIdState(docRef.id);
      return { 
        id: docRef.id, 
        ...newSessionData, 
        createdAt: now, 
        lastActivityAt: now 
      };
    } catch (error) {
      console.error("Failed to create new canvas session", error);
      toast({ title: "Error", description: "Could not create new canvas.", variant: "destructive" });
      return undefined;
    }
  }, [user, toast]);
  
  const updateCanvasSession = useCallback(async (sessionId: string, updatedFields: Partial<Omit<CanvasSession, 'id' | 'userId'>>) => {
     if (!user?.uid) return;
     const { db } = getFirebaseServices();
     if (!db) return;

     const sessionRef = doc(db, canvasSessionCollectionPath(user.uid), sessionId);
     try {
       await updateDoc(sessionRef, { ...updatedFields, lastActivityAt: serverTimestamp() });
     } catch (error) {
       console.error(`Failed to update canvas session ${sessionId}`, error);
       toast({ title: "Error", description: "Could not save canvas changes.", variant: "destructive" });
     }
  }, [user, toast]);
  
  const updateActiveCanvasSession = useCallback(async (updatedFields: Partial<Omit<CanvasSession, 'id' | 'userId' | 'createdAt' | 'lastActivityAt'>>) => {
      if(activeCanvasSessionId) {
          await updateCanvasSession(activeCanvasSessionId, updatedFields);
      }
  }, [activeCanvasSessionId, updateCanvasSession]);

  const getActiveCanvasSession = useCallback((): CanvasSession | undefined => {
    return canvasSessions.find(s => s.id === activeCanvasSessionId);
  }, [canvasSessions, activeCanvasSessionId]);

  const updateCanvasSessionTitle = useCallback(async (sessionId: string, newTitle: string) => {
    await updateCanvasSession(sessionId, { title: newTitle });
  }, [updateCanvasSession]);

  const deleteCanvasSession = useCallback(async (sessionId: string) => {
    if (!user?.uid) return;
    const { db } = getFirebaseServices();
    if (!db) return;
    const sessionRef = doc(db, canvasSessionCollectionPath(user.uid), sessionId);
    try {
      await deleteDoc(sessionRef);
      if (activeCanvasSessionId === sessionId) {
        setActiveCanvasSessionIdState(null); 
      }
      toast({ title: "Canvas Deleted", description: "The canvas session has been removed." });
    } catch (error) {
      console.error("Failed to delete canvas session", error);
      toast({ title: "Error", description: "Could not delete canvas.", variant: "destructive" });
    }
  }, [user, toast, activeCanvasSessionId]);

  return (
    <CanvasHistoryContext.Provider value={{ 
      canvasSessions, 
      activeCanvasSessionId, 
      isLoadingCanvasHistory,
      setActiveCanvasSessionId, 
      createNewCanvasSession, 
      getActiveCanvasSession,
      updateCanvasSessionTitle,
      deleteCanvasSession,
      updateActiveCanvasSession,
    }}>
      {children}
    </CanvasHistoryContext.Provider>
  );
};

export const useCanvasHistory = () => {
  const context = useContext(CanvasHistoryContext);
  if (context === undefined) {
    throw new Error('useCanvasHistory must be used within a CanvasHistoryProvider');
  }
  return context;
};

    