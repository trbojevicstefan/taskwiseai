"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.slackRevokeTokens = exports.slackOauthCallback = exports.getSlackAuthUrl = void 0;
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
const SLACK_CALLBACK_FUNCTION_URL = `https://us-central1-taskwiseai-v0.cloudfunctions.net/slackOauthCallback`;
// 1. Function to get the Slack authorization URL (Callable)
exports.getSlackAuthUrl = (0, https_1.onCall)({ secrets: ["SLACK_CLIENT_ID"], cors: true }, async (req) => {
    const stateToken = (0, uuid_1.v4)();
    // The client's origin (e.g., "https://studio--...app") is passed in the request data.
    const clientOrigin = req.data.origin || 'https://taskwiseai-v0.web.app'; // Fallback to live site
    // We'll encode the origin and a random token in the state for security and dynamic redirects.
    const state = Buffer.from(JSON.stringify({ token: stateToken, origin: clientOrigin })).toString('base64');
    if (!process.env.SLACK_CLIENT_ID) {
        firebase_functions_1.logger.error("SLACK_CLIENT_ID environment variable not set.");
        throw new https_1.HttpsError("internal", "Server configuration error (missing client ID).");
    }
    const params = new URLSearchParams({
        client_id: process.env.SLACK_CLIENT_ID,
        scope: ['chat:write', 'im:write', 'users:read', 'users:read.email', 'chat:write.public'].join(','),
        user_scope: '',
        redirect_uri: SLACK_CALLBACK_FUNCTION_URL,
        state: state, // Pass the encoded state
    });
    const authUrl = `https://slack.com/oauth/v2/authorize?${params.toString()}`;
    return { authUrl };
});
// 2. Handle the OAuth callback from Slack (Public HTTPS Request)
exports.slackOauthCallback = (0, https_1.onRequest)({ secrets: ["SLACK_CLIENT_ID", "SLACK_CLIENT_SECRET"], invoker: "public" }, async (req, res) => {
    var _a, _b, _c;
    const { code, state } = req.query;
    let clientOrigin = 'https://taskwiseai-v0.web.app'; // Default fallback
    if (typeof state === 'string') {
        try {
            const decodedState = JSON.parse(Buffer.from(state, 'base64').toString('utf8'));
            clientOrigin = decodedState.origin || clientOrigin;
            // In a production app, you would also validate the `decodedState.token` here.
        }
        catch (e) {
            firebase_functions_1.logger.warn("Invalid or malformed state parameter received:", state);
        }
    }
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
        redirect_uri: SLACK_CALLBACK_FUNCTION_URL,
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
            res.redirect(`${clientOrigin}/settings?error=slack_oauth_failed&message=${data.error}`);
            return;
        }
        const teamId = (_a = data.team) === null || _a === void 0 ? void 0 : _a.id;
        if (!teamId) {
            res.status(500).send("No Team ID returned from Slack.");
            return;
        }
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
        res.redirect(`${clientOrigin}/settings?slack_success=true`);
    }
    catch (error) {
        firebase_functions_1.logger.error("Error during Slack OAuth callback:", error);
        res.redirect(`${clientOrigin}/settings?error=slack_callback_failed`);
    }
});
// 3. Function to revoke Slack tokens (remains onCall)
exports.slackRevokeTokens = (0, https_1.onCall)({ secrets: ["SLACK_CLIENT_SECRET"] }, async (req) => {
    const { teamId } = req.data;
    if (!teamId) {
        throw new https_1.HttpsError("invalid-argument", "The function must be called with a 'teamId'.");
    }
    try {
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