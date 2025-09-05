// src/lib/firebase/admin.ts
import * as admin from 'firebase-admin';

// Initialize the Admin SDK only if it hasn't been initialized yet.
// This is safe to run on the server and prevents errors in different environments.
if (admin.apps.length === 0) {
  admin.initializeApp();
}

export const db = admin.firestore();
export const adminAuth = admin.auth();
