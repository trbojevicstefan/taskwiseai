// functions/src/firestore-helpers.ts
import { admin, db } from "./admin"; // Use centralized admin

// This file is for type-safe helpers used WITHIN cloud functions.
// It assumes the admin SDK is initialized.

interface PlanningSession {
    id: string;
    userId: string;
    title: string;
    inputText: string;
    extractedTasks: any[]; // Use 'any' for simplicity in backend, validation happens elsewhere
    createdAt: admin.firestore.Timestamp;
    lastActivityAt: admin.firestore.Timestamp;
    folderId: string | null;
}

export const addPlanningSessionToFirestore = async (
  userId: string,
  sessionData: Omit<PlanningSession, "id" | "userId" | "createdAt" | "lastActivityAt">
): Promise<string> => {
  const dataWithTimestamps = {
    ...sessionData,
    userId,
    createdAt: admin.firestore.FieldValue.serverTimestamp(),
    lastActivityAt: admin.firestore.FieldValue.serverTimestamp(),
  };
  const docRef = await db.collection(`users/${userId}/planningSessions`).add(dataWithTimestamps);
  return docRef.id;
};
