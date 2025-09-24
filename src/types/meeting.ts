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
  // New detailed fields from your design
  agenda?: string[];
  keyMoments?: { timestamp: string; description: string }[];
  files?: { id: string; name: string; kind: string; size: string }[];
  recordingUrl?: string;
  duration?: number;
  overallSentiment?: number; // Changed name for clarity
  speakerActivity?: { name: string; wordCount: number }[]; // Added for activity chart
  allTaskLevels?: { // Added to store all granularity levels
    light: ExtractedTaskSchema[],
    medium: ExtractedTaskSchema[],
    detailed: ExtractedTaskSchema[],
  } | null;
}
