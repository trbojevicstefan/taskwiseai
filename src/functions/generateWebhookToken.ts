// src/functions/generateWebhookToken.ts
/**
 * @fileOverview A callable Cloud Function to generate a unique webhook token for a user.
 */

import * as functions from "firebase-functions";
import * as admin from "firebase-admin";
import { v4 as uuidv4 } from "uuid";

// This function was already deployed and working.
// It is kept as a 1st Gen function to avoid breaking changes and deployment conflicts.

// Initialize Firebase Admin SDK if not already initialized
if (admin.apps.length === 0) {
  admin.initializeApp();
}

const db = admin.firestore();

export const generateWebhookToken = functions.https.onCall(async (data, context) => {
  // Check authentication
  if (!context.auth) {
    functions.logger.error("Request is not authenticated.");
    throw new functions.https.HttpsError(
      "unauthenticated",
      "The function must be called while authenticated."
    );
  }

  const userId = context.auth.uid;
  const newToken = uuidv4();

  try {
    const userRef = db.collection("users").doc(userId);
    await userRef.update({ firefliesWebhookToken: newToken });

    functions.logger.info(`Generated new webhook token for user ${userId}.`);
    
    // Send the new token back to the client.
    return { token: newToken };

  } catch (error) {
    functions.logger.error(`Error generating token for user ${userId}:`, error);
    throw new functions.https.HttpsError(
      "internal",
      "An error occurred while generating the token."
    );
  }
});
