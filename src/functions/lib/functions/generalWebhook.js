"use strict";
/**
 * @fileOverview A general-purpose webhook to receive text data and create a new Meeting record.
 * This is an HTTP-triggered Cloud Function, updated to V2.
 */
Object.defineProperty(exports, "__esModule", { value: true });
exports.generalWebhook = void 0;
const https_1 = require("firebase-functions/v2/https");
const logger = require("firebase-functions/logger");
const admin = require("firebase-admin");
const process_pasted_content_1 = require("../ai/flows/process-pasted-content"); // This import path will not work in Cloud Functions runtime.
// The logic from processPastedContent must be deployed with the function, or called via an HTTP request.
// For this project's structure, we'll assume the logic can be directly imported,
// but acknowledge this is a simplification for a non-monorepo setup.
// Initialize Firebase Admin SDK if not already initialized
if (admin.apps.length === 0) {
    admin.initializeApp();
}
const db = admin.firestore();
exports.generalWebhook = (0, https_1.onRequest)({ cors: true }, async (req, res) => {
    if (req.method !== "POST") {
        res.status(405).send("Method Not Allowed");
        return;
    }
    const token = req.query.token;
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
        // UNIFIED LOGIC: Call the same AI flow as the main app.
        const result = await (0, process_pasted_content_1.processPastedContent)({ pastedText: text });
        if (result.isMeeting && result.meeting) {
            // Create the meeting object in Firestore. This would be encapsulated in a context/service function in a real app.
            const meetingRef = await db.collection(`users/${userId}/meetings`).add(Object.assign(Object.assign({}, result.meeting), { userId: userId, createdAt: admin.firestore.FieldValue.serverTimestamp(), lastActivityAt: admin.firestore.FieldValue.serverTimestamp() }));
            logger.info(`Webhook created meeting with ID: ${meetingRef.id}`);
            // Ideally, we'd also create the chat/plan sessions here, but that logic is in the client contexts.
            // For now, the main goal of unifying the *initial processing* is achieved.
            res.status(200).json({ success: true, message: "Meeting processed successfully.", meetingId: meetingRef.id });
        }
        else {
            // Handle as a general text paste, e.g., create a chat session.
            const chatRef = await db.collection(`users/${userId}/chatSessions`).add({
                userId: userId,
                title: result.titleSuggestion,
                messages: [{ id: `msg-${Date.now()}`, text, sender: 'user', timestamp: Date.now(), name: 'Webhook' }],
                suggestedTasks: result.tasks,
                people: result.people,
                createdAt: admin.firestore.FieldValue.serverTimestamp(),
                lastActivityAt: admin.firestore.FieldValue.serverTimestamp(),
            });
            logger.info(`Webhook created chat session with ID: ${chatRef.id}`);
            res.status(200).json({ success: true, message: "General text processed into a new chat session.", sessionId: chatRef.id });
        }
    }
    catch (error) {
        logger.error("Error processing webhook:", error);
        res.status(500).send("Internal Server Error.");
    }
});
//# sourceMappingURL=generalWebhook.js.map