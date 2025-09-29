"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.trelloRevokeToken = exports.trelloGetAccessToken = exports.trelloGetRequestToken = void 0;
const https_1 = require("firebase-functions/v2/https");
const firebase_functions_1 = require("firebase-functions");
const admin = require("firebase-admin");
const node_fetch_1 = require("node-fetch");
if (admin.apps.length === 0) {
    admin.initializeApp();
}
const db = admin.firestore();
const REQUEST_TOKEN_URL = "https://trello.com/1/OAuthGetRequestToken";
const ACCESS_TOKEN_URL = "https://trello.com/1/OAuthGetAccessToken";
const AUTHORIZE_URL = "https://trello.com/1/OAuthAuthorizeToken";
// Define all allowed origins explicitly. This is crucial when Access-Control-Allow-Credentials is true.
const ALLOWED_ORIGINS = ['https://taskwise.ai', 'https://taskwiseai-v0.web.app', 'https://9000-firebase-taskwiseai-v0-1756991125526.cluster-jbb3mjctu5cbgsi6hwq6u4btwe.cloudworkstations.dev'];
// 1. Get a request token and redirect user to Trello for authorization
exports.trelloGetRequestToken = (0, https_1.onRequest)({ secrets: ["TRELLO_API_KEY", "TRELLO_API_SECRET"] }, async (req, res) => {
    // 1. CORS Setup: Dynamically set Access-Control-Allow-Origin
    const origin = req.headers.origin || '';
    const isAllowed = ALLOWED_ORIGINS.includes(origin);
    if (isAllowed) {
        // Set ACAO to echo the requesting origin, which is required when using credentials ('true')
        res.set('Access-Control-Allow-Origin', origin);
    }
    else {
        // If the origin is not allowed, we stop the request here.
        firebase_functions_1.logger.error(`CORS blocked request from disallowed origin: ${origin}`);
        res.status(403).send('Forbidden');
        return;
    }
    // Set other necessary CORS headers for credentialed requests
    res.set('Access-Control-Allow-Credentials', 'true');
    if (req.method === 'OPTIONS') {
        // 2. Respond immediately to the preflight with allowed methods and headers
        res.set('Access-Control-Allow-Methods', 'POST');
        res.set('Access-Control-Allow-Headers', 'Content-Type, Authorization');
        res.status(204).send(); // 204 No Content is the standard response for OPTIONS preflight
        return;
    }
    // --- Start POST/Actual Request Logic ---
    // Authentication check. This will only run for the actual POST request.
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
    // In a deployed environment, we recommend relying on the host header or a known origin 
    // if possible, but reading from the body for the callback URL is common for onCall-style functionality.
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
        // Note: Trello's OAuth flow defaults to 'read', but adding scope here ensures write access if needed.
        const authUrl = `${AUTHORIZE_URL}?oauth_token=${oauth_token}&name=TaskWiseAI&scope=read,write&expiration=never`;
        res.status(200).json({ authUrl });
    }
    catch (error) {
        firebase_functions_1.logger.error("Error getting Trello request token:", error);
        res.status(500).json({ error: "Could not initiate Trello connection." });
    }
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