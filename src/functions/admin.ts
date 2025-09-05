// src/functions/admin.ts
import * as admin from 'firebase-admin';

// Initialize the Admin SDK only if it hasn't been initialized yet.
// This prevents errors during deployment and local testing.
if (admin.apps.length === 0) {
  admin.initializeApp();
}

// Export the initialized admin and firestore instances to be used by other functions.
export { admin };
export const db = admin.firestore();
