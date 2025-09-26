"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.slackRevokeTokens = exports.slackOauthCallback = exports.slackOauthRedirect = void 0;
// src/functions/slack.ts
const functions = require("firebase-functions");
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
const appDomain = "https://taskwise.ai";
// Set the region for all functions in this file
(0, options_1.setGlobalOptions)({ region: "us-central1" });
// 1. Redirect to Slack for installation
exports.slackOauthRedirect = (0, https_1.onCall)({ secrets: ["SLACK_CLIENT_ID"] }, async (req) => {
    const state = (0, uuid_1.v4)();
    // In a real production app, you should store this `state` in Firestore with a short TTL
    // and verify it in the callback to prevent CSRF attacks.
    if (!process.env.SLACK_CLIENT_ID) {
        firebase_functions_1.logger.error("SLACK_CLIENT_ID environment variable not set.");
        throw new functions.https.HttpsError("internal", "Server configuration error.");
    }
    const params = new URLSearchParams({
        client_id: process.env.SLACK_CLIENT_ID,
        scope: ['chat:write', 'im:write', 'users:read', 'users:read.email', 'chat:write.public'].join(','),
        user_scope: '',
        redirect_uri: `https://taskwise.ai/api/slack/oauth/callback`,
        state: state,
    });
    const authUrl = `https://slack.com/oauth/v2/authorize?${params.toString()}`;
    return { authUrl };
});
// 2. Handle the OAuth callback from Slack
exports.slackOauthCallback = (0, https_1.onRequest)({ secrets: ["SLACK_CLIENT_ID", "SLACK_CLIENT_SECRET"] }, async (req, res) => {
    var _a, _b, _c;
    const { code, state } = req.query;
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
            // Note: Slack's token rotation for V2 is more about refreshing long-lived tokens
            // than short-lived ones. The bot token is long-lived by default without rotation enabled.
            // We store it directly.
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
        throw new functions.https.HttpsError("invalid-argument", "The function must be called with a 'teamId'.");
    }
    try {
        // Note: Slack doesn't have a simple "revoke by team" API. 
        // The proper way is to delete the stored token. When the user reinstalls, a new token is generated.
        await db.collection('slackInstallations').doc(teamId).delete();
        firebase_functions_1.logger.info(`Successfully deleted Slack installation for team: ${teamId}`);
        return { success: true };
    }
    catch (error) {
        firebase_functions_1.logger.error(`Error revoking tokens for team ${teamId}:`, error);
        throw new functions.https.HttpsError("internal", "Could not revoke Slack tokens.");
    }
});
//# sourceMappingURL=slack.js.map