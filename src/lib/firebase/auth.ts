
// src/lib/firebase/auth.ts
import {
  getAuth,
  signInWithEmailAndPassword,
  createUserWithEmailAndPassword,
  signOut as firebaseSignOut, // Renamed to avoid conflict
  GoogleAuthProvider,
  signInWithPopup,
  onAuthStateChanged as firebaseOnAuthStateChanged, // Renamed
  updateProfile as firebaseUpdateProfile,
  type User as FirebaseUser,
} from "firebase/auth";
import { getFirebaseServices } from "./config"; // Import the getter
import { doc, getDoc, setDoc, serverTimestamp } from "firebase/firestore";
import type { AppUser } from '@/contexts/AuthContext'; // Assuming AppUser will be defined here

const googleProvider = new GoogleAuthProvider();

export const FloginWithEmail = (email: string, password: string): Promise<FirebaseUser> => {
  const { auth } = getFirebaseServices();
  if (!auth) throw new Error("Firebase Auth is not initialized. Check your Firebase config.");
  return signInWithEmailAndPassword(auth, email, password).then(userCredential => userCredential.user);
};

export const FsignUpWithEmail = async (email: string, password: string, displayName?: string): Promise<FirebaseUser> => {
  const { auth } = getFirebaseServices();
  if (!auth) throw new Error("Firebase Auth is not initialized. Check your Firebase config.");
  const userCredential = await createUserWithEmailAndPassword(auth, email, password);
  const user = userCredential.user;
  if (user && displayName) {
    await firebaseUpdateProfile(user, { displayName });
  }
  return user;
};

export const FloginWithGoogle = async (): Promise<FirebaseUser> => {
  const { auth } = getFirebaseServices();
  if (!auth) throw new Error("Firebase Auth is not initialized. Check your Firebase config.");
  const result = await signInWithPopup(auth, googleProvider);
  return result.user;
};

export const Flogout = (): Promise<void> => {
  const { auth } = getFirebaseServices();
  if (!auth) throw new Error("Firebase Auth is not initialized. Check your Firebase config.");
  return firebaseSignOut(auth);
};

export const FonAuthStateChanged = (callback: (user: FirebaseUser | null) => void) => {
  const { auth } = getFirebaseServices();
  if (!auth) {
    callback(null); // If no auth, immediately call back with null user
    return () => {}; // Return an empty unsubscribe function
  }
  return firebaseOnAuthStateChanged(auth, callback);
};

// Only updates the Firebase Auth user object
export const FupdateFirebaseAuthProfile = async (user: FirebaseUser, authData: { displayName?: string | null; photoURL?: string | null }) => {
   await firebaseUpdateProfile(user, authData);
}

// Only updates the Firestore user document
export const FupdateUserProfile = async (uid: string, firestoreData: Partial<AppUser>) => {
  const { db } = getFirebaseServices();
  if (!db) throw new Error("Firestore is not initialized. Check your Firebase config.");

  const userRef = doc(db, "users", uid);
  try {
    // Automatically add a lastUpdated timestamp to any profile update
    const dataToUpdate = { ...firestoreData, lastUpdated: serverTimestamp() };
    await setDoc(userRef, dataToUpdate, { merge: true });
  } catch (error) {
    console.error("Error updating user profile in Firestore:", error);
    throw error;
  }
};


// Firestore user profile functions
export const createUserProfile = async (user: FirebaseUser, additionalData: Partial<AppUser> = {}) => {
  const { db } = getFirebaseServices();
  if (!db) throw new Error("Firestore is not initialized. Check your Firebase config.");
  const userRef = doc(db, "users", user.uid);
  try {
    const defaultWorkspaceName = `${user.displayName || user.email?.split('@')[0] || 'User'}'s Workspace`;
    
    // Construct the full user profile object to ensure all fields are present on creation.
    const newUserProfile: AppUser = {
      uid: user.uid,
      id: user.uid, // Ensuring compatibility with Person type
      userId: user.uid,
      name: user.displayName || user.email?.split('@')[0] || 'New User',
      email: user.email || '',
      avatarUrl: user.photoURL || `https://api.dicebear.com/8.x/initials/svg?seed=${user.displayName || user.email?.charAt(0) || 'U'}`,
      createdAt: serverTimestamp(),
      lastUpdated: serverTimestamp(),
      lastSeenAt: serverTimestamp(),
      firefliesWebhookToken: null,
      workspace: { name: defaultWorkspaceName },
      onboardingCompleted: false, // Ensure this is set for new users
      sourceSessionIds: [],
      ...additionalData,
    };

    await setDoc(userRef, newUserProfile);
    console.log(`User profile created in Firestore for ${user.uid}`);

  } catch (error) {
    console.error("Error creating user profile in Firestore: ", error);
    throw error; // Re-throw the error to be caught by the AuthContext
  }
};

export const getUserProfile = async (uid: string): Promise<AppUser | null> => {
  const { db } = getFirebaseServices();
  if (!db) throw new Error("Firestore is not initialized. Check your Firebase config.");
  const userRef = doc(db, "users", uid);
  try {
    const userSnap = await getDoc(userRef);
    if (userSnap.exists()) {
      return userSnap.data() as AppUser;
    } else {
      console.warn(`No user profile found in Firestore for UID ${uid}.`);
      return null;
    }
  } catch (error) {
    console.error(`Error fetching user profile for UID ${uid}:`, error);
    throw error;
  }
};
