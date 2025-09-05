"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.generalWebhook = exports.generateWebhookToken = void 0;
// src/functions/index.ts
const functions = require("firebase-functions");
const admin = require("firebase-admin");
const uuid_1 = require("uuid");
// The 'onCall' function handles CORS and auth automatically
const https_1 = require("firebase-functions/v2/https");
const options_1 = require("firebase-functions/v2/options");
const firebase_functions_1 = require("firebase-functions");
// Import other functions
const generalWebhook_1 = require("./generalWebhook");
Object.defineProperty(exports, "generalWebhook", { enumerable: true, get: function () { return generalWebhook_1.generalWebhook; } });
// Set the region for all functions
(0, options_1.setGlobalOptions)({ region: "us-central1" });
// Initialize Firebase Admin SDK if not already initialized
if (admin.apps.length === 0) {
    admin.initializeApp();
}
const db = admin.firestore();
exports.generateWebhookToken = (0, https_1.onCall)(async (req) => {
    var _a;
    // Authentication is handled automatically. The user's UID is in the context.
    const userId = (_a = req.auth) === null || _a === void 0 ? void 0 : _a.uid;
    if (!userId) {
        // This is the correct way to handle unauthenticated calls for an onCall function
        firebase_functions_1.logger.error("Unauthorized: No authorization token provided.");
        throw new functions.https.HttpsError("unauthenticated", "You must be logged in to generate a token.");
    }
    const newToken = (0, uuid_1.v4)();
    try {
        const userRef = db.collection("users").doc(userId);
        await userRef.update({ firefliesWebhookToken: newToken });
        firebase_functions_1.logger.info(`Generated new webhook token for user ${userId}.`);
        // Return the new token. The SDK will handle the JSON wrapper.
        return { token: newToken };
    }
    catch (error) {
        firebase_functions_1.logger.error(`Error generating token for user ${userId}:`, error);
        // Throw an HttpsError to send a clean error back to the client.
        throw new functions.https.HttpsError("internal", "An error occurred while generating the token.", error);
    }
});
//# sourceMappingURL=index.js.map