// src/functions/index.ts
import * as functions from "firebase-functions";
import * as admin from "firebase-admin";
import { v4 as uuidv4 } from "uuid";
// The 'onCall' function handles CORS and auth automatically
import { onCall, onRequest } from "firebase-functions/v2/https";
import { setGlobalOptions } from "firebase-functions/v2/options";
import { logger } from "firebase-functions";

// Set the region for all functions
setGlobalOptions({ region: "us-central1" });

// Initialize Firebase Admin SDK if not already initialized
if (admin.apps.length === 0) {
  admin.initializeApp();
}

const db = admin.firestore();

export const generateWebhookToken = onCall(async (req) => {
  // Authentication is handled automatically. The user's UID is in the context.
  const userId = req.auth?.uid;

  if (!userId) {
    // This is the correct way to handle unauthenticated calls for an onCall function
    logger.error("Unauthorized: No authorization token provided.");
    throw new functions.https.HttpsError("unauthenticated", "You must be logged in to generate a token.");
  }

  const newToken = uuidv4();

  try {
    const userRef = db.collection("users").doc(userId);
    await userRef.update({ firefliesWebhookToken: newToken });

    logger.info(`Generated new webhook token for user ${userId}.`);
    
    // Return the new token. The SDK will handle the JSON wrapper.
    return { token: newToken };

  } catch (error) {
    logger.error(`Error generating token for user ${userId}:`, error);
    // Throw an HttpsError to send a clean error back to the client.
    throw new functions.https.HttpsError("internal", "An error occurred while generating the token.", error);
  }
});


// Import the existing generalWebhook logic and re-export it
import { generalWebhook as generalWebhookV2 } from "./generalWebhook";
export const generalWebhook = generalWebhookV2;

// Placeholder for Slack integration
export const slackGetRequestToken = onCall(async (req) => {
    const userId = req.auth?.uid;
    if (!userId) {
        throw new functions.https.HttpsError("unauthenticated", "You must be logged in.");
    }
    // In a real implementation, you would:
    // 1. Get your Slack App Client ID and secret from environment variables.
    // 2. Construct the Slack authorization URL with the correct scopes (e.g., 'chat:write', 'commands').
    // 3. Redirect the user to this URL.
    logger.info(`Placeholder: Generating Slack auth URL for user ${userId}`);
    const placeholderUrl = `https://slack.com/oauth/v2/authorize?client_id=YOUR_SLACK_CLIENT_ID&scope=chat:write,commands&user_scope=`;
    return { authUrl: placeholderUrl };
});


// Import your other functions here...
// e.g. import { anotherFunction } from "./anotherFunction";
// export { anotherFunction };
