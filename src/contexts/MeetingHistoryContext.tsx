
// src/contexts/MeetingHistoryContext.tsx
"use client";

import React, { createContext, useContext, useState, useEffect, ReactNode, useCallback } from 'react';
import type { Meeting, ExtractedTaskSchema } from '@/types/chat';
import { useAuth } from '@/contexts/AuthContext';
import { useToast } from "@/hooks/use-toast";
import {
  addMeetingToFirestore,
  onUserMeetingsSnapshot,
  updateMeetingInFirestore,
  deleteMeetingFromFirestore,
  sanitizeTaskForFirestore,
} from '@/lib/firebase/firestore';

interface MeetingHistoryContextType {
  meetings: Meeting[];
  activeMeetingId: string | null;
  isLoadingMeetingHistory: boolean;
  setActiveMeetingId: (sessionId: string | null) => void;
  createNewMeeting: (meetingData: Omit<Meeting, 'id' | 'userId' | 'createdAt' | 'lastActivityAt'>) => Promise<Meeting | undefined>;
  getActiveMeeting: () => Meeting | undefined;
  updateMeeting: (sessionId: string, updatedFields: Partial<Omit<Meeting, 'id' | 'userId' | 'createdAt' | 'lastActivityAt'>>) => Promise<void>;
  deleteMeeting: (sessionId: string) => Promise<void>;
}

const MeetingHistoryContext = createContext<MeetingHistoryContextType | undefined>(undefined);

export const MeetingHistoryProvider = ({ children }: { children: ReactNode }) => {
  const { user } = useAuth();
  const { toast } = useToast();
  const [meetings, setMeetings] = useState<Meeting[]>([]);
  const [activeMeetingId, setActiveMeetingIdState] = useState<string | null>(null);
  const [isLoadingMeetingHistory, setIsLoadingMeetingHistory] = useState(true);

  useEffect(() => {
    if (user?.uid) {
      setIsLoadingMeetingHistory(true);
      const unsubscribe = onUserMeetingsSnapshot(user.uid, (loadedMeetings) => {
        const sanitizedMeetings = loadedMeetings.map(m => ({
            ...m,
            extractedTasks: (m.extractedTasks || []).map(task => sanitizeTaskForFirestore(task as ExtractedTaskSchema)),
            attendees: m.attendees || [],
        }));
        setMeetings(sanitizedMeetings);

        setActiveMeetingIdState(prevActiveId => {
            const activeIdStillExists = sanitizedMeetings.some(s => s.id === prevActiveId);
            if (activeIdStillExists) {
                return prevActiveId;
            }
            // Sort by lastActivityAt descending to get the most recent
            const sortedMeetings = [...sanitizedMeetings].sort((a, b) => 
                (b.lastActivityAt?.toMillis() || 0) - (a.lastActivityAt?.toMillis() || 0)
            );
            return sortedMeetings.length > 0 ? sortedMeetings[0].id : null;
        });
        
        setIsLoadingMeetingHistory(false);
      });
      return () => unsubscribe();
    } else {
      setMeetings([]);
      setActiveMeetingIdState(null);
      setIsLoadingMeetingHistory(false);
    }
  }, [user]);

  const setActiveMeetingId = useCallback((sessionId: string | null) => {
    setActiveMeetingIdState(sessionId);
  }, []);

  const createNewMeeting = useCallback(async (meetingData: Omit<Meeting, 'id' | 'userId' | 'createdAt' | 'lastActivityAt'>): Promise<Meeting | undefined> => {
    if (!user?.uid) {
      toast({ title: "Error", description: "You must be logged in.", variant: "destructive" });
      return undefined;
    }
    
    const sanitizedData = {
        ...meetingData,
        extractedTasks: (meetingData.extractedTasks || []).map(task => sanitizeTaskForFirestore(task as ExtractedTaskSchema)),
        allTaskLevels: meetingData.allTaskLevels || null,
    };

    try {
      const newMeetingId = await addMeetingToFirestore(user.uid, sanitizedData);
      setActiveMeetingIdState(newMeetingId);
      toast({ title: "Meeting Created", description: `Meeting "${meetingData.title}" has been saved.` });
      return {
        ...sanitizedData,
        id: newMeetingId,
        userId: user.uid,
        createdAt: new Date(),
        lastActivityAt: new Date()
      };
    } catch (error) {
      console.error("Failed to create new meeting in Firestore", error);
      toast({ title: "Error", description: "Could not create new meeting record.", variant: "destructive" });
      return undefined;
    }
  }, [user, toast]);
  
  const updateMeeting = useCallback(async (sessionId: string, updatedFields: Partial<Omit<Meeting, 'id' | 'userId' | 'createdAt' | 'lastActivityAt'>>) => {
    if (!user?.uid) return;
    try {
      await updateMeetingInFirestore(user.uid, sessionId, updatedFields);
    } catch (error) {
      console.error(`Failed to update meeting ${sessionId} in Firestore`, error);
      toast({ title: "Error", description: "Could not save meeting changes.", variant: "destructive" });
    }
  }, [user, toast]);

  const getActiveMeeting = useCallback((): Meeting | undefined => {
    return meetings.find(s => s.id === activeMeetingId);
  }, [meetings, activeMeetingId]);

  const deleteMeeting = useCallback(async (sessionId: string) => {
    if (!user?.uid) {
        toast({ title: "Authentication Error", description: "You must be logged in to delete a meeting.", variant: "destructive" });
        return;
    }
    try {
      await deleteMeetingFromFirestore(user.uid, sessionId);
      if (activeMeetingId === sessionId) {
        setActiveMeetingIdState(null); // Or set to the next available one
      }
      toast({ title: "Meeting Deleted", description: "The meeting and its linked sessions have been removed." });
    } catch (error) {
      console.error("Failed to delete meeting from Firestore", error);
      toast({ title: "Error", description: "Could not delete meeting.", variant: "destructive" });
    }
  }, [user, toast, activeMeetingId]);

  return (
    <MeetingHistoryContext.Provider value={{
      meetings,
      activeMeetingId,
      isLoadingMeetingHistory,
      setActiveMeetingId,
      createNewMeeting,
      getActiveMeeting,
      updateMeeting,
      deleteMeeting,
    }}>
      {children}
    </MeetingHistoryContext.Provider>
  );
};

export const useMeetingHistory = () => {
  const context = useContext(MeetingHistoryContext);
  if (context === undefined) {
    throw new Error('useMeetingHistory must be used within a MeetingHistoryProvider');
  }
  return context;
};
