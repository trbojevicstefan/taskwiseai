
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
} from '@/lib/firebase/firestore';

// Helper function to sanitize ExtractedTaskSchema for Firestore
function sanitizeTaskForFirestore(task: ExtractedTaskSchema): ExtractedTaskSchema {
  return {
    id: task.id,
    title: task.title,
    description: task.description ?? null,
    priority: task.priority || 'medium',
    dueAt: task.dueAt ?? null,
    subtasks: task.subtasks ? task.subtasks.map(sanitizeTaskForFirestore) : null,
    addedToProjectId: task.addedToProjectId ?? null,
    addedToProjectName: task.addedToProjectName ?? null,
    firestoreTaskId: task.firestoreTaskId ?? null,
    researchBrief: task.researchBrief ?? null,
    aiAssistanceText: task.aiAssistanceText ?? null,
  };
}


interface ChatHistoryContextType {
  sessions: ChatSession[];
  activeSessionId: string | null;
  isLoadingHistory: boolean;
  setActiveSessionId: (sessionId: string | null) => void;
  createNewSession: (initialMessage?: Message) => Promise<ChatSession | undefined>;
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
          suggestedTasks: (s.suggestedTasks || []).map(sanitizeTaskForFirestore), // Sanitize on load too
          createdAt: s.createdAt, 
          lastActivityAt: s.lastActivityAt, 
        }));
        setSessions(sanitizedSessions);

        setActiveSessionIdState(prevActiveId => {
            const activeIdStillExists = sanitizedSessions.some(s => s.id === prevActiveId);
            if (activeIdStillExists) {
                return prevActiveId;
            }
            return sanitizedSessions.length > 0 ? sanitizedSessions[0].id : null;
        });
        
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

  const createNewSession = useCallback(async (initialMessage?: Message): Promise<ChatSession | undefined> => {
    if (!user?.uid) {
      toast({ title: "Error", description: "You must be logged in to create a session.", variant: "destructive" });
      return undefined;
    }
    const now = new Date();
    const newSessionData: Omit<ChatSession, 'id' | 'userId' | 'createdAt' | 'lastActivityAt'> = {
      title: initialMessage?.text.substring(0, 30).split('\n')[0] || `Chat ${now.toLocaleTimeString()}`,
      messages: initialMessage ? [initialMessage] : [],
      suggestedTasks: [], // Initially empty, no need to sanitize yet
      folderId: null,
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
      } catch (error) {
        console.error(`Failed to update session ${sessionId} in Firestore`, error);
        toast({ title: "Error", description: "Could not save session changes.", variant: "destructive" });
      }
  }, [user, toast]);

  const addMessageToActiveSession = useCallback(async (message: Message) => {
    if (!user?.uid || !activeSessionId) return;

    setSessions(currentSessions => {
        const sessionIndex = currentSessions.findIndex(s => s.id === activeSessionId);
        if (sessionIndex === -1) {
            console.error(`Could not find session with ID ${activeSessionId} to add message.`);
            return currentSessions;
        }

        const newSessions = [...currentSessions];
        const targetSession = { ...newSessions[sessionIndex] };
        let updatedMessages: Message[];

        const indicatorIndex = targetSession.messages.findIndex(m => m.id === 'ai-typing-indicator');

        // This is a user message, or the first time the typing indicator is added
        if (message.sender === 'user' || (message.sender === 'ai' && message.text === '' && indicatorIndex === -1)) {
            updatedMessages = [...targetSession.messages, message];
        } 
        // This is the final AI response, meant to replace the indicator
        else if (message.sender === 'ai' && message.text !== '' && indicatorIndex !== -1) {
            updatedMessages = [...targetSession.messages];
            // Replace the indicator with the final message content
            updatedMessages[indicatorIndex] = { ...message, id: `ai-msg-${Date.now()}` }; 
        } 
        else {
             // Fallback to avoid adding duplicate indicators or other weird states
            updatedMessages = targetSession.messages;
        }

        newSessions[sessionIndex] = {
            ...targetSession,
            messages: updatedMessages,
            lastActivityAt: new Date(),
        };

        // Only persist to Firestore when it's not a temporary indicator
        if (message.text !== '') {
            updateChatSessionInFirestore(user.uid, activeSessionId, { messages: updatedMessages }).catch(error => {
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
      await updateChatSessionInFirestore(user.uid, sessionId, { title: newTitle });
    } catch (error) {
      console.error("Failed to update session title in Firestore", error);
      toast({ title: "Error", description: "Could not update session title.", variant: "destructive" });
    }
  }, [user, toast]);

  const deleteSession = useCallback(async (sessionId: string) => {
    if (!user?.uid) return;
    try {
      await deleteChatSessionFromFirestore(user.uid, sessionId);
      toast({ title: "Session Deleted", description: "The chat session has been removed." });
    } catch (error) {
      console.error("Failed to delete session from Firestore", error);
      toast({ title: "Error", description: "Could not delete session.", variant: "destructive" });
    }
  }, [user, toast]);

  const updateActiveSessionSuggestions = useCallback(async (newSuggestions: ExtractedTaskSchema[]) => {
    if (!user?.uid || !activeSessionId) return;
    try {
      const sanitizedSuggestions = newSuggestions.map(sanitizeTaskForFirestore);
      await updateChatSessionInFirestore(user.uid, activeSessionId, { suggestedTasks: sanitizedSuggestions });
    } catch (error) {
      console.error("Failed to update session suggestions in Firestore", error);
      toast({ title: "Error", description: "Could not update AI suggestions.", variant: "destructive" });
    }
  }, [user, activeSessionId, toast]);

  const removeSuggestionFromActiveSession = useCallback(async (suggestionId: string) => {
    if (!user?.uid || !activeSessionId) return;
    const currentSession = sessions.find(s => s.id === activeSessionId);
    if (!currentSession) return;

    const updatedSuggestions = currentSession.suggestedTasks.filter(task => task.id !== suggestionId);
    try {
      // Sanitize just in case, though filtering shouldn't introduce undefined
      const sanitizedUpdatedSuggestions = updatedSuggestions.map(sanitizeTaskForFirestore); 
      await updateChatSessionInFirestore(user.uid, activeSessionId, { suggestedTasks: sanitizedUpdatedSuggestions });
    } catch (error) {
      console.error("Failed to remove suggestion in Firestore", error);
      toast({ title: "Error", description: "Could not remove AI suggestion.", variant: "destructive" });
    }
  }, [user, activeSessionId, sessions, toast]);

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
