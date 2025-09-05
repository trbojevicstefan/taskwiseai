"use strict";
/**
 * @fileOverview A general-purpose webhook to receive text data and create a new Plan.
 * This is an HTTP-triggered Cloud Function, updated to V2.
 */
Object.defineProperty(exports, "__esModule", { value: true });
exports.generalWebhook = void 0;
const https_1 = require("firebase-functions/v2/https");
const logger = require("firebase-functions/logger");
const admin = require("firebase-admin");
// Initialize Firebase Admin SDK if not already initialized
if (admin.apps.length === 0) {
    admin.initializeApp();
}
const db = admin.firestore();
exports.generalWebhook = (0, https_1.onRequest)({ cors: true }, async (req, res) => {
    // CORS is handled by the {cors: true} option now.
    // The preflight OPTIONS request is handled automatically.
    // Check if the request method is POST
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
        const title = req.body.title || `New Plan from Webhook - ${new Date().toLocaleDateString()}`;
        const newPlanData = {
            userId: userId,
            title: title,
            inputText: text,
            extractedTasks: [], // Initially empty
            createdAt: admin.firestore.FieldValue.serverTimestamp(),
            lastActivityAt: admin.firestore.FieldValue.serverTimestamp(),
            folderId: null,
        };
        const planningSessionsRef = db.collection(`users/${userId}/planningSessions`);
        const newPlanRef = await planningSessionsRef.add(newPlanData);
        logger.info(`Successfully created new plan with ID: ${newPlanRef.id} for user ${userId}`);
        res.status(200).json({ success: true, message: "Plan created successfully.", planId: newPlanRef.id });
    }
    catch (error) {
        logger.error("Error processing webhook:", error);
        res.status(500).send("Internal Server Error.");
    }
});
//# sourceMappingURL=generalWebhook.js.map