"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.trelloRevokeToken = exports.trelloGetAccessToken = exports.trelloGetRequestToken = void 0;
const https_1 = require("firebase-functions/v2/https");
const firebase_functions_1 = require("firebase-functions");
const admin = require("firebase-admin");
const node_fetch_1 = require("node-fetch");
if (admin.apps.length === 0)
    admin.initializeApp();
const db = admin.firestore();
const REQUEST_TOKEN_URL = "https://trello.com/1/OAuthGetRequestToken";
const ACCESS_TOKEN_URL = "https://trello.com/1/OAuthGetAccessToken";
const AUTHORIZE_URL = "https://trello.com/1/OAuthAuthorizeToken";
const ALLOWED_ORIGINS = new Set([
    "https://taskwise.ai",
    "https://taskwiseai-v0.web.app",
    "https://9000-firebase-taskwiseai-v0-1756991125526.cluster-jbb3mjctu5cbgsi6hwq6u4btwe.cloudworkstations.dev",
    "http://localhost:9002",
    "http://localhost:3000",
]);
function setCors(res, origin) {
    if (origin) {
        // FIX: Normalize the origin string by trimming whitespace and potential trailing slashes
        const normalizedOrigin = origin.trim().replace(/\/$/, '');
        if (ALLOWED_ORIGINS.has(normalizedOrigin)) {
            res.setHeader("Access-Control-Allow-Origin", normalizedOrigin);
            res.setHeader("Access-Control-Allow-Credentials", "true");
        }
        else {
            // If not explicitly allowed, we explicitly set ACAO to a safe default or block
            firebase_functions_1.logger.warn(`CORS attempt from unlisted origin: ${origin}`);
            // Note: For development in complex environments like Cloud Workstations,
            // setting ACAO to one of the trusted origins (like your production domain) 
            // might prevent the block, but strict check is generally safer.
        }
    }
    // These headers must be set regardless of whether the specific origin was allowed for ACAO
    res.setHeader("Vary", "Origin");
    res.setHeader("Access-Control-Allow-Methods", "GET,HEAD,PUT,PATCH,POST,DELETE,OPTIONS");
    res.setHeader("Access-Control-Allow-Headers", "Content-Type, Authorization");
}
// 1) Get request token
exports.trelloGetRequestToken = (0, https_1.onRequest)({ secrets: ["TRELLO_API_KEY", "TRELLO_API_SECRET"] }, async (req, res) => {
    var _a;
    const origin = req.headers.origin;
    setCors(res, origin);
    // Handle preflight immediately with headers already set
    if (req.method === "OPTIONS") {
        res.status(204).send("");
        return;
    }
    if (req.method !== "POST") {
        res.status(405).send("Method Not Allowed");
        return;
    }
    // Auth check
    const authorization = req.headers.authorization;
    if (!(authorization === null || authorization === void 0 ? void 0 : authorization.startsWith("Bearer "))) {
        firebase_functions_1.logger.error("Request is not authenticated.");
        res.status(401).json({ error: "The function must be called while authenticated." });
        return;
    }
    let decodedToken;
    try {
        decodedToken = await admin.auth().verifyIdToken(authorization.slice("Bearer ".length));
    }
    catch (e) {
        firebase_functions_1.logger.error("Token verification failed", e);
        res.status(401).json({ error: "Invalid authentication token." });
        return;
    }
    const userId = decodedToken.uid;
    const clientOrigin = ((_a = req.body) === null || _a === void 0 ? void 0 : _a.origin) && ALLOWED_ORIGINS.has(req.body.origin) ? req.body.origin : origin || "https://taskwiseai-v0.web.app";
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
        oauth_nonce: Math.random().toString(36).slice(2),
        oauth_version: "1.0",
        oauth_callback: callbackUrl,
        oauth_signature: `${process.env.TRELLO_API_SECRET}&`,
    });
    try {
        const response = await (0, node_fetch_1.default)(`${REQUEST_TOKEN_URL}?${params.toString()}`, { method: "POST" });
        const text = await response.text();
        const responseParams = new URLSearchParams(text);
        const oauth_token = responseParams.get("oauth_token");
        const oauth_token_secret = responseParams.get("oauth_token_secret");
        if (!oauth_token || !oauth_token_secret)
            throw new Error("Failed to get request token from Trello.");
        await db.collection(`users/${userId}/integrations`).doc("trelloTemp").set({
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