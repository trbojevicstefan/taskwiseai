/**
 * @fileOverview A general-purpose webhook to receive text data and create a new Meeting record.
 * This is an HTTP-triggered Cloud Function, updated to V2.
 */

import { onRequest } from "firebase-functions/v2/https";
import * as logger from "firebase-functions/logger";
import * as admin from "firebase-admin";

// Initialize Firebase Admin SDK if not already initialized
if (admin.apps.length === 0) {
  admin.initializeApp();
}

const db = admin.firestore();

export const generalWebhook = onRequest({ cors: true }, async (req, res) => {
  // CORS is handled by the {cors: true} option now.
  // The preflight OPTIONS request is handled automatically.

  // Check if the request method is POST
  if (req.method !== "POST") {
    res.status(405).send("Method Not Allowed");
    return;
  }

  const token = req.query.token as string;
  if (!token) {
    logger.warn("Request received without a token.");
    res.status(401).send("Unauthorized: Missing token.");
    return;
  }

  const text = req.body.text;
  if (!text) {
    logger.warn("Payload received without a 'text' field.");
    res.status(400).send("Bad Request: Missing 'text' field in body.");
    return;
  }

  try {
    const usersRef = db.collection("users");
    const userQuery = await usersRef.where("firefliesWebhookToken", "==", token).limit(1).get();

    if (userQuery.empty) {
      logger.warn(`No user found for token: ${token}`);
      res.status(403).send("Forbidden: Invalid token.");
      return;
    }

    const user = userQuery.docs[0];
    const userId = user.id;
    logger.info(`Request authenticated for user ID: ${userId}`);

    const title = req.body.title || `New Meeting from Webhook - ${new Date().toLocaleDateString()}`;

    // Create a Meeting record instead of a PlanningSession
    const newMeetingData = {
      userId: userId,
      title: title,
      originalTranscript: text,
      summary: "Processing...", // Placeholder for AI processing
      attendees: [], // Initially empty
      extractedTasks: [], // Initially empty
      createdAt: admin.firestore.FieldValue.serverTimestamp(),
      lastActivityAt: admin.firestore.FieldValue.serverTimestamp(),
      folderId: null,
      chatSessionId: null,
      planningSessionId: null,
      tags: ['fireflies-import'], // Automatically tag imports
    };

    const meetingsRef = db.collection(`users/${userId}/meetings`);
    const newMeetingRef = await meetingsRef.add(newMeetingData);

    logger.info(`Successfully created new meeting with ID: ${newMeetingRef.id} for user ${userId}`);
    res.status(200).json({ success: true, message: "Meeting record created successfully.", meetingId: newMeetingRef.id });

  } catch (error) {
    logger.error("Error processing webhook:", error);
    res.status(500).send("Internal Server Error.");
  }
});
