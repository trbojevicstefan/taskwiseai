// src/components/dashboard/explore/types.ts

import type { Meeting, ExtractedTaskSchema } from '@/types/chat';

export interface DayData {
  date: Date;
  meetings: Meeting[];
  meetingCount: number;
  isEmpty: boolean;
}

export type { Meeting, ExtractedTaskSchema };
