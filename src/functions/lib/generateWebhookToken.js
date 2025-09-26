"use strict";
// src/functions/generateWebhookToken.ts
/**
 * @fileOverview A callable Cloud Function to generate a unique webhook token for a user.
 */
Object.defineProperty(exports, "__esModule", { value: true });
exports.generateWebhookToken = void 0;
const functions = require("firebase-functions");
const admin = require("firebase-admin");
const uuid_1 = require("uuid");
// This function was already deployed and working.
// It is kept as a 1st Gen function to avoid breaking changes and deployment conflicts.
// Initialize Firebase Admin SDK if not already initialized
if (admin.apps.length === 0) {
    admin.initializeApp();
}
const db = admin.firestore();
exports.generateWebhookToken = functions.https.onCall(async (data, context) => {
    // Check authentication
    if (!context.auth) {
        functions.logger.error("Request is not authenticated.");
        throw new functions.https.HttpsError("unauthenticated", "The function must be called while authenticated.");
    }
    const userId = context.auth.uid;
    const newToken = (0, uuid_1.v4)();
    try {
        const userRef = db.collection("users").doc(userId);
        await userRef.update({ firefliesWebhookToken: newToken });
        functions.logger.info(`Generated new webhook token for user ${userId}.`);
        // Send the new token back to the client.
        return { token: newToken };
    }
    catch (error) {
        functions.logger.error(`Error generating token for user ${userId}:`, error);
        throw new functions.https.HttpsError("internal", "An error occurred while generating the token.");
    }
});
//# sourceMappingURL=generateWebhookToken.js.map