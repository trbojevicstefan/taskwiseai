"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.refreshGoogleAccessToken = exports.revokeGoogleUserTokens = exports.googleAuthCallback = exports.getGoogleAuthUrl = void 0;
// src/functions/google.ts
const https_1 = require("firebase-functions/v2/https");
const firebase_functions_1 = require("firebase-functions");
const admin = require("firebase-admin");
const node_fetch_1 = require("node-fetch");
if (admin.apps.length === 0) {
    admin.initializeApp();
}
const db = admin.firestore();
const GOOGLE_TOKEN_URL = "https://oauth2.googleapis.com/token";
const GOOGLE_REVOKE_URL = "https://oauth2.googleapis.com/revoke";
const GOOGLE_TASKS_SCOPES = "https://www.googleapis.com/auth/tasks https://www.googleapis.com/auth/tasks.readonly";
exports.getGoogleAuthUrl = (0, https_1.onCall)({ secrets: ["GOOGLEOAUTH_CLIENT_ID"], cors: true }, (request) => {
    if (!request.auth) {
        throw new https_1.HttpsError("unauthenticated", "The function must be called while authenticated.");
    }
    const userId = request.auth.uid;
    const { redirectUri, origin } = request.data;
    if (!redirectUri || !origin) {
        firebase_functions_1.logger.error("Request received without a redirectUri or origin for Google Auth.");
        throw new https_1.HttpsError("invalid-argument", "Server configuration error: Missing redirect URI or origin.");
    }
    const state = Buffer.from(JSON.stringify({ userId, origin, redirectUri })).toString('base64');
    const googleClientId = process.env.GOOGLEOAUTH_CLIENT_ID;
    if (!googleClientId) {
        firebase_functions_1.logger.error("Google Client ID is not configured.");
        throw new https_1.HttpsError("internal", "Server configuration error.");
    }
    const params = new URLSearchParams({
        client_id: googleClientId,
        redirect_uri: redirectUri,
        response_type: 'code',
        scope: GOOGLE_TASKS_SCOPES,
        access_type: 'offline',
        prompt: 'consent',
        state: state,
    });
    const authUrl = `https://accounts.google.com/o/oauth2/v2/auth?${params.toString()}`;
    return { authUrl };
});
exports.googleAuthCallback = (0, https_1.onRequest)({ secrets: ["GOOGLEOAUTH_CLIENT_ID", "GOOGLEOAUTH_CLIENT_SECRET"] }, async (req, res) => {
    // Handle CORS preflight requests
    res.set('Access-Control-Allow-Origin', '*');
    if (req.method === 'OPTIONS') {
        res.set('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
        res.set('Access-Control-Allow-Headers', 'Content-Type, Authorization');
        res.set('Access-Control-Max-Age', '3600');
        res.status(204).send('');
        return;
    }
    const { code, state: encodedState } = req.query;
    if (!code || typeof code !== 'string') {
        firebase_functions_1.logger.error("Callback received without a 'code'.");
        res.status(400).send("Bad Request: Missing authorization code.");
        return;
    }
    if (!encodedState || typeof encodedState !== 'string') {
        firebase_functions_1.logger.error("Callback received without a 'state' parameter.");
        res.status(400).send("Bad Request: Missing state parameter.");
        return;
    }
    let decodedState;
    try {
        decodedState = JSON.parse(Buffer.from(encodedState, 'base64').toString('utf-8'));
    }
    catch (error) {
        firebase_functions_1.logger.error("Failed to decode state parameter:", error);
        res.status(400).send("Bad Request: Invalid state parameter.");
        return;
    }
    const { userId, origin, redirectUri } = decodedState;
    if (!userId || !origin || !redirectUri) {
        firebase_functions_1.logger.error("Decoded state is missing userId, origin, or redirectUri.");
        res.status(400).send("Bad Request: Invalid state payload.");
        return;
    }
    const clientId = process.env.GOOGLEOAUTH_CLIENT_ID;
    const clientSecret = process.env.GOOGLEOAUTH_CLIENT_SECRET;
    if (!clientId || !clientSecret) {
        firebase_functions_1.logger.error("Google OAuth client ID or secret is not configured.");
        res.status(500).send("Server configuration error.");
        return;
    }
    const body = new URLSearchParams({
        client_id: clientId,
        client_secret: clientSecret,
        code: code,
        grant_type: "authorization_code",
        redirect_uri: redirectUri,
    });
    try {
        const response = await (0, node_fetch_1.default)(GOOGLE_TOKEN_URL, {
            method: 'POST',
            headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
            body,
        });
        const tokens = await response.json();
        if (!response.ok || tokens.error) {
            firebase_functions_1.logger.error("Error exchanging auth code for tokens:", tokens.error_description);
            res.redirect(`${origin}/settings?error=google_token_exchange_failed&message=${tokens.error_description || 'Failed to exchange code'}`);
            return;
        }
        const userIntegrationsRef = db.collection(`users/${userId}/integrations`).doc('googleTasks');
        await userIntegrationsRef.set({
            accessToken: tokens.access_token,
            refreshToken: tokens.refresh_token,
            expiryDate: admin.firestore.Timestamp.fromMillis(Date.now() + tokens.expires_in * 1000),
            scope: tokens.scope,
            tokenType: tokens.token_type,
            lastUpdated: admin.firestore.FieldValue.serverTimestamp(),
            userId,
        }, { merge: true });
        firebase_functions_1.logger.info(`Successfully stored Google tokens for user ${userId}.`);
        res.status(200).send(`<script>window.opener.postMessage({ type: 'googleAuthSuccess', code: '${code}' }, '${origin}'); window.close();</script>`);
    }
    catch (error) {
        firebase_functions_1.logger.error("Exception in googleAuthCallback:", error);
        res.status(500).send(`<script>window.opener.postMessage({ type: 'googleAuthError', message: 'An unexpected error occurred.' }, '${origin}'); window.close();</script>`);
    }
});
/**
 * Revokes Google user tokens.
 */
exports.revokeGoogleUserTokens = (0, https_1.onCall)({ cors: true }, async (request) => {
    if (!request.auth) {
        throw new https_1.HttpsError("unauthenticated", "The function must be called while authenticated.");
    }
    const userId = request.auth.uid;
    const integrationRef = db.collection(`users/${userId}/integrations`).doc('googleTasks');
    const docSnap = await integrationRef.get();
    if (!docSnap.exists) {
        firebase_functions_1.logger.info(`No Google tokens to revoke for user ${userId}.`);
        return { status: "success", message: "No active connection to disconnect." };
    }
    const { refreshToken } = docSnap.data();
    if (refreshToken) {
        try {
            await (0, node_fetch_1.default)(`${GOOGLE_REVOKE_URL}?token=${refreshToken}`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/x-www-form-urlencoded' }
            });
            firebase_functions_1.logger.info(`Successfully revoked Google refresh token for user ${userId}.`);
        }
        catch (error) {
            // Log the error but proceed with deleting our record anyway.
            firebase_functions_1.logger.error(`Failed to revoke Google token for user ${userId}, but proceeding with deletion.`, error);
        }
    }
    await integrationRef.delete();
    return { status: "success", message: "Successfully disconnected from Google." };
});
/**
 * Refreshes an expired Google access token using the stored refresh token.
 */
exports.refreshGoogleAccessToken = (0, https_1.onCall)({ secrets: ["GOOGLEOAUTH_CLIENT_ID", "GOOGLEOAUTH_CLIENT_SECRET"], cors: true }, async (request) => {
    var _a;
    if (!request.auth) {
        throw new https_1.HttpsError("unauthenticated", "The function must be called while authenticated.");
    }
    const userId = request.auth.uid;
    const integrationRef = db.collection(`users/${userId}/integrations`).doc('googleTasks');
    const docSnap = await integrationRef.get();
    if (!docSnap.exists || !((_a = docSnap.data()) === null || _a === void 0 ? void 0 : _a.refreshToken)) {
        throw new https_1.HttpsError("failed-precondition", "No refresh token available. Please re-authenticate.");
    }
    const { refreshToken } = docSnap.data();
    const clientId = process.env.GOOGLEOAUTH_CLIENT_ID;
    const clientSecret = process.env.GOOGLEOAUTH_CLIENT_SECRET;
    const body = new URLSearchParams({
        client_id: clientId,
        client_secret: clientSecret,
        refresh_token: refreshToken,
        grant_type: 'refresh_token',
    });
    try {
        const response = await (0, node_fetch_1.default)(GOOGLE_TOKEN_URL, {
            method: 'POST',
            headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
            body,
        });
        const tokens = await response.json();
        if (!response.ok || tokens.error) {
            firebase_functions_1.logger.error("Error refreshing access token:", tokens.error_description);
            // If refresh fails, it might be revoked. Clean up.
            await integrationRef.delete();
            throw new https_1.HttpsError("permission-denied", "Failed to refresh token. Please re-authenticate.");
        }
        await integrationRef.update({
            accessToken: tokens.access_token,
            expiryDate: admin.firestore.Timestamp.fromMillis(Date.now() + tokens.expires_in * 1000),
            lastUpdated: admin.firestore.FieldValue.serverTimestamp(),
        });
        firebase_functions_1.logger.info(`Successfully refreshed Google access token for user ${userId}.`);
        return { status: "success", message: "Token refreshed." };
    }
    catch (error) {
        firebase_functions_1.logger.error("Exception in refreshGoogleAccessToken:", error);
        if (error instanceof https_1.HttpsError) {
            throw error;
        }
        throw new https_1.HttpsError("internal", "An unexpected error occurred while refreshing the token.");
    }
});
//# sourceMappingURL=google.js.map