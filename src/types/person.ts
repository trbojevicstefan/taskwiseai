
// src/types/person.ts

export interface Person {
  id: string; // Firestore document ID
  userId: string; // The TaskWiseAI user who this person belongs to
  name: string;
  email?: string | null;
  title?: string | null; // e.g., "Project Manager"
  avatarUrl?: string | null;
  slackId?: string | null; // New field for Slack ID
  firefliesId?: string | null; // New field for Fireflies AI Nickname
  phantomBusterId?: string | null; // New field for PhantomBuster ID
  aliases?: string[]; // New field for other nicknames/aliases
  sourceSessionIds: string[]; // List of session IDs where this person was identified
  createdAt: any; // Firestore Timestamp
  lastSeenAt: any; // Firestore Timestamp
}

export interface PersonWithTaskCount extends Person {
    taskCount: number;
}
