"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.slackRevokeTokens = exports.slackOauthCallback = exports.slackGetAuthUrl = void 0;
const https_1 = require("firebase-functions/v2/https");
const options_1 = require("firebase-functions/v2/options");
const firebase_functions_1 = require("firebase-functions");
const admin = require("firebase-admin");
const node_fetch_1 = require("node-fetch");
const uuid_1 = require("uuid");
// Ensure Firebase Admin is initialized
if (admin.apps.length === 0) {
    admin.initializeApp();
}
const db = admin.firestore();
// Set the region for all functions in this file
(0, options_1.setGlobalOptions)({ region: "us-central1" });
// 1. Function to get the Slack authorization URL (Changed to onCall)
// Client-side calls this with httpsCallable, so we must use onCall.
exports.slackGetAuthUrl = (0, https_1.onCall)({ secrets: ["SLACK_CLIENT_ID"], cors: true }, async (req) => {
    // Check for authentication (important for callable functions)
    if (!req.auth) {
        throw new https_1.HttpsError('unauthenticated', 'User must be authenticated to generate Slack auth URL.');
    }
    const state = (0, uuid_1.v4)();
    // In a real production app, you should store this `state` in Firestore with a short TTL
    // and verify it in the callback to prevent CSRF attacks.
    if (!process.env.SLACK_CLIENT_ID) {
        firebase_functions_1.logger.error("SLACK_CLIENT_ID environment variable not set.");
        // Callable functions throw HttpsError instead of sending JSON response codes
        throw new https_1.HttpsError("internal", "Server configuration error (missing client ID).");
    }
    const params = new URLSearchParams({
        client_id: process.env.SLACK_CLIENT_ID,
        scope: ['chat:write', 'im:write', 'users:read', 'users:read.email', 'chat:write.public'].join(','),
        user_scope: '', // We are not requesting user-specific scopes here
        redirect_uri: `https://taskwise.ai/api/slack/oauth/callback`,
        state: state,
    });
    const authUrl = `https://slack.com/oauth/v2/authorize?${params.toString()}`;
    // Callable functions return the data directly, which the client SDK wraps in { data: ... }
    return { authUrl };
});
// 2. Handle the OAuth callback from Slack (Kept as onRequest as it's an external redirect target)
exports.slackOauthCallback = (0, https_1.onRequest)({ secrets: ["SLACK_CLIENT_ID", "SLACK_CLIENT_SECRET"] }, async (req, res) => {
    var _a, _b, _c;
    const { code } = req.query;
    // TODO: Validate the 'state' parameter against the one you stored.
    if (!code || typeof code !== 'string') {
        res.status(400).send("Missing or invalid 'code' parameter.");
        return;
    }
    if (!process.env.SLACK_CLIENT_ID || !process.env.SLACK_CLIENT_SECRET) {
        firebase_functions_1.logger.error("Slack Client ID or Secret is not configured in environment variables.");
        res.status(500).send("Server configuration error.");
        return;
    }
    const body = new URLSearchParams({
        client_id: process.env.SLACK_CLIENT_ID,
        client_secret: process.env.SLACK_CLIENT_SECRET,
        code: code,
        redirect_uri: `https://taskwise.ai/api/slack/oauth/callback`,
    });
    try {
        const response = await (0, node_fetch_1.default)('https://slack.com/api/oauth.v2.access', {
            method: 'POST',
            headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
            body
        });
        const data = await response.json();
        if (!data.ok) {
            firebase_functions_1.logger.error("Slack OAuth Error:", data.error);
            res.redirect(`/settings?error=slack_oauth_failed&message=${data.error}`);
            return;
        }
        const teamId = (_a = data.team) === null || _a === void 0 ? void 0 : _a.id;
        if (!teamId) {
            throw new Error("No Team ID returned from Slack.");
        }
        // Store the installation data
        const installationData = {
            teamId: teamId,
            teamName: (_b = data.team) === null || _b === void 0 ? void 0 : _b.name,
            botUserId: data.bot_user_id,
            accessToken: data.access_token,
            refreshToken: data.refresh_token,
            expiresAt: Date.now() + (data.expires_in * 1000),
            scope: data.scope,
        };
        await db.collection('slackInstallations').doc(teamId).set(installationData, { merge: true });
        firebase_functions_1.logger.info(`Successfully installed Slack app for team: ${teamId} (${(_c = data.team) === null || _c === void 0 ? void 0 : _c.name})`);
        res.redirect('/settings?slack_success=true');
    }
    catch (error) {
        firebase_functions_1.logger.error("Error during Slack OAuth callback:", error);
        res.redirect('/settings?error=slack_callback_failed');
    }
});
// 3. Function to revoke Slack tokens
exports.slackRevokeTokens = (0, https_1.onCall)({ secrets: ["SLACK_CLIENT_SECRET"] }, async (req) => {
    const { teamId } = req.data;
    if (!teamId) {
        throw new https_1.HttpsError("invalid-argument", "The function must be called with a 'teamId'.");
    }
    try {
        // Note: The original JS you provided used 'https.HttpsError', which means you
        // must have fixed the import in your source TS file previously.
        // I am using the standard HttpsError (which is correct for v2/onCall).
        await db.collection('slackInstallations').doc(teamId).delete();
        firebase_functions_1.logger.info(`Successfully deleted Slack installation for team: ${teamId}`);
        return { success: true };
    }
    catch (error) {
        firebase_functions_1.logger.error(`Error revoking tokens for team ${teamId}:`, error);
        throw new https_1.HttpsError("internal", "Could not revoke Slack tokens.");
    }
});
//# sourceMappingURL=slack.js.map