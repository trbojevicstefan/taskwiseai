"use strict";
// src/functions/generateWebhookToken.ts
/**
 * @fileOverview A callable Cloud Function to generate a unique webhook token for a user.
 * This has been upgraded to a 2nd Generation function to align with the project's configuration.
 */
Object.defineProperty(exports, "__esModule", { value: true });
exports.generateWebhookToken = void 0;
const https_1 = require("firebase-functions/v2/https");
const logger = require("firebase-functions/logger");
const admin = require("firebase-admin");
const uuid_1 = require("uuid");
// Initialize Firebase Admin SDK if not already initialized
if (admin.apps.length === 0) {
    admin.initializeApp();
}
const db = admin.firestore();
exports.generateWebhookToken = (0, https_1.onCall)(async (request) => {
    // Check authentication
    if (!request.auth) {
        logger.error("Request is not authenticated.");
        throw new https_1.HttpsError("unauthenticated", "The function must be called while authenticated.");
    }
    const userId = request.auth.uid;
    const newToken = (0, uuid_1.v4)();
    try {
        const userRef = db.collection("users").doc(userId);
        await userRef.update({ firefliesWebhookToken: newToken });
        logger.info(`Generated new webhook token for user ${userId}.`);
        // Send the new token back to the client.
        return { token: newToken };
    }
    catch (error) {
        logger.error(`Error generating token for user ${userId}:`, error);
        throw new https_1.HttpsError("internal", "An error occurred while generating the token.");
    }
});
//# sourceMappingURL=generateWebhookToken.js.map