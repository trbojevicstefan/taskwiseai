// src/components/dashboard/explore/types.ts

import type { ChatSession, ExtractedTaskSchema } from '@/types/chat';

export interface DayData {
  date: Date;
  sessions: ChatSession[];
  sessionCount: number;
  isEmpty: boolean;
}

export type { ChatSession, ExtractedTaskSchema };
