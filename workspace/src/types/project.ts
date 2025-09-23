// src/types/project.ts
import type { AppUser } from '@/contexts/AuthContext';

export interface Project {
  id: string; // Firestore document ID
  name: string;
  userId: string; // ID of the user who owns this project
  createdAt: any; // Firestore Timestamp or number for client-side sorting
  description?: string;
}

export interface Task {
  id: string;
  title: string;
  description?: string;
  status: 'todo' | 'inprogress' | 'done' | 'recurring';
  priority: 'high' | 'medium' | 'low';
  dueAt?: string | Date | null;
  assignee?: Partial<AppUser>; 
  aiSuggested?: boolean;
  projectId: string; 
  userId: string;
  parentId?: string | null; 
  order?: number;
  subtaskCount?: number;
  sourceSessionId?: string | null;
  sourceSessionName?: string | null;
}
