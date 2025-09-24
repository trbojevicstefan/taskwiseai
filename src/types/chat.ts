// src/types/chat.ts
import type { AppUser } from '@/contexts/AuthContext';
import type { PersonSchema } from '@/ai/flows/process-pasted-content';


// Task schema extracted from AI flow
export interface ExtractedTaskSchema {
  id: string; // Temporary ID, will be replaced by Firestore ID on save
  title: string;
  description?: string | null; // Allow null
  priority: 'high' | 'medium' | 'low';
  dueAt?: string | Date | null; // Allow string, Date, or null
  subtasks?: ExtractedTaskSchema[] | null; // Allow null
  assignee?: Partial<AppUser> | null;
  assigneeName?: string | null;
  addedToProjectId?: string | null; // To mark if task has been added
  addedToProjectName?: string | null; // To display which project it was added to
  firestoreTaskId?: string | null; // ID of the task in Firestore once added
  researchBrief?: string | null; 
  aiAssistanceText?: string | null; // Added to store task assistance
  sourceSessionId?: string; // To trace back to the session it came from
  isPersonGroup?: boolean; // Display-only hint for UI
}

export interface Message {
  id: string; // Firestore document ID or temporary client-side ID
  text: string;
  attachedContent?: string | null; // New field for large pasted content
  sender: 'user' | 'ai';
  timestamp: number; // Firestore Timestamp or client-side number
  avatar?: string;
  name?: string;
}

export interface BaseSession {
    id: string;
    userId?: string;
    title: string;
    createdAt: any;
    lastActivityAt: any;
    folderId?: string | null;
}

export interface ChatSession extends BaseSession {
  messages: Message[]; 
  suggestedTasks: ExtractedTaskSchema[];
  people?: PersonSchema[]; // Added to store discovered people
  sourceMeetingId?: string | null; // New: Link back to a meeting
  allTaskLevels?: {
    light: ExtractedTaskSchema[],
    medium: ExtractedTaskSchema[],
    detailed: ExtractedTaskSchema[],
  } | null;
}

export interface PlanningSession extends BaseSession {
  inputText: string;
  extractedTasks: ExtractedTaskSchema[]; 
  projectId?: string;
  sourceMeetingId?: string | null; // New: Link back to a meeting
  allTaskLevels?: {
    light: ExtractedTaskSchema[],
    medium: ExtractedTaskSchema[],
    detailed: ExtractedTaskSchema[],
  } | null;
}

export interface ExploreSession extends BaseSession {
  inputText: string;
  exploredTasks: ExtractedTaskSchema[]; 
}

export interface Meeting extends BaseSession {
  originalTranscript: string;
  summary: string;
  attendees: PersonSchema[];
  extractedTasks: ExtractedTaskSchema[];
  chatSessionId?: string | null; // ID of the ChatSession created from this meeting
  planningSessionId?: string | null; // ID of the PlanningSession created from this meeting
}
