// src/functions/index.ts
import * as functions from "firebase-functions";
import * as admin from "firebase-admin";
import { v4 as uuidv4 } from "uuid";
// The 'onCall' function handles CORS and auth automatically
import { onCall, onRequest } from "firebase-functions/v2/https";
import { setGlobalOptions } from "firebase-functions/v2/options";
import { logger } from "firebase-functions";
import * as cors from "cors";

// Initialize CORS middleware
const corsHandler = cors({ origin: true });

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

// New saveTranscript function
export const saveTranscript = onRequest({ cors: true }, (req, res) => {
    corsHandler(req, res, async () => {
        if (req.method !== "POST") {
          res.status(405).send("Method not allowed");
          return;
        }

        const authHeader = req.headers.authorization || "";
        const token = authHeader.startsWith("Bearer ") ? authHeader.slice(7) : null;
        if (!token) {
            res.status(401).send("Missing Authorization header");
            return;
        }

        try {
            const decoded = await admin.auth().verifyIdToken(token);
            const uid = decoded.uid;
            const { url = "", transcript = "", createdAt = Date.now() } = req.body || {};

            if (!transcript) {
                res.status(400).send("Missing transcript text");
                return;
            }

            const docRef = await admin.firestore()
                .collection("users").doc(uid)
                .collection("meetingTranscripts").add({ url, transcript, createdAt });

            res.status(200).json({ ok: true, id: docRef.id });
        } catch (e: any) {
            logger.error("saveTranscript error:", e);
            res.status(401).send(e.message);
        }
    });
});
