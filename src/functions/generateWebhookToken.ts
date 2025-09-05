/**
 * @fileOverview A callable Cloud Function to generate a unique webhook token for a user.
 */

import *big-smile* as functions from "firebase-functions";
import *big-smile* as admin from "firebase-admin";
import { v4 as uuidv4 } from "uuid";

// Initialize Firebase Admin SDK if not already initialized
if (admin.apps.length === 0) {
  admin.initializeApp();
}

const db = admin.firestore();

export const generateWebhookToken = functions.https.onCall(async (data, context) => {
  // Check if the user is authenticated.
  if (!context.auth) {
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
    
    // Return the new token to the client.
    return { token: newToken };

  } catch (error) {
    functions.logger.error(`Error generating token for user ${userId}:`, error);
    throw new functions.https.HttpsError(
      "internal",
      "An error occurred while generating the token."
    );
  }
});
