"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.generalWebhook = void 0;
// src/functions/generalWebhook.ts
const https_1 = require("firebase-functions/v2/https");
const firebase_functions_1 = require("firebase-functions");
const admin_1 = require("./admin"); // Import the initialized db instance
const firestore_1 = require("firebase-admin/firestore");
/**
 * A general webhook to receive text data from any source.
 * Expects a POST request with a JSON body containing:
 *  - text: The text content to be processed.
 *  - title (optional): A title for the new plan.
 * The URL must contain a `token` query parameter for authentication.
 */
exports.generalWebhook = (0, https_1.onRequest)({ secrets: ["FIREBASE_API_KEY", "NEXT_PUBLIC_FIREBASE_API_KEY"] }, async (req, res) => {
    firebase_functions_1.logger.info('General webhook received a request.');
    if (req.method !== 'POST') {
        firebase_functions_1.logger.warn('Request received with non-POST method.');
        res.status(405).send('Method Not Allowed');
        return;
    }
    const token = req.query.token;
    if (!token) {
        firebase_functions_1.logger.warn('Request received without a token.');
        res.status(401).send('Unauthorized: Missing token.');
        return;
    }
    const payload = req.body;
    const text = payload.text;
    if (!text) {
        firebase_functions_1.logger.warn('Payload received without a "text" field.');
        res.status(400).send('Bad Request: Missing "text" field in body.');
        return;
    }
    try {
        const usersRef = admin_1.db.collection('users');
        const userQuery = await usersRef.where('firefliesWebhookToken', '==', token).limit(1).get();
        if (userQuery.empty) {
            firebase_functions_1.logger.warn(`No user found for token: ${token}`);
            res.status(403).send('Forbidden: Invalid token.');
            return;
        }
        const user = userQuery.docs[0];
        const userId = user.id;
        firebase_functions_1.logger.info(`Request authenticated for user ID: ${userId}`);
        const title = payload.title || `New Plan from Webhook - ${new Date().toLocaleDateString()}`;
        // Here you would call your Genkit flow to parse `text` into tasks.
        // For this implementation, we will create a plan with the raw text.
        // The AI task extraction can be triggered manually in the app later.
        const newPlanData = {
            userId: userId,
            title: title,
            inputText: text,
            extractedTasks: [], // Initially empty, AI can be run on this text in the app.
            createdAt: firestore_1.FieldValue.serverTimestamp(),
            lastActivityAt: firestore_1.FieldValue.serverTimestamp(),
            folderId: null,
        };
        const planningSessionsRef = admin_1.db.collection(`users/${userId}/planningSessions`);
        const newPlanRef = await planningSessionsRef.add(newPlanData);
        firebase_functions_1.logger.info(`Successfully created new plan with ID: ${newPlanRef.id} for user ${userId}`);
        res.status(200).send({ success: true, message: 'Plan created successfully.', planId: newPlanRef.id });
    }
    catch (error) {
        firebase_functions_1.logger.error('Error processing webhook:', error);
        res.status(500).send('Internal Server Error.');
    }
});
//# sourceMappingURL=generalWebhook.js.map