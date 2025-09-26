"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.fetchSlackChannels = exports.slackRevokeTokens = exports.slackOauthCallback = exports.getSlackAuthUrl = void 0;
const https_1 = require("firebase-functions/v2/https");
const options_1 = require("firebase-functions/v2/options");
const firebase_functions_1 = require("firebase-functions");
const admin = require("firebase-admin");
const node_fetch_1 = require("node-fetch");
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
    if (!req.auth) {
        throw new https_1.HttpsError("unauthenticated", "The function must be called while authenticated.");
    }
    const userId = req.auth.uid;
    const clientOrigin = req.data.origin || 'https://taskwiseai-v0.web.app';
    // Encode user ID and origin in the state parameter
    const state = Buffer.from(JSON.stringify({ userId, origin: clientOrigin })).toString('base64');
    if (!process.env.SLACK_CLIENT_ID) {
        firebase_functions_1.logger.error("SLACK_CLIENT_ID environment variable not set.");
        throw new https_1.HttpsError("internal", "Server configuration error (missing client ID).");
    }
    const params = new URLSearchParams({
        client_id: process.env.SLACK_CLIENT_ID,
        scope: ['chat:write', 'im:write', 'users:read', 'users:read.email', 'chat:write.public', 'channels:read'].join(','),
        user_scope: '',
        redirect_uri: SLACK_CALLBACK_FUNCTION_URL,
        state: state,
    });
    const authUrl = `https://slack.com/oauth/v2/authorize?${params.toString()}`;
    return { authUrl };
});
// 2. Handle the OAuth callback from Slack (Public HTTPS Request)
exports.slackOauthCallback = (0, https_1.onRequest)({ secrets: ["SLACK_CLIENT_ID", "SLACK_CLIENT_SECRET"], invoker: "public" }, async (req, res) => {
    var _a, _b;
    const { code, state } = req.query;
    let clientOrigin = 'https://taskwiseai-v0.web.app';
    let userId = null;
    if (typeof state === 'string') {
        try {
            const decodedState = JSON.parse(Buffer.from(state, 'base64').toString('utf8'));
            clientOrigin = decodedState.origin || clientOrigin;
            userId = decodedState.userId || null;
        }
        catch (e) {
            firebase_functions_1.logger.warn("Invalid or malformed state parameter received:", state);
        }
    }
    if (!userId) {
        firebase_functions_1.logger.error("OAuth callback is missing user context in state parameter.");
        res.redirect(`${clientOrigin}/settings?error=slack_missing_context`);
        return;
    }
    if (!code || typeof code !== 'string') {
        res.redirect(`${clientOrigin}/settings?error=slack_missing_code`);
        return;
    }
    if (!process.env.SLACK_CLIENT_ID || !process.env.SLACK_CLIENT_SECRET) {
        firebase_functions_1.logger.error("Slack Client ID or Secret is not configured.");
        res.redirect(`${clientOrigin}/settings?error=slack_server_config`);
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
            res.redirect(`${clientOrigin}/settings?error=slack_no_team_id`);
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
        // --- CRITICAL FIX ---
        // 1. Save the installation
        // 2. Associate the Team ID with the User's profile
        const installationRef = db.collection('slackInstallations').doc(teamId);
        const userRef = db.collection('users').doc(userId);
        const batch = db.batch();
        batch.set(installationRef, installationData, { merge: true });
        batch.update(userRef, { slackTeamId: teamId });
        await batch.commit();
        firebase_functions_1.logger.info(`Successfully installed and associated Slack app for team: ${teamId} with user: ${userId}`);
        res.redirect(`${clientOrigin}/settings?slack_success=true`);
    }
    catch (error) {
        firebase_functions_1.logger.error("Error during Slack OAuth callback:", error);
        res.redirect(`${clientOrigin}/settings?error=slack_callback_failed`);
    }
});
// 3. Function to revoke Slack tokens
exports.slackRevokeTokens = (0, https_1.onCall)({ secrets: ["SLACK_CLIENT_SECRET"] }, async (req) => {
    const { teamId } = req.data;
    if (!req.auth) {
        throw new https_1.HttpsError("unauthenticated", "User must be authenticated to revoke tokens.");
    }
    if (!teamId) {
        throw new https_1.HttpsError("invalid-argument", "The function must be called with a 'teamId'.");
    }
    const userId = req.auth.uid;
    const userRef = db.collection('users').doc(userId);
    try {
        const batch = db.batch();
        batch.update(userRef, { slackTeamId: admin.firestore.FieldValue.delete() });
        await batch.commit();
        firebase_functions_1.logger.info(`Successfully disassociated Slack for user: ${userId}`);
        return { success: true };
    }
    catch (error) {
        firebase_functions_1.logger.error(`Error revoking tokens for user ${userId}:`, error);
        throw new https_1.HttpsError("internal", "Could not revoke Slack tokens.");
    }
});
// 4. NEW: Function to fetch Slack channels
exports.fetchSlackChannels = (0, https_1.onCall)(async (request) => {
    if (!request.auth) {
        throw new https_1.HttpsError("unauthenticated", "The function must be called while authenticated.");
    }
    const userId = request.auth.uid;
    try {
        // Get user's profile to find their slackTeamId
        const userDoc = await db.collection('users').doc(userId).get();
        if (!userDoc.exists) {
            throw new https_1.HttpsError("not-found", "User profile not found.");
        }
        const userData = userDoc.data();
        const teamId = userData === null || userData === void 0 ? void 0 : userData.slackTeamId;
        if (!teamId) {
            throw new https_1.HttpsError("failed-precondition", "User is not connected to a Slack team.");
        }
        // Get the installation object for that team
        const installationDoc = await db.collection('slackInstallations').doc(teamId).get();
        if (!installationDoc.exists) {
            throw new https_1.HttpsError("not-found", "Slack installation data not found for this team.");
        }
        const installationData = installationDoc.data();
        const accessToken = installationData === null || installationData === void 0 ? void 0 : installationData.accessToken;
        if (!accessToken) {
            throw new https_1.HttpsError("failed-precondition", "Missing Slack access token for this team.");
        }
        // Call Slack API to list channels
        const response = await (0, node_fetch_1.default)('https://slack.com/api/conversations.list?types=public_channel', {
            method: 'GET',
            headers: {
                'Authorization': `Bearer ${accessToken}`,
            },
        });
        const result = await response.json();
        if (!result.ok) {
            firebase_functions_1.logger.error("Slack API error fetching channels:", result.error);
            throw new https_1.HttpsError("internal", `Slack API error: ${result.error}`);
        }
        const channels = result.channels
            .filter((c) => c.is_channel && !c.is_archived)
            .map((c) => ({
            id: c.id,
            name: c.name,
            is_private: c.is_private,
            is_member: c.is_member,
        }));
        return { channels };
    }
    catch (error) {
        firebase_functions_1.logger.error('Error fetching Slack channels callable function:', error);
        if (error instanceof https_1.HttpsError) {
            throw error;
        }
        throw new https_1.HttpsError("internal", "An unexpected error occurred while fetching Slack channels.");
    }
});
//# sourceMappingURL=slack.js.map