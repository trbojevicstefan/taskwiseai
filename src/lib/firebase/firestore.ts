// src/lib/firebase/firestore.ts
import {
  doc,
  getDoc,
  setDoc,
  addDoc,
  updateDoc,
  deleteDoc,
  collection,
  query,
  where,
  orderBy,
  onSnapshot,
  serverTimestamp,
  Timestamp,
  writeBatch,
  getDocs,
  type QueryConstraint,
  collectionGroup,
  arrayUnion,
} from "firebase/firestore";
import { getFirebaseServices } from "./config"; // Firebase app and Firestore instance
import type { AppUser } from "@/contexts/AuthContext";
import type { Project } from "@/types/project";
import type { Task } from "@/types/project";
import type { ChatSession, Message } from "@/types/chat";
import type { PlanningSession } from "@/types/chat";
import type { ExtractedTaskSchema } from "@/types/chat";
import type { Folder } from '@/types/folder';
import type { Person, PersonWithTaskCount } from '@/types/person';
import type { Meeting } from '@/types/meeting';
import { v4 as uuidv4 } from 'uuid';


// --- User Profile ---
// createUserProfile and getUserProfile are now in lib/firebase/auth.ts for better cohesion

// --- Generic Helpers ---
export const addDocument = async <T extends { createdAt?: any, userId?: string }>(path: string, data: Omit<T, 'id'>, userId?: string): Promise<string> => {
  const { db } = getFirebaseServices();
  if (!db) throw new Error("Firestore not initialized.");
  const dataWithTimestamp = { ...data, createdAt: serverTimestamp(), userId: data.userId || userId };
  const docRef = await addDoc(collection(db, path), dataWithTimestamp);
  return docRef.id;
};

export const setDocument = async <T>(path: string, docId: string, data: T, merge = false): Promise<void> => {
  const { db } = getFirebaseServices();
  if (!db) throw new Error("Firestore not initialized.");
  await setDoc(doc(db, path, docId), data, { merge });
};

export const getDocument = async <T>(path: string, docId: string): Promise<T | null> => {
  const { db } = getFirebaseServices();
  if (!db) throw new Error("Firestore not initialized.");
  const docSnap = await getDoc(doc(db, path, docId));
  return docSnap.exists() ? (docSnap.data() as T) : null;
};

export const updateDocument = async <T>(path: string, docId: string, data: Partial<T>): Promise<void> => {
  const { db } = getFirebaseServices();
  if (!db) throw new Error("Firestore not initialized.");
  await updateDoc(doc(db, path, docId), data);
};

export const deleteDocument = async (path: string, docId: string): Promise<void> => {
  const { db } = getFirebaseServices();
  if (!db) throw new Error("Firestore not initialized.");
  await deleteDoc(doc(db, path, docId));
};

export const getCollection = async <T>(path: string, constraints: QueryConstraint[] = []): Promise<(T & { id: string })[]> => {
  const { db } = getFirebaseServices();
  if (!db) throw new Error("Firestore not initialized.");
  const q = query(collection(db, path), ...constraints);
  const snapshot = await getDocs(q);
  return snapshot.docs.map(doc => ({ ...doc.data() as T, id: doc.id }));
};

export const onCollectionSnapshot = <T>(
  path: string,
  callback: (data: (T & { id: string })[]) => void,
  constraints: QueryConstraint[] = []
): (() => void) => { // Returns an unsubscribe function
  const { db } = getFirebaseServices();
  if (!db) {
    console.warn("Firestore not initialized. Snapshot listener not attached.");
    return () => {}; // Return a no-op unsubscribe function
  }
  const q = query(collection(db, path), ...constraints);
  return onSnapshot(q, (snapshot) => {
    const items = snapshot.docs.map(doc => ({ ...doc.data() as T, id: doc.id }));
    callback(items);
  },
  (error) => { 
    console.error(`Firestore Snapshot Listener Error on path "${path}":`, error);
  });
};


// --- Projects ---
const projectPath = (userId: string) => `users/${userId}/projects`;

export const onUserProjectsSnapshot = (userId: string, callback: (projects: Project[]) => void) =>
  onCollectionSnapshot<Project>(projectPath(userId), callback, [orderBy("createdAt", "desc")]);

export const addProject = async (userId: string, projectData: Omit<Project, 'id'|'userId'|'createdAt'>): Promise<string> => {
    return addDocument<Project>(projectPath(userId), {...projectData, userId});
};

export const updateProject = (userId: string, projectId: string, projectData: Partial<Project>) => 
    updateDocument(projectPath(userId), projectId, projectData);

export const deleteProject = async (userId: string, projectId: string) => {
    const { db } = getFirebaseServices();
    if (!db) throw new Error("Firestore not initialized.");

    // Delete project and all tasks within it
    const batch = writeBatch(db);
    const projRef = doc(db, projectPath(userId), projectId);
    batch.delete(projRef);

    const tasksQuery = query(collection(db, taskPath(userId)), where("projectId", "==", projectId));
    const tasksSnapshot = await getDocs(tasksQuery);
    tasksSnapshot.forEach(doc => batch.delete(doc.ref));

    await batch.commit();
};


// --- Folders (for session organization) ---
const folderPath = (userId: string) => `users/${userId}/folders`;

export const addFolder = (userId: string, folderData: Omit<Folder, 'id' | 'userId' | 'createdAt'>) =>
  addDocument(folderPath(userId), { ...folderData, userId, parentId: folderData.parentId || null });

export const onUserFoldersSnapshot = (userId: string, callback: (folders: Folder[]) => void) =>
  onCollectionSnapshot<Folder>(folderPath(userId), callback, [orderBy("createdAt", "desc")]);

export const updateFolder = (userId: string, folderId: string, data: Partial<Folder>) =>
  updateDocument(folderPath(userId), folderId, data);

export const deleteFolder = async (userId: string, folderId: string) => {
  const { db } = getFirebaseServices();
  if (!db) throw new Error("Firestore not initialized.");
  const batch = writeBatch(db);

  // 1. Delete the folder document itself
  const folderRef = doc(db, folderPath(userId), folderId);
  batch.delete(folderRef);

  // 2. Find all sessions in the deleted folder and un-file them
  const chatSessionsRef = collection(db, chatSessionCollectionPath(userId));
  const planningSessionsRef = collection(db, planningSessionCollectionPath(userId));

  const qChat = query(chatSessionsRef, where("folderId", "==", folderId));
  const qPlan = query(planningSessionsRef, where("folderId", "==", folderId));

  const [chatSnap, planSnap] = await Promise.all([
    getDocs(qChat),
    getDocs(qPlan),
  ]);
  
  chatSnap.forEach(doc => batch.update(doc.ref, { folderId: null }));
  planSnap.forEach(doc => batch.update(doc.ref, { folderId: null }));
  
  // 3. Find all sub-folders and un-file them (set parentId to null)
  const allFoldersRef = collection(db, folderPath(userId));
  const qSubfolders = query(allFoldersRef, where("parentId", "==", folderId));
  const subfoldersSnap = await getDocs(qSubfolders);
  subfoldersSnap.forEach(doc => batch.update(doc.ref, { parentId: null }));


  await batch.commit();
};


// --- Tasks ---
const taskPath = (userId: string) => `users/${userId}/tasks`;

export const addTaskToFirestore = (userId: string, taskData: Omit<Task, 'id' | 'userId' | 'createdAt'>): Promise<string> =>
  addDocument<Task>(taskPath(userId), { ...taskData, userId });

export const onUserTasksSnapshot = (userId: string, callback: (tasks: Task[]) => void) =>
  onCollectionSnapshot<Task>(taskPath(userId), callback, [orderBy("projectId"), orderBy("parentId"), orderBy("order", "asc"), orderBy("createdAt", "asc")]);
  
export const updateTaskInFirestore = (userId: string, taskId: string, data: Partial<Task>) =>
  updateDocument(taskPath(userId), taskId, data);

export const deleteTaskRecursiveFromFirestore = async (userId: string, taskId: string) => {
  const { db } = getFirebaseServices();
  if (!db) throw new Error("Firestore not initialized.");
  const batch = writeBatch(db);
  const tasksCollectionRef = collection(db, taskPath(userId));

  const tasksToDelete = new Set<string>();
  tasksToDelete.add(taskId);

  const q = query(tasksCollectionRef, where("userId", "==", userId)); 
  const allTasksSnap = await getDocs(q);
  const allUserTasks = allTasksSnap.docs.map(doc => ({ id: doc.id, ...doc.data() } as Task));

  const findSubtasksRecursively = (currentParentId: string) => {
    const children = allUserTasks.filter(task => task.parentId === currentParentId);
    for (const child of children) {
      tasksToDelete.add(child.id);
      findSubtasksRecursively(child.id);
    }
  };

  findSubtasksRecursively(taskId);

  tasksToDelete.forEach(id => {
    batch.delete(doc(db, taskPath(userId), id));
  });

  await batch.commit();
};


// --- Chat Sessions ---
export const chatSessionCollectionPath = (userId: string) => `users/${userId}/chatSessions`;

export const addChatSessionToFirestore = async (userId: string, sessionData: Omit<ChatSession, 'id' | 'userId' | 'createdAt' | 'lastActivityAt'>): Promise<string> => {
  const { db } = getFirebaseServices();
  if (!db) throw new Error("Firestore not initialized.");
  const dataWithTimestamps = {
    ...sessionData,
    userId,
    createdAt: serverTimestamp(),
    lastActivityAt: serverTimestamp(),
  };
  const docRef = await addDoc(collection(db, chatSessionCollectionPath(userId)), dataWithTimestamps);
  return docRef.id;
};

export const onUserChatSessionsSnapshot = (userId: string, callback: (sessions: ChatSession[]) => void): (() => void) =>
  onCollectionSnapshot<ChatSession>(chatSessionCollectionPath(userId), callback, [orderBy("lastActivityAt", "desc")]);

export const updateChatSessionInFirestore = (userId: string, sessionId: string, data: Partial<ChatSession>, avoidTimestampUpdate = false): Promise<void> => {
    const dataToUpdate = avoidTimestampUpdate ? data : { ...data, lastActivityAt: serverTimestamp() };
    return updateDocument(chatSessionCollectionPath(userId), sessionId, dataToUpdate);
}

export const deleteChatSessionFromFirestore = (userId: string, sessionId: string): Promise<void> =>
  deleteDocument(chatSessionCollectionPath(userId), sessionId);


// --- Planning Sessions ---
export const planningSessionCollectionPath = (userId: string) => `users/${userId}/planningSessions`;

export const addPlanningSessionToFirestore = async (userId: string, sessionData: Omit<PlanningSession, 'id' | 'userId' | 'createdAt' | 'lastActivityAt'>): Promise<string> => {
  const { db } = getFirebaseServices();
  if (!db) throw new Error("Firestore not initialized.");
  const dataWithTimestamps = {
    ...sessionData,
    userId,
    createdAt: serverTimestamp(),
    lastActivityAt: serverTimestamp(),
  };
  const docRef = await addDoc(collection(db, planningSessionCollectionPath(userId)), dataWithTimestamps);
  return docRef.id;
};

export const onUserPlanningSessionsSnapshot = (userId: string, callback: (sessions: PlanningSession[]) => void): (() => void) =>
  onCollectionSnapshot<PlanningSession>(planningSessionCollectionPath(userId), callback, [orderBy("lastActivityAt", "desc")]);

export const updatePlanningSessionInFirestore = (userId: string, sessionId: string, data: Partial<PlanningSession>): Promise<void> =>
  updateDocument(planningSessionCollectionPath(userId), sessionId, { ...data, lastActivityAt: serverTimestamp() });

export const deletePlanningSessionFromFirestore = (userId: string, sessionId: string): Promise<void> =>
  deleteDocument(planningSessionCollectionPath(userId), sessionId);

// --- Meetings ---
const meetingCollectionPath = (userId: string) => `users/${userId}/meetings`;

export const addMeetingToFirestore = async (userId: string, meetingData: Omit<Meeting, 'id' | 'userId' | 'createdAt' | 'lastActivityAt'>): Promise<string> => {
  const { db } = getFirebaseServices();
  if (!db) throw new Error("Firestore not initialized.");
  const dataWithTimestamps = {
    ...meetingData,
    userId,
    createdAt: serverTimestamp(),
    lastActivityAt: serverTimestamp(),
  };
  const docRef = await addDoc(collection(db, meetingCollectionPath(userId)), dataWithTimestamps);
  return docRef.id;
};

export const onUserMeetingsSnapshot = (userId: string, callback: (meetings: Meeting[]) => void): (() => void) =>
  onCollectionSnapshot<Meeting>(meetingCollectionPath(userId), callback, [orderBy("lastActivityAt", "desc")]);

export const updateMeetingInFirestore = (userId: string, meetingId: string, data: Partial<Meeting>): Promise<void> =>
  updateDocument(meetingCollectionPath(userId), meetingId, { ...data, lastActivityAt: serverTimestamp() });

export const deleteMeetingFromFirestore = async (userId: string, meetingId: string): Promise<void> => {
    const { db } = getFirebaseServices();
    if (!db) throw new Error("Firestore not initialized.");
    
    const batch = writeBatch(db);
    const meetingRef = doc(db, meetingCollectionPath(userId), meetingId);

    // 1. Get the meeting document to find linked session IDs
    const meetingSnap = await getDoc(meetingRef);
    if (!meetingSnap.exists()) {
        console.warn(`Meeting with ID ${meetingId} not found for deletion.`);
        return;
    }
    const meetingData = meetingSnap.data() as Meeting;

    // 2. Add the meeting itself to the batch delete
    batch.delete(meetingRef);

    // 3. If a linked chat session exists, add it to the batch delete
    if (meetingData.chatSessionId) {
        const chatSessionRef = doc(db, chatSessionCollectionPath(userId), meetingData.chatSessionId);
        batch.delete(chatSessionRef);
    }

    // 4. If a linked planning session exists, add it to the batch delete
    if (meetingData.planningSessionId) {
        const planningSessionRef = doc(db, planningSessionCollectionPath(userId), meetingData.planningSessionId);
        batch.delete(planningSessionRef);
    }

    // 5. Commit all deletions in one atomic operation
    await batch.commit();
};


// --- People ---
const peoplePath = (userId: string) => `users/${userId}/people`;

export const updatePersonInFirestore = (userId: string, personId: string, data: Partial<Person>): Promise<void> =>
  updateDocument(peoplePath(userId), personId, { ...data, lastSeenAt: serverTimestamp() });

export const addPerson = async (userId: string, personData: Partial<Omit<Person, 'id' | 'userId' | 'createdAt' | 'lastSeenAt'>>, sourceSessionId: string): Promise<string> => {
    const { db } = getFirebaseServices();
    if (!db) throw new Error("Firestore not initialized.");

    const peopleCollection = collection(db, peoplePath(userId));
    // Check if person already exists by name
    const q = query(peopleCollection, where("name", "==", personData.name));
    const querySnapshot = await getDocs(q);

    if (!querySnapshot.empty) {
        // Person exists, update them
        const existingPersonDoc = querySnapshot.docs[0];
        await updateDoc(existingPersonDoc.ref, {
            lastSeenAt: serverTimestamp(),
            sourceSessionIds: arrayUnion(sourceSessionId),
            ...(personData.email && { email: personData.email }),
            ...(personData.title && { title: personData.title }),
        });
        return existingPersonDoc.id;
    } else {
        // Person does not exist, create new
        const newPersonData = {
            ...personData,
            userId,
            createdAt: serverTimestamp(),
            lastSeenAt: serverTimestamp(),
            sourceSessionIds: [sourceSessionId],
        };
        const docRef = await addDoc(peopleCollection, newPersonData);
        return docRef.id;
    }
};

export const onPeopleSnapshot = (userId: string, callback: (people: PersonWithTaskCount[]) => void): (() => void) => {
    const { db } = getFirebaseServices();
    if (!db) { console.warn("Firestore not initialized."); return () => {}; }

    const peopleQuery = query(collection(db, peoplePath(userId)), orderBy("lastSeenAt", "desc"));

    return onSnapshot(peopleQuery, async (snapshot) => {
        const people = snapshot.docs.map(doc => ({ ...doc.data() as Person, id: doc.id }));
        const tasksQuery = query(collection(db, taskPath(userId)));
        const tasksSnapshot = await getDocs(tasksQuery);
        const tasks = tasksSnapshot.docs.map(doc => doc.data() as Task);

        const peopleWithCounts: PersonWithTaskCount[] = people.map(person => {
            const taskCount = tasks.filter(task => task.assignee?.uid === person.id).length;
            return { ...person, taskCount };
        });

        callback(peopleWithCounts);
    }, (error) => {
        console.error("Error on People snapshot:", error);
    });
};

export const getPersonDetails = async (userId: string, personId: string): Promise<PersonWithTaskCount | null> => {
    const person = await getDocument<Person>(peoplePath(userId), personId);
    if (!person) return null;
    
    const { db } = getFirebaseServices();
    if (!db) return { ...person, taskCount: 0 };
    const tasksQuery = query(collection(db, taskPath(userId)), where("assignee.uid", "==", personId));
    const tasksSnapshot = await getDocs(tasksQuery);
    
    return { ...person, taskCount: tasksSnapshot.size };
};

export const getTasksForPerson = async (userId: string, personId: string): Promise<Task[]> => {
    const { db } = getFirebaseServices();
    if (!db) return [];
    const tasksQuery = query(
        collection(db, taskPath(userId)),
        where("assignee.uid", "==", personId),
        orderBy("createdAt", "desc")
    );
    return getCollection<Task>("", [tasksQuery] as any);
};

export const onTasksForPersonSnapshot = (userId: string, personId: string, callback: (tasks: Task[]) => void): (() => void) => {
    const { db } = getFirebaseServices();
    if (!db) { console.warn("Firestore not initialized."); return () => {}; }
    
    const tasksQuery = query(
        collection(db, taskPath(userId)),
        where("assignee.uid", "==", personId),
        orderBy("createdAt", "desc")
    );
    
    return onSnapshot(tasksQuery, (snapshot) => {
        const tasks = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as Task));
        callback(tasks);
    });
};


// --- Integrations ---
export interface StoredGoogleTokensFromFunction {
  accessToken: string;
  refreshToken?: string;
  expiryDate: Timestamp;
  scope?: string;
  tokenType?: string;
  lastUpdated: Timestamp;
}
export interface ClientSideGoogleTokenInfo {
  accessToken: string;
  expiryDate: Date;
  scope?: string;
  tokenType?: string;
  lastUpdated?: Date;
  userId: string;
}
export interface TrelloTokenInfo {
    accessToken: string;
    tokenSecret: string;
    lastUpdated: Timestamp;
}

export interface SlackInstallation {
  teamId: string;
  teamName: string;
  botUserId: string;
  accessToken: string;
  refreshToken: string;
  expiresAt: number; // Store as epoch ms
  scope: string;
}


const integrationsPath = (userId: string) => `users/${userId}/integrations`;
const GOOGLE_TASKS_DOC_ID = "googleTasks";
const TRELLO_DOC_ID = "trello";
// Note: Slack installations are stored at the root, not per-user.
const slackInstallationsPath = "slackInstallations";


export const getGoogleUserTokens = async (userId: string): Promise<ClientSideGoogleTokenInfo | null> => {
  const { db } = getFirebaseServices();
  if (!db) return null;
  const docRef = doc(db, integrationsPath(userId), GOOGLE_TASKS_DOC_ID);
  const docSnap = await getDoc(docRef);
  if (docSnap.exists()) {
    const data = docSnap.data() as StoredGoogleTokensFromFunction & { userId?: string };
    return {
      accessToken: data.accessToken,
      expiryDate: data.expiryDate.toDate(),
      scope: data.scope,
      tokenType: data.tokenType,
      lastUpdated: data.lastUpdated.toDate(),
      userId: data.userId || userId,
    };
  }
  return null;
};

export const deleteGoogleUserTokens = async (userId: string): Promise<void> => {
  const { db } = getFirebaseServices();
  if (!db) throw new Error("Firestore not initialized.");
  const docRef = doc(db, integrationsPath(userId), GOOGLE_TASKS_DOC_ID);
  await deleteDoc(docRef);
};

export const getTrelloToken = async (userId: string): Promise<TrelloTokenInfo | null> => {
    const { db } = getFirebaseServices();
    if (!db) return null;
    const docRef = doc(db, integrationsPath(userId), TRELLO_DOC_ID);
    const docSnap = await getDoc(docRef);
    if (docSnap.exists()) {
        return docSnap.data() as TrelloTokenInfo;
    }
    return null;
};

export const deleteTrelloToken = async (userId: string): Promise<void> => {
    const { db } = getFirebaseServices();
    if (!db) throw new Error("Firestore not initialized.");
    const docRef = doc(db, integrationsPath(userId), TRELLO_DOC_ID);
    await deleteDoc(docRef);
};

// Slack specific functions
export const getSlackInstallation = async (teamId: string): Promise<SlackInstallation | null> => {
  const { db } = getFirebaseServices();
  if (!db) return null;
  const docRef = doc(db, slackInstallationsPath, teamId);
  const docSnap = await getDoc(docRef);
  if (docSnap.exists()) {
    return docSnap.data() as SlackInstallation;
  }
  return null;
};

export const deleteSlackInstallation = async (teamId: string): Promise<void> => {
  const { db } = getFirebaseServices();
  if (!db) throw new Error("Firestore not initialized.");
  const docRef = doc(db, slackInstallationsPath, teamId);
  await deleteDoc(docRef);
};


export const generateFirefliesWebhookToken = async (userId: string): Promise<string> => {
    const { db } = getFirebaseServices();
    if (!db) throw new Error("Firestore not initialized.");
    const newToken = uuidv4();
    const userRef = doc(db, 'users', userId);
    await updateDoc(userRef, { firefliesWebhookToken: newToken });
    return newToken;
};

export const clearFirefliesWebhookToken = async (userId: string): Promise<void> => {
    const { db } = getFirebaseServices();
    if (!db) throw new Error("Firestore not initialized.");
    const userRef = doc(db, 'users', userId);
    await updateDoc(userRef, { firefliesWebhookToken: null });
};

// Utility to convert Firestore Timestamps in nested objects to JS Date (or ISO string)
export function convertTimestamps<T>(data: T): T {
  if (data === null || typeof data !== 'object') {
    return data;
  }

  if (data instanceof Timestamp) {
    return data.toDate() as any; // Or .toMillis() or .toISOString()
  }

  if (Array.isArray(data)) {
    return data.map(item => convertTimestamps(item)) as any;
  }

  const res: { [key: string]: any } = {};
  for (const key in data) {
    res[key] = convertTimestamps(data[key]);
  }
  return res as T;
}

// Helper function to sanitize ExtractedTaskSchema for Firestore
export function sanitizeTaskForFirestore(task: any): ExtractedTaskSchema {
    if (!task) return {} as ExtractedTaskSchema; // Return empty object if task is null/undefined
    
    // Ensure assignee is either a valid object with nulls or just null
    let sanitizedAssignee = null;
    if (task.assignee) {
        sanitizedAssignee = {
            uid: task.assignee.uid ?? null,
            name: task.assignee.name ?? null,
            email: task.assignee.email === undefined ? null : task.assignee.email,
            photoURL: task.assignee.photoURL === undefined ? null : task.assignee.photoURL,
        };
    }

    const sanitizedSubtasks = task.subtasks ? (task.subtasks || []).map(sanitizeTaskForFirestore) : null;
    return {
      id: task.id || uuidv4(),
      title: task.title || "Untitled Task",
      description: task.description === undefined ? null : task.description,
      priority: task.priority || 'medium',
      dueAt: task.dueAt === undefined ? null : task.dueAt,
      assignee: sanitizedAssignee,
      assigneeName: task.assigneeName === undefined ? null : task.assigneeName,
      researchBrief: task.researchBrief === undefined ? null : task.researchBrief,
      aiAssistanceText: task.aiAssistanceText === undefined ? null : task.aiAssistanceText,
      subtasks: sanitizedSubtasks,
      addedToProjectId: task.addedToProjectId === undefined ? null : task.addedToProjectId,
      addedToProjectName: task.addedToProjectName === undefined ? null : task.addedToProjectName,
      firestoreTaskId: task.firestoreTaskId === undefined ? null : task.firestoreTaskId,
    };
}
