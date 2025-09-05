// src/lib/firebase/admin.ts
import * as admin from 'firebase-admin';

// This is the robust way to initialize the Admin SDK.
// It checks if an app is already initialized, preventing errors in hot-reload environments.
if (!admin.apps.length) {
  try {
    admin.initializeApp({
      credential: admin.credential.applicationDefault(),
    });
  } catch (error) {
    console.error('Firebase admin initialization error', error);
  }
}

export const db = admin.firestore();
export const adminAuth = admin.auth();
