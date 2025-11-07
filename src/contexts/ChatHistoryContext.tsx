// src/contexts/ChatHistoryContext.tsx
"use client";

import React, { createContext, useContext, useState, useEffect, ReactNode, useCallback } from 'react';
import type { Message, ChatSession, ExtractedTaskSchema } from '@/types/chat';
import { useAuth } from '@/contexts/AuthContext';
import { useToast } from "@/hooks/use-toast";
import {
  addChatSessionToFirestore,
  onUserChatSessionsSnapshot,
  updateChatSessionInFirestore,
  deleteChatSessionFromFirestore,
  updateMeetingInFirestore,
  sanitizeTaskForFirestore, // This is now the single source of truth for sanitization
} from '@/lib/firebase/firestore';


interface ChatHistoryContextType {
  sessions: ChatSession[];
  activeSessionId: string | null;
  isLoadingHistory: boolean;
  setActiveSessionId: (sessionId: string | null) => void;
  createNewSession: (options?: {
    initialMessage?: Message;
    title?: string;
    sourceMeetingId?: string;
    initialTasks?: ExtractedTaskSchema[];
    initialPeople?: any[];
    allTaskLevels?: any;
  }) => Promise<ChatSession | undefined>;
  addMessageToActiveSession: (message: Message) => Promise<void>;
  getActiveSession: () => ChatSession | undefined;
  updateSessionTitle: (sessionId: string, newTitle: string) => Promise<void>;
  deleteSession: (sessionId: string) => Promise<void>;
  updateActiveSessionSuggestions: (suggestions: ExtractedTaskSchema[]) => Promise<void>;
  removeSuggestionFromActiveSession: (suggestionId: string) => Promise<void>;
  updateSession: (sessionId: string, updatedFields: Partial<Omit<ChatSession, 'id' | 'userId' | 'createdAt' | 'lastActivityAt'>>) => Promise<void>;
}

const ChatHistoryContext = createContext<ChatHistoryContextType | undefined>(undefined);

export const ChatHistoryProvider = ({ children }: { children: ReactNode }) => {
  const { user } = useAuth();
  const { toast } = useToast();
  const [sessions, setSessions] = useState<ChatSession[]>([]);
  const [activeSessionId, setActiveSessionIdState] = useState<string | null>(null);
  const [isLoadingHistory, setIsLoadingHistory] = useState(true);

  useEffect(() => {
    if (user?.uid) {
      setIsLoadingHistory(true);
      const unsubscribe = onUserChatSessionsSnapshot(user.uid, (loadedSessions) => {
        const sanitizedSessions = loadedSessions.map(s => ({
          ...s,
          suggestedTasks: (s.suggestedTasks || []).map(t => sanitizeTaskForFirestore(t as ExtractedTaskSchema)),
          createdAt: s.createdAt, 
          lastActivityAt: s.lastActivityAt,
          people: s.people || [], // Ensure people is an array
        }));
        setSessions(sanitizedSessions);

        // Check if the currently active session still exists after the update
        if (prevActiveId => sanitizedSessions.some(s => s.id === prevActiveId)) {
            // If it exists, do nothing, keep it active
        } else {
            // If it doesn't exist (e.g., was deleted), set a new active session
            const sortedSessions = [...sanitizedSessions].sort((a,b) => (b.lastActivityAt?.toMillis() || 0) - (a.lastActivityAt?.toMillis() || 0));
            setActiveSessionIdState(sortedSessions.length > 0 ? sortedSessions[0].id : null);
        }
        
        setIsLoadingHistory(false);
      });
      return () => unsubscribe();
    } else {
      setSessions([]);
      setActiveSessionIdState(null);
      setIsLoadingHistory(false);
    }
  }, [user]);

  const setActiveSessionId = useCallback((sessionId: string | null) => {
    setActiveSessionIdState(sessionId);
  }, []);

  const createNewSession = useCallback(async (options: {
    initialMessage?: Message;
    title?: string;
    sourceMeetingId?: string;
    initialTasks?: ExtractedTaskSchema[];
    initialPeople?: any[];
    allTaskLevels?: any;
  } = {}): Promise<ChatSession | undefined> => {
    const { initialMessage, title, sourceMeetingId, initialTasks, initialPeople, allTaskLevels } = options;

    if (!user?.uid) {
      toast({ title: "Error", description: "You must be logged in to create a session.", variant: "destructive" });
      return undefined;
    }
    const now = new Date();
    const sessionTitle = title || initialMessage?.text.substring(0, 30).split('\n')[0] || `Chat ${now.toLocaleTimeString()}`;

    const newSessionData: Omit<ChatSession, 'id' | 'userId' | 'createdAt' | 'lastActivityAt'> = {
      title: sessionTitle,
      messages: initialMessage ? [initialMessage] : [],
      suggestedTasks: (initialTasks || []).map(sanitizeTaskForFirestore),
      people: initialPeople || [],
      folderId: null,
      sourceMeetingId: sourceMeetingId || null,
      allTaskLevels: allTaskLevels || null,
    };
    try {
      const newSessionId = await addChatSessionToFirestore(user.uid, newSessionData);
      setActiveSessionIdState(newSessionId); 
      return { 
        ...newSessionData, 
        id: newSessionId, 
        userId: user.uid, 
        createdAt: new Date(), 
        lastActivityAt: new Date() 
      }; 
    } catch (error) {
      console.error("Failed to create new session in Firestore", error);
      toast({ title: "Error", description: "Could not create new chat session.", variant: "destructive" });
      return undefined;
    }
  }, [user, toast]);
  
  const updateSession = useCallback(async (sessionId: string, updatedFields: Partial<Omit<ChatSession, 'id' | 'userId' | 'createdAt' | 'lastActivityAt'>>) => {
     if (!user?.uid) return;
      try {
        await updateChatSessionInFirestore(user.uid, sessionId, updatedFields);
        
        // Sync back to meeting object if it's a linked chat
        const session = sessions.find(s => s.id === sessionId);
        if (session?.sourceMeetingId && updatedFields.suggestedTasks) {
            await updateMeetingInFirestore(user.uid, session.sourceMeetingId, { extractedTasks: updatedFields.suggestedTasks });
        }

      } catch (error) {
        console.error(`Failed to update session ${sessionId} in Firestore`, error);
        // Do not show toast for every background save. Let caller decide.
        // toast({ title: "Error", description: "Could not save session changes.", variant: "destructive" });
      }
  }, [user, sessions]);

  const addMessageToActiveSession = useCallback(async (message: Message) => {
    if (!user?.uid || !activeSessionId) return;

    setSessions(currentSessions => {
        const newSessions = [...currentSessions];
        const sessionIndex = newSessions.findIndex(s => s.id === activeSessionId);
        if (sessionIndex === -1) return currentSessions;

        const targetSession = { ...newSessions[sessionIndex] };
        
        let newMessagesArray;
        const existingIndicatorIndex = targetSession.messages.findIndex(m => m.id === 'ai-typing-indicator');

        if (message.id === 'ai-typing-indicator') {
            if (existingIndicatorIndex === -1) {
                newMessagesArray = [...targetSession.messages, message];
            } else {
                return currentSessions;
            }
        } else {
             const messagesWithoutIndicator = targetSession.messages.filter(m => m.id !== 'ai-typing-indicator');
             newMessagesArray = [...messagesWithoutIndicator, message];
        }

        const updatedSession = {
            ...targetSession,
            messages: newMessagesArray,
            lastActivityAt: new Date(),
        };

        newSessions[sessionIndex] = updatedSession;
        
        if (message.id !== 'ai-typing-indicator') {
            updateChatSessionInFirestore(user.uid, activeSessionId, { messages: updatedSession.messages }).catch(error => {
                console.error("Failed to update session messages in Firestore", error);
                toast({ title: "Error", description: "Could not save message.", variant: "destructive" });
            });
        }
        
        return newSessions;
    });
}, [user, activeSessionId, toast]);


  const getActiveSession = useCallback((): ChatSession | undefined => {
    return sessions.find(s => s.id === activeSessionId);
  }, [sessions, activeSessionId]);

  const updateSessionTitle = useCallback(async (sessionId: string, newTitle: string) => {
    if (!user?.uid) return;
    try {
      await updateChatSessionInFirestore(user.uid, sessionId, { title: newTitle }, true);
    } catch (error) {
      console.error("Failed to update session title in Firestore", error);
      toast({ title: "Error", description: "Could not update session title.", variant: "destructive" });
    }
  }, [user, toast]);

  const deleteSession = useCallback(async (sessionId: string) => {
    if (!user?.uid) return;
    const sessionToDelete = sessions.find(s => s.id === sessionId);

    try {
      if (sessionToDelete?.sourceMeetingId) {
        await updateMeetingInFirestore(user.uid, sessionToDelete.sourceMeetingId, { chatSessionId: null });
      }
      await deleteChatSessionFromFirestore(user.uid, sessionId);
      toast({ title: "Session Deleted", description: "The chat session has been removed." });
    } catch (error) {
      console.error("Failed to delete session from Firestore", error);
      toast({ title: "Error", description: "Could not delete session.", variant: "destructive" });
    }
  }, [user, toast, sessions]);

  const updateActiveSessionSuggestions = useCallback(async (newSuggestions: ExtractedTaskSchema[]) => {
    if (!user?.uid || !activeSessionId) return;
    try {
      const sanitizedSuggestions = newSuggestions.map(sanitizeTaskForFirestore);
      await updateSession(activeSessionId, { suggestedTasks: sanitizedSuggestions });
    } catch (error) {
      console.error("Failed to update session suggestions in Firestore", error);
    }
  }, [user, activeSessionId, updateSession]);

  const removeSuggestionFromActiveSession = useCallback(async (suggestionId: string) => {
    if (!user?.uid || !activeSessionId) return;
    const currentSession = sessions.find(s => s.id === activeSessionId);
    if (!currentSession) return;

    const updatedSuggestions = (currentSession.suggestedTasks || []).filter(task => task.id !== suggestionId);
    try {
      const sanitizedUpdatedSuggestions = updatedSuggestions.map(sanitizeTaskForFirestore); 
      await updateSession(activeSessionId, { suggestedTasks: sanitizedUpdatedSuggestions });
    } catch (error) {
      console.error("Failed to remove suggestion in Firestore", error);
      toast({ title: "Error", description: "Could not remove AI suggestion.", variant: "destructive" });
    }
  }, [user, activeSessionId, sessions, toast, updateSession]);

  return (
    <ChatHistoryContext.Provider value={{ 
      sessions, 
      activeSessionId, 
      isLoadingHistory,
      setActiveSessionId, 
      createNewSession, 
      addMessageToActiveSession,
      getActiveSession,
      updateSessionTitle,
      deleteSession,
      updateActiveSessionSuggestions,
      removeSuggestionFromActiveSession,
      updateSession,
    }}>
      {children}
    </ChatHistoryContext.Provider>
  );
};

export const useChatHistory = () => {
  const context = useContext(ChatHistoryContext);
  if (context === undefined) {
    throw new Error('useChatHistory must be used within a ChatHistoryProvider');
  }
  return context;
};
