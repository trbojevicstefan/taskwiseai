"use strict";
/**
 * @fileOverview A callable Cloud Function to generate a unique webhook token for a user.
 * This is an HTTP-triggered function with explicit CORS handling.
 */
Object.defineProperty(exports, "__esModule", { value: true });
exports.generateWebhookToken = void 0;
const functions = require("firebase-functions");
const admin = require("firebase-admin");
const uuid_1 = require("uuid");
const cors = require("cors");
// Initialize CORS middleware
const corsHandler = cors({ origin: true });
// Initialize Firebase Admin SDK if not already initialized
if (admin.apps.length === 0) {
    admin.initializeApp();
}
const db = admin.firestore();
exports.generateWebhookToken = functions.https.onRequest(async (req, res) => {
    // Wrap the function with the CORS handler
    corsHandler(req, res, async () => {
        // For a callable-like onRequest function, we check for POST method and auth header.
        if (req.method !== "POST") {
            res.status(405).send("Method Not Allowed");
            return;
        }
        const authorization = req.headers.authorization;
        if (!authorization || !authorization.startsWith("Bearer ")) {
            console.error("No authorization token was provided.");
            res.status(401).send("Unauthorized: No authorization token.");
            return;
        }
        const idToken = authorization.split("Bearer ")[1];
        let decodedToken;
        try {
            decodedToken = await admin.auth().verifyIdToken(idToken);
        }
        catch (error) {
            console.error("Error while verifying ID token:", error);
            res.status(401).send("Unauthorized: Invalid token.");
            return;
        }
        const userId = decodedToken.uid;
        const newToken = (0, uuid_1.v4)();
        try {
            const userRef = db.collection("users").doc(userId);
            await userRef.update({ firefliesWebhookToken: newToken });
            functions.logger.info(`Generated new webhook token for user ${userId}.`);
            // Send the new token back to the client.
            // The `data` wrapper is conventional for callable-like responses.
            res.status(200).json({ data: { token: newToken } });
        }
        catch (error) {
            functions.logger.error(`Error generating token for user ${userId}:`, error);
            res.status(500).json({ error: "An error occurred while generating the token." });
        }
    });
});
//# sourceMappingURL=generateWebhookToken.js.map