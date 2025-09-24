// src/types/meeting.ts
import type { BaseSession } from './chat';
import type { PersonSchema } from '@/ai/flows/process-pasted-content';
import type { ExtractedTaskSchema } from './chat';


/**
 * Represents a single meeting record in the database.
 * It stores the original transcript, the AI-generated summary and tasks,
 * and links to any Chat or Plan sessions that were created from this meeting.
 */
export interface Meeting extends BaseSession {
  originalTranscript: string;
  summary: string;
  attendees: PersonSchema[];
  extractedTasks: ExtractedTaskSchema[];
  chatSessionId?: string | null; // ID of the ChatSession created from this meeting
  planningSessionId?: string | null; // ID of the PlanningSession created from this meeting
  tags?: string[]; // For categorizing meetings
  keyMoments?: { timestamp: string; description: string }[];
  duration?: number;
  overallSentiment?: number; 
  speakerActivity?: { name: string; wordCount: number }[]; 
  allTaskLevels?: { 
    light: ExtractedTaskSchema[],
    medium: ExtractedTaskSchema[],
    detailed: ExtractedTaskSchema[],
  } | null;
}

    