"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.trelloRevokeToken = exports.trelloGetAccessToken = exports.trelloGetRequestToken = void 0;
// src/functions/trello.ts
const https_1 = require("firebase-functions/v2/https");
const firebase_functions_1 = require("firebase-functions");
const admin = require("firebase-admin");
const node_fetch_1 = require("node-fetch");
const cors = require("cors");
if (admin.apps.length === 0) {
    admin.initializeApp();
}
const db = admin.firestore();
const REQUEST_TOKEN_URL = "https://trello.com/1/OAuthGetRequestToken";
const ACCESS_TOKEN_URL = "https://trello.com/1/OAuthGetAccessToken";
const AUTHORIZE_URL = "https://trello.com/1/OAuthAuthorizeToken";
const ALLOWED_ORIGINS = ['https://taskwise.ai', 'https://taskwiseai-v0.web.app', 'https://9000-firebase-taskwiseai-v0-1756991125526.cluster-jbb3mjctu5cbgsi6hwq6u4btwe.cloudworkstations.dev', 'http://localhost:9002'];
const corsHandler = cors({
    origin: (origin, callback) => {
        if (!origin || ALLOWED_ORIGINS.includes(origin)) {
            callback(null, true);
        }
        else {
            callback(new Error('Not allowed by CORS'));
        }
    },
    methods: 'GET,HEAD,PUT,PATCH,POST,DELETE',
    allowedHeaders: ['Content-Type', 'Authorization'],
    credentials: true,
});
// 1. Get a request token and redirect user to Trello for authorization
exports.trelloGetRequestToken = (0, https_1.onRequest)({ secrets: ["TRELLO_API_KEY", "TRELLO_API_SECRET"] }, (req, res) => {
    corsHandler(req, res, async () => {
        // If the request is a preflight (OPTIONS), corsHandler handles it and this callback
        // might not even run. If it does, we exit early. The main logic only runs for POST.
        if (req.method === 'OPTIONS') {
            res.status(204).send();
            return;
        }
        if (req.method !== 'POST') {
            res.status(405).send('Method Not Allowed');
            return;
        }
        // Authentication check for the actual POST request
        const authorization = req.headers.authorization;
        if (!authorization || !authorization.startsWith("Bearer ")) {
            firebase_functions_1.logger.error("Request is not authenticated.");
            res.status(401).json({ error: "The function must be called while authenticated." });
            return;
        }
        const idToken = authorization.split("Bearer ")[1];
        let decodedToken;
        try {
            decodedToken = await admin.auth().verifyIdToken(idToken);
        }
        catch (e) {
            firebase_functions_1.logger.error("Token verification failed", e);
            res.status(401).json({ error: "Invalid authentication token." });
            return;
        }
        const userId = decodedToken.uid;
        const clientOrigin = req.body.origin || 'https://taskwiseai-v0.web.app';
        const callbackUrl = `${clientOrigin}/auth/trello/callback`;
        const trelloApiKey = process.env.TRELLO_API_KEY;
        if (!trelloApiKey) {
            firebase_functions_1.logger.error("Trello API Key is not configured.");
            res.status(500).json({ error: "Server configuration error for Trello integration." });
            return;
        }
        const params = new URLSearchParams({
            oauth_consumer_key: trelloApiKey,
            oauth_signature_method: "PLAINTEXT",
            oauth_timestamp: Math.floor(Date.now() / 1000).toString(),
            oauth_nonce: Math.random().toString(36).substring(2, 15),
            oauth_version: "1.0",
            oauth_callback: callbackUrl,
            oauth_signature: `${process.env.TRELLO_API_SECRET}&`,
        });
        try {
            const response = await (0, node_fetch_1.default)(`${REQUEST_TOKEN_URL}?${params.toString()}`, { method: 'POST' });
            const text = await response.text();
            const responseParams = new URLSearchParams(text);
            const oauth_token = responseParams.get("oauth_token");
            const oauth_token_secret = responseParams.get("oauth_token_secret");
            if (!oauth_token || !oauth_token_secret) {
                throw new Error("Failed to get request token from Trello.");
            }
            await db.collection(`users/${userId}/integrations`).doc('trelloTemp').set({
                requestTokenSecret: oauth_token_secret,
                createdAt: admin.firestore.FieldValue.serverTimestamp(),
            });
            const authUrl = `${AUTHORIZE_URL}?oauth_token=${oauth_token}&name=TaskWiseAI&scope=read,write&expiration=never`;
            res.status(200).json({ authUrl });
        }
        catch (error) {
            firebase_functions_1.logger.error("Error getting Trello request token:", error);
            res.status(500).json({ error: "Could not initiate Trello connection." });
        }
    });
});
// 2. Exchange the request token for a long-lived access token
exports.trelloGetAccessToken = (0, https_1.onCall)({ secrets: ["TRELLO_API_KEY", "TRELLO_API_SECRET"], cors: true }, async (request) => {
    if (!request.auth) {
        throw new https_1.HttpsError("unauthenticated", "The function must be called while authenticated.");
    }
    const { oauth_token, oauth_verifier } = request.data;
    if (!oauth_token || !oauth_verifier) {
        throw new https_1.HttpsError("invalid-argument", "Missing oauth_token or oauth_verifier.");
    }
    const userId = request.auth.uid;
    const tempRef = db.collection(`users/${userId}/integrations`).doc('trelloTemp');
    const tempDoc = await tempRef.get();
    if (!tempDoc.exists) {
        throw new https_1.HttpsError("not-found", "Trello authentication session expired or not found. Please try again.");
    }
    const { requestTokenSecret } = tempDoc.data();
    const trelloApiKey = process.env.TRELLO_API_KEY;
    if (!trelloApiKey) {
        throw new https_1.HttpsError("internal", "Server configuration error.");
    }
    const params = new URLSearchParams({
        oauth_consumer_key: trelloApiKey,
        oauth_token: oauth_token,
        oauth_verifier: oauth_verifier,
        oauth_signature_method: "PLAINTEXT",
        oauth_timestamp: Math.floor(Date.now() / 1000).toString(),
        oauth_nonce: Math.random().toString(36).substring(2, 15),
        oauth_version: "1.0",
        oauth_signature: `${process.env.TRELLO_API_SECRET}&${requestTokenSecret}`,
    });
    try {
        const response = await (0, node_fetch_1.default)(`${ACCESS_TOKEN_URL}?${params.toString()}`, { method: 'POST' });
        const text = await response.text();
        const responseParams = new URLSearchParams(text);
        const accessToken = responseParams.get("oauth_token");
        const tokenSecret = responseParams.get("oauth_token_secret");
        if (!accessToken || !tokenSecret) {
            throw new Error("Failed to exchange tokens with Trello.");
        }
        // Store the permanent access token
        const batch = db.batch();
        const integrationRef = db.collection(`users/${userId}/integrations`).doc('trello');
        batch.set(integrationRef, {
            accessToken,
            tokenSecret,
            lastUpdated: admin.firestore.FieldValue.serverTimestamp(),
        });
        batch.delete(tempRef); // Clean up the temporary secret
        await batch.commit();
        firebase_functions_1.logger.info(`Successfully stored Trello access token for user ${userId}.`);
        return { success: true, message: "Trello connected successfully." };
    }
    catch (error) {
        firebase_functions_1.logger.error("Error getting Trello access token:", error);
        throw new https_1.HttpsError("internal", "Could not finalize Trello connection.");
    }
});
// 3. Revoke Trello access by deleting the token
exports.trelloRevokeToken = (0, https_1.onCall)({ cors: true }, async (request) => {
    if (!request.auth) {
        throw new https_1.HttpsError("unauthenticated", "The function must be called while authenticated.");
    }
    const userId = request.auth.uid;
    const integrationRef = db.collection(`users/${userId}/integrations`).doc('trello');
    try {
        await integrationRef.delete();
        firebase_functions_1.logger.info(`Successfully revoked Trello access for user ${userId}.`);
        return { success: true, message: "Trello has been disconnected." };
    }
    catch (error) {
        firebase_functions_1.logger.error("Error revoking Trello token:", error);
        throw new https_1.HttpsError("internal", "Could not disconnect Trello.");
    }
});
//# sourceMappingURL=trello.js.map