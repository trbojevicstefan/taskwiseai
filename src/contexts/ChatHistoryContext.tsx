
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
} from '@/lib/firebase/firestore';
import { v4 as uuidv4 } from 'uuid';

// Helper function to sanitize ExtractedTaskSchema for Firestore
function sanitizeTaskForFirestore(task: ExtractedTaskSchema): ExtractedTaskSchema {
  return {
    id: task.id || uuidv4(),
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
    assignee: task.assignee ?? null,
    assigneeName: task.assigneeName ?? null,
  };
}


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
        toast({ title: "Error", description: "Could not save session changes.", variant: "destructive" });
      }
  }, [user, toast, sessions]);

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
            // Add the indicator if it doesn't already exist
            if (existingIndicatorIndex === -1) {
                newMessagesArray = [...targetSession.messages, message];
            } else {
                return currentSessions; // Do nothing if it's already there
            }
        } else if (message.sender === 'ai' && message.id !== 'ai-typing-indicator') {
            // This is the final AI response. Remove the indicator and add the new message.
             const messagesWithoutIndicator = targetSession.messages.filter(m => m.id !== 'ai-typing-indicator');
             newMessagesArray = [...messagesWithoutIndicator, message];
        } else {
            // This is a user message. Just add it.
            newMessagesArray = [...targetSession.messages, message];
        }

        const updatedSession = {
            ...targetSession,
            messages: newMessagesArray,
            lastActivityAt: new Date(),
        };

        newSessions[sessionIndex] = updatedSession;
        
        // Persist to Firestore only for non-indicator messages or final AI messages.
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
      // Pass true to avoid updating the timestamp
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
      // First, unlink from the meeting if necessary
      if (sessionToDelete?.sourceMeetingId) {
        await updateMeetingInFirestore(user.uid, sessionToDelete.sourceMeetingId, { chatSessionId: null });
      }
      // Then, delete the chat session document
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
      toast({ title: "Error", description: "Could not update AI suggestions.", variant: "destructive" });
    }
  }, [user, activeSessionId, toast, updateSession]);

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
