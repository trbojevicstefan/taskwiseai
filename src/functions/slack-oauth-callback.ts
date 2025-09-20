/**
 * @fileOverview Handles the OAuth callback from Slack.
 * Exchanges the temporary code for an access token and stores it.
 */

import { onRequest } from "firebase-functions/v2/https";
import * as logger from "firebase-functions/logger";
import * as admin from "firebase-admin";
import { URLSearchParams } from "url";
import fetch from "node-fetch";

if (admin.apps.length === 0) {
  admin.initializeApp();
}
const db = admin.firestore();

export const slackOAuthCallback = onRequest({ region: "us-central1" }, async (req, res) => {
    const code = req.query.code as string;
    const state = req.query.state as string; // This should be the user's UID

    if (req.query.error) {
        logger.error("Slack OAuth Error:", req.query.error);
        res.status(400).send(`An error occurred with Slack authentication: ${req.query.error}`);
        return;
    }

    if (!code || !state) {
        res.status(400).send("Missing code or state parameter from Slack.");
        return;
    }

    const userId = state; // The state is our user's UID
    const slackClientId = process.env.SLACK_CLIENT_ID;
    const slackClientSecret = process.env.SLACK_CLIENT_SECRET;
    const redirectUri = `https://us-central1-${process.env.GCLOUD_PROJECT}.cloudfunctions.net/slackOAuthCallback`;

    if (!slackClientId || !slackClientSecret) {
        logger.error("Slack environment variables not set.");
        res.status(500).send("Internal Server Error: Slack integration is not configured.");
        return;
    }

    const params = new URLSearchParams();
    params.append('code', code);
    params.append('client_id', slackClientId);
    params.append('client_secret', slackClientSecret);
    params.append('redirect_uri', redirectUri);

    try {
        const response = await fetch('https://slack.com/api/oauth.v2.access', {
            method: 'POST',
            body: params,
            headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
        });

        const data = await response.json() as any;

        if (!data.ok) {
            logger.error("Slack OAuth failed:", data.error);
            throw new Error(data.error);
        }

        const accessToken = data.access_token;
        if (!accessToken) {
            throw new Error("Access token not found in Slack's response.");
        }
        
        // Store the token securely in Firestore
        const integrationsRef = db.collection(`users/${userId}/integrations`).doc('slack');
        await integrationsRef.set({
            accessToken,
            lastUpdated: admin.firestore.FieldValue.serverTimestamp(),
        }, { merge: true });

        logger.info(`Successfully stored Slack token for user: ${userId}`);

        // Redirect user back to the settings page
        const appUrl = `https://app.taskwise.ai/settings`;
        res.redirect(`${appUrl}?slack_success=true`);

    } catch (error) {
        logger.error("Error during Slack OAuth callback:", error);
        res.status(500).send("An internal error occurred during Slack authentication.");
    }
});
