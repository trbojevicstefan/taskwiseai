// functions/src/admin.ts
import * as admin from "firebase-admin";

if (admin.apps.length === 0) {
  admin.initializeApp();
}

// Connect to the default database without specifying an ID.
// This allows the Admin SDK to correctly connect to the database named '(default)'.
const db = admin.firestore();


export { admin, db };
