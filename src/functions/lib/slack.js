"use strict";
// src/functions/slack.ts
Object.defineProperty(exports, "__esModule", { value: true });
exports.shareTasksToSlack = exports.fetchSlackChannels = exports.slackRevokeTokens = exports.slackOauthCallback = exports.getSlackAuthUrl = void 0;
const https_1 = require("firebase-functions/v2/https");
const firebase_functions_1 = require("firebase-functions");
const admin = require("firebase-admin");
const node_fetch_1 = require("node-fetch");
// Ensure Firebase Admin is initialized
if (admin.apps.length === 0) {
    admin.initializeApp();
}
const db = admin.firestore();
/**
 * Retrieves a valid Slack access token for a given team, refreshing it if it has expired.
 * @param teamId The ID of the Slack team.
 * @returns A promise that resolves to a valid access token.
 * @throws An HttpsError if the installation is not found or token cannot be refreshed.
 */
const getValidSlackToken = async (teamId) => {
    const installationRef = db.collection('slackInstallations').doc(teamId);
    const installationDoc = await installationRef.get();
    if (!installationDoc.exists) {
        throw new https_1.HttpsError("not-found", "Slack installation data not found for this team.");
    }
    const installationData = installationDoc.data();
    const now = Date.now();
    // Check if the token is expired (with a 60-second buffer)
    if (installationData.expiresAt && now >= installationData.expiresAt - 60000) {
        firebase_functions_1.logger.info(`Slack token for team ${teamId} has expired. Refreshing...`);
        if (!installationData.refreshToken) {
            throw new https_1.HttpsError("failed-precondition", "Missing refresh token for Slack. Please reinstall the app.");
        }
        const secrets = process.env;
        if (!secrets.SLACK_CLIENT_ID || !secrets.SLACK_CLIENT_SECRET) {
            throw new https_1.HttpsError("internal", "Slack client credentials are not configured on the server.");
        }
        const refreshParams = new URLSearchParams({
            client_id: secrets.SLACK_CLIENT_ID,
            client_secret: secrets.SLACK_CLIENT_SECRET,
            grant_type: 'refresh_token',
            refresh_token: installationData.refreshToken,
        });
        const response = await (0, node_fetch_1.default)('https://slack.com/api/oauth.v2.access', {
            method: 'POST',
            headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
            body: refreshParams,
        });
        const refreshData = await response.json();
        if (!refreshData.ok) {
            firebase_functions_1.logger.error(`Failed to refresh Slack token for team ${teamId}:`, refreshData.error);
            // This error often means the refresh token is also invalid, requiring re-authentication.
            if (refreshData.error === 'invalid_refresh_token') {
                await installationRef.delete(); // Clean up invalid installation
                throw new https_1.HttpsError("permission-denied", "Slack connection has expired. Please reconnect from settings.");
            }
            throw new https_1.HttpsError("internal", `Failed to refresh Slack token: ${refreshData.error}`);
        }
        // Update Firestore with the new token data
        const newInstallationData = Object.assign(Object.assign({}, installationData), { accessToken: refreshData.access_token, refreshToken: refreshData.refresh_token, expiresAt: Date.now() + (refreshData.expires_in * 1000) });
        await installationRef.set(newInstallationData, { merge: true });
        firebase_functions_1.logger.info(`Successfully refreshed Slack token for team ${teamId}.`);
        return newInstallationData.accessToken;
    }
    return installationData.accessToken;
};
// 1. Function to get the Slack authorization URL (Callable)
exports.getSlackAuthUrl = (0, https_1.onCall)({ secrets: ["SLACK_CLIENT_ID"], cors: true }, async (req) => {
    if (!req.auth) {
        throw new https_1.HttpsError("unauthenticated", "The function must be called while authenticated.");
    }
    const userId = req.auth.uid;
    const clientOrigin = req.data.origin;
    if (!clientOrigin) {
        throw new https_1.HttpsError("invalid-argument", "The client origin must be provided to construct the callback URL.");
    }
    const callbackUrl = `${clientOrigin}/auth/slack/callback`;
    const state = Buffer.from(JSON.stringify({ userId, origin: clientOrigin })).toString('base64');
    if (!process.env.SLACK_CLIENT_ID) {
        firebase_functions_1.logger.error("SLACK_CLIENT_ID environment variable not set.");
        throw new https_1.HttpsError("internal", "Server configuration error (missing client ID).");
    }
    const params = new URLSearchParams({
        client_id: process.env.SLACK_CLIENT_ID,
        scope: ['chat:write', 'im:write', 'users:read', 'users:read.email', 'chat:write.public', 'channels:read'].join(','),
        user_scope: '',
        redirect_uri: callbackUrl,
        state: state,
    });
    const authUrl = `https://slack.com/oauth/v2/authorize?${params.toString()}`;
    return { authUrl };
});
// 2. Handle the OAuth callback from Slack (Callable)
exports.slackOauthCallback = (0, https_1.onCall)({ secrets: ["SLACK_CLIENT_ID", "SLACK_CLIENT_SECRET"], cors: true }, async (request) => {
    var _a, _b;
    const { code, origin } = request.data;
    if (!request.auth) {
        throw new https_1.HttpsError("unauthenticated", "The function must be called while authenticated.");
    }
    const userId = request.auth.uid;
    if (!origin) {
        throw new https_1.HttpsError("invalid-argument", "The client origin must be provided to construct the callback URL.");
    }
    const callbackUrl = `${origin}/auth/slack/callback`;
    if (!code || typeof code !== 'string') {
        throw new https_1.HttpsError("invalid-argument", "Missing 'code' parameter.");
    }
    if (!process.env.SLACK_CLIENT_ID || !process.env.SLACK_CLIENT_SECRET) {
        firebase_functions_1.logger.error("Slack Client ID or Secret is not configured.");
        throw new https_1.HttpsError("internal", "Server configuration error.");
    }
    const body = new URLSearchParams({
        client_id: process.env.SLACK_CLIENT_ID,
        client_secret: process.env.SLACK_CLIENT_SECRET,
        code: code,
        redirect_uri: callbackUrl,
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
            throw new https_1.HttpsError("internal", `Failed to exchange code: ${data.error}`);
        }
        const teamId = (_a = data.team) === null || _a === void 0 ? void 0 : _a.id;
        if (!teamId) {
            throw new https_1.HttpsError("internal", "No Team ID returned from Slack.");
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
        const installationRef = db.collection('slackInstallations').doc(teamId);
        const userRef = db.collection('users').doc(userId);
        const batch = db.batch();
        batch.set(installationRef, installationData, { merge: true });
        batch.update(userRef, { slackTeamId: teamId });
        await batch.commit();
        firebase_functions_1.logger.info(`Successfully installed and associated Slack app for team: ${teamId} with user: ${userId}`);
        return { status: "success" };
    }
    catch (error) {
        firebase_functions_1.logger.error("Error during Slack OAuth callback:", error);
        if (error instanceof https_1.HttpsError)
            throw error;
        throw new https_1.HttpsError("internal", "An unexpected error occurred during Slack authentication.");
    }
});
// 3. Function to revoke Slack tokens
exports.slackRevokeTokens = (0, https_1.onCall)({ secrets: ["SLACK_CLIENT_SECRET"], cors: true }, async (req) => {
    var _a;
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
        const userDoc = await userRef.get();
        if (((_a = userDoc.data()) === null || _a === void 0 ? void 0 : _a.slackTeamId) === teamId) {
            await userRef.update({ slackTeamId: admin.firestore.FieldValue.delete() });
        }
        // The installation document in `slackInstallations` is left intact in case other users from the same workspace are using the app.
        // A more complex cleanup (e.g., with cron jobs) could remove unused installations later.
        // For now, simply unlinking the user is the main goal.
        firebase_functions_1.logger.info(`Successfully disassociated Slack for user: ${userId}`);
        return { success: true };
    }
    catch (error) {
        firebase_functions_1.logger.error(`Error revoking tokens for user ${userId}:`, error);
        throw new https_1.HttpsError("internal", "Could not revoke Slack tokens.");
    }
});
// 4. Function to fetch Slack channels
exports.fetchSlackChannels = (0, https_1.onCall)({ secrets: ["SLACK_CLIENT_ID", "SLACK_CLIENT_SECRET"], cors: true }, async (request) => {
    if (!request.auth) {
        throw new https_1.HttpsError("unauthenticated", "The function must be called while authenticated.");
    }
    const userId = request.auth.uid;
    try {
        const userDoc = await db.collection('users').doc(userId).get();
        if (!userDoc.exists) {
            throw new https_1.HttpsError("not-found", "User profile not found.");
        }
        const userData = userDoc.data();
        const teamId = userData === null || userData === void 0 ? void 0 : userData.slackTeamId;
        if (!teamId) {
            throw new https_1.HttpsError("failed-precondition", "User is not connected to a Slack team.");
        }
        const accessToken = await getValidSlackToken(teamId);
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
// Helper function to format tasks into Slack's Block Kit format
const formatTasksToSlackBlocks = (tasks, sourceTitle, customMessage) => {
    const blocks = [];
    if (customMessage) {
        blocks.push({ type: 'section', text: { type: 'mrkdwn', text: customMessage } });
    }
    blocks.push({ type: 'header', text: { type: 'plain_text', text: `Action Items from: ${sourceTitle}`, emoji: true } });
    blocks.push({ type: 'divider' });
    const generateTaskBlocks = (taskList, level = 0) => {
        taskList.forEach(task => {
            var _a;
            const indent = ' '.repeat(level * 4);
            let taskText = `${indent}• *${task.title}*`;
            const details = [];
            if (task.priority && task.priority !== 'medium') {
                details.push(`_Priority: ${task.priority}_`);
            }
            if ((_a = task.assignee) === null || _a === void 0 ? void 0 : _a.name) {
                details.push(`_Assignee: ${task.assignee.name}_`);
            }
            if (task.dueAt) {
                const date = new Date(task.dueAt);
                if (!isNaN(date.getTime())) {
                    details.push(`_Due: ${date.toLocaleDateString()}_`);
                }
            }
            if (details.length > 0) {
                taskText += `\n>${details.join(' | ')}`;
            }
            blocks.push({ type: 'section', text: { type: 'mrkdwn', text: taskText } });
            // Add description and AI content in a context block for better readability
            const contextElements = [];
            if (task.description) {
                contextElements.push({ type: 'mrkdwn', text: `*Description:*\n${task.description}` });
            }
            if (task.researchBrief) {
                contextElements.push({ type: 'mrkdwn', text: `*✨ AI Research Brief:*\n${task.researchBrief}` });
            }
            if (task.aiAssistanceText) {
                contextElements.push({ type: 'mrkdwn', text: `*✨ AI Assistance:*\n${task.aiAssistanceText}` });
            }
            if (contextElements.length > 0) {
                blocks.push({ type: 'context', elements: contextElements });
            }
            if (task.subtasks) {
                generateTaskBlocks(task.subtasks, level + 1);
            }
        });
    };
    generateTaskBlocks(tasks);
    blocks.push({ type: 'divider' });
    blocks.push({ type: 'context', elements: [{ type: 'mrkdwn', text: `Shared from *TaskWiseAI*` }] });
    // Slack has a limit of 50 blocks per message
    return blocks.slice(0, 50);
};
// 5. Function to share tasks to Slack
exports.shareTasksToSlack = (0, https_1.onCall)({ secrets: ["SLACK_CLIENT_ID", "SLACK_CLIENT_SECRET"], cors: true }, async (request) => {
    var _a;
    if (!request.auth) {
        throw new https_1.HttpsError("unauthenticated", "User must be authenticated to share tasks.");
    }
    const userId = request.auth.uid;
    const { tasks, channelId, customMessage, sourceTitle } = request.data;
    if (!tasks || !channelId || !sourceTitle) {
        throw new https_1.HttpsError("invalid-argument", "Missing required data: tasks, channelId, sourceTitle.");
    }
    try {
        const userDoc = await db.collection('users').doc(userId).get();
        if (!userDoc.exists) {
            throw new https_1.HttpsError("not-found", "User profile not found.");
        }
        const teamId = (_a = userDoc.data()) === null || _a === void 0 ? void 0 : _a.slackTeamId;
        if (!teamId) {
            throw new https_1.HttpsError("failed-precondition", "User is not connected to a Slack team.");
        }
        const accessToken = await getValidSlackToken(teamId);
        const blocks = formatTasksToSlackBlocks(tasks, sourceTitle, customMessage);
        const response = await (0, node_fetch_1.default)('https://slack.com/api/chat.postMessage', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json; charset=utf-8', 'Authorization': `Bearer ${accessToken}` },
            body: JSON.stringify({ channel: channelId, blocks, text: `Action Items from: ${sourceTitle}` }),
        });
        const result = await response.json();
        if (!result.ok) {
            firebase_functions_1.logger.error('Slack API Error posting message:', result.error, 'Blocks sent:', JSON.stringify(blocks, null, 2));
            throw new https_1.HttpsError("internal", `Failed to post to Slack: ${result.error}`);
        }
        return { success: true, message: "Tasks successfully posted to Slack." };
    }
    catch (error) {
        firebase_functions_1.logger.error('Error in shareTasksToSlack function:', error);
        if (error instanceof https_1.HttpsError) {
            throw error;
        }
        throw new https_1.HttpsError("internal", "An unexpected error occurred while sharing to Slack.");
    }
});
//# sourceMappingURL=slack.js.map