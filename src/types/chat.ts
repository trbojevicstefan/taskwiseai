// src/types/chat.ts
import type { AppUser } from '@/contexts/AuthContext';
import type { PersonSchema as AIPersonSchema, TranscriptQAOutputSchema } from '@/ai/flows/extract-tasks';

// Task schema used throughout the application, including AI flows and Firestore.
export interface ExtractedTaskSchema {
  id: string; // Stable client-side UUID
  title: string;
  description?: string | null;
  priority: 'high' | 'medium' | 'low';
  dueAt?: string | Date | null;
  subtasks?: ExtractedTaskSchema[] | null;
  assignee?: Partial<AppUser> | null;
  assigneeName?: string | null; // Name from AI, used for matching
  
  // UI/Client-side state fields
  addedToProjectId?: string | null;
  addedToProjectName?: string | null;
  firestoreTaskId?: string | null;
  
  // AI-generated content
  researchBrief?: string | null;
  aiAssistanceText?: string | null;
  
  // Provenance
  sourceSessionId?: string; // Links back to the session it originated from
  isPersonGroup?: boolean; // UI hint
}


export interface Message {
  id: string;
  text: string;
  attachedContent?: string | null;
  sender: 'user' | 'ai';
  timestamp: number;
  avatar?: string;
  name?: string;
  sources?: z.infer<typeof TranscriptQAOutputSchema>['sources'];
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
  people?: AIPersonSchema[];
  sourceMeetingId?: string | null;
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
  sourceMeetingId?: string | null;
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
  attendees: AIPersonSchema[];
  extractedTasks: ExtractedTaskSchema[];
  chatSessionId?: string | null;
  planningSessionId?: string | null;
}
