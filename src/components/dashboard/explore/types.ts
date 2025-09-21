// src/components/dashboard/explore/types.ts

import type { ChatSession, ExtractedTaskSchema } from '@/types/chat';

export interface DayData {
  date: Date;
  sessions: ChatSession[];
  totalTasks: number;
  isEmpty: boolean;
}

export type { ChatSession, ExtractedTaskSchema };
