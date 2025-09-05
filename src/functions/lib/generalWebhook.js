"use strict";
/**
 * @fileOverview A general-purpose webhook to receive text data and create a new Plan.
 * This is an HTTP-triggered Cloud Function.
 */
Object.defineProperty(exports, "__esModule", { value: true });
exports.generalWebhook = void 0;
const functions = require("firebase-functions");
const admin = require("firebase-admin");
// Initialize Firebase Admin SDK if not already initialized
if (admin.apps.length === 0) {
    admin.initializeApp();
}
const db = admin.firestore();
exports.generalWebhook = functions.https.onRequest(async (req, res) => {
    // Set CORS headers for preflight and actual requests
    res.set("Access-Control-Allow-Origin", "*");
    res.set("Access-Control-Allow-Methods", "POST");
    res.set("Access-Control-Allow-Headers", "Content-Type");
    if (req.method === "OPTIONS") {
        // End preflight request successfully
        res.status(204).send("");
        return;
    }
    // Check if the request method is POST
    if (req.method !== "POST") {
        res.status(405).send("Method Not Allowed");
        return;
    }
    const token = req.query.token;
    if (!token) {
        functions.logger.warn("Request received without a token.");
        res.status(401).send("Unauthorized: Missing token.");
        return;
    }
    const text = req.body.text;
    if (!text) {
        functions.logger.warn("Payload received without a 'text' field.");
        res.status(400).send("Bad Request: Missing 'text' field in body.");
        return;
    }
    try {
        const usersRef = db.collection("users");
        const userQuery = await usersRef.where("firefliesWebhookToken", "==", token).limit(1).get();
        if (userQuery.empty) {
            functions.logger.warn(`No user found for token: ${token}`);
            res.status(403).send("Forbidden: Invalid token.");
            return;
        }
        const user = userQuery.docs[0];
        const userId = user.id;
        functions.logger.info(`Request authenticated for user ID: ${userId}`);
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
        functions.logger.info(`Successfully created new plan with ID: ${newPlanRef.id} for user ${userId}`);
        res.status(200).json({ success: true, message: "Plan created successfully.", planId: newPlanRef.id });
    }
    catch (error) {
        functions.logger.error("Error processing webhook:", error);
        res.status(500).send("Internal Server Error.");
    }
});
//# sourceMappingURL=generalWebhook.js.map