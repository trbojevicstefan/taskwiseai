// src/functions/index.ts
import * as functions from "firebase-functions";
import * as admin from "firebase-admin";
import { v4 as uuidv4 } from "uuid";
import { onCall, onRequest } from "firebase-functions/v2/https";
import { setGlobalOptions } from "firebase-functions/v2/options";
import { logger } from "firebase-functions";
import fetch from "node-fetch";

// Set the region for all functions
setGlobalOptions({ region: "us-central1" });

// Initialize Firebase Admin SDK if not already initialized
if (admin.apps.length === 0) {
  admin.initializeApp();
}

const db = admin.firestore();

export const generateWebhookToken = onCall(async (req) => {
  const userId = req.auth?.uid;
  if (!userId) {
    logger.error("Unauthorized: No authorization token provided.");
    throw new functions.https.HttpsError("unauthenticated", "You must be logged in to generate a token.");
  }
  const newToken = uuidv4();
  try {
    const userRef = db.collection("users").doc(userId);
    await userRef.update({ firefliesWebhookToken: newToken });
    logger.info(`Generated new webhook token for user ${userId}.`);
    return { token: newToken };
  } catch (error) {
    logger.error(`Error generating token for user ${userId}:`, error);
    throw new functions.https.HttpsError("internal", "An error occurred while generating the token.", error);
  }
});

export const generalWebhook = onRequest({ cors: true }, async (req, res) => {
  // Logic from `src/functions/generalWebhook.ts` would be here
  // This is kept separate for clarity in the file structure but would be combined.
  res.status(501).send("Not Implemented in index.ts");
});

// --- Slack Integration Functions ---

// 1. Redirect to Slack for installation
export const slackOauthRedirect = onCall(async (req) => {
  const state = uuidv4(); // Generate a random state for CSRF protection
  // In a real app, you would store this state temporarily to validate it in the callback.
  // For example, in Firestore with a short TTL or in a session cookie.

  const params = new URLSearchParams({
    client_id: process.env.SLACK_CLIENT_ID!,
    scope: ['chat:write', 'im:write', 'users:read', 'users:read.email', 'chat:write.public'].join(' '),
    user_scope: '', // We want a workspace-level bot, not user-specific permissions
    redirect_uri: `https://us-central1-${process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID}.cloudfunctions.net/slackOauthCallback`,
    state: state,
  });

  const authUrl = `https://slack.com/oauth/v2/authorize?${params.toString()}`;
  return { authUrl };
});

// 2. Handle the OAuth callback from Slack
export const slackOauthCallback = onRequest({ secrets: ["SLACK_CLIENT_ID", "SLACK_CLIENT_SECRET"] }, async (req, res) => {
  const { code, state } = req.query;

  // TODO: Validate the 'state' parameter against the one you stored.
  if (!code || typeof code !== 'string') {
    res.status(400).send("Missing or invalid 'code' parameter.");
    return;
  }

  const body = new URLSearchParams({
    client_id: process.env.SLACK_CLIENT_ID!,
    client_secret: process.env.SLACK_CLIENT_SECRET!,
    code: code,
    redirect_uri: `https://us-central1-${process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID}.cloudfunctions.net/slackOauthCallback`,
    grant_type: 'authorization_code'
  });

  try {
    const response = await fetch('https://slack.com/api/oauth.v2.access', {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body
    });
    const data: any = await response.json();

    if (!data.ok) {
      logger.error("Slack OAuth Error:", data.error);
      res.redirect(`/settings?error=slack_oauth_failed&message=${data.error}`);
      return;
    }

    const teamId = data.team?.id;
    if (!teamId) {
      throw new Error("No Team ID returned from Slack.");
    }
    
    const installationData = {
      teamId: teamId,
      teamName: data.team?.name,
      botUserId: data.bot_user_id,
      accessToken: data.access_token,
      refreshToken: data.refresh_token,
      scope: data.scope,
      expiresAt: Date.now() + (data.expires_in * 1000),
    };

    await db.collection('slackInstallations').doc(teamId).set(installationData, { merge: true });

    logger.info(`Successfully installed Slack app for team: ${teamId} (${data.team?.name})`);
    res.redirect('/settings?slack_success=true');
  } catch (error) {
    logger.error("Error during Slack OAuth callback:", error);
    res.redirect('/settings?error=slack_callback_failed');
  }
});


// 3. Function to revoke Slack tokens
export const slackRevokeTokens = onCall(async (req) => {
    const { teamId } = req.data;
    if (!teamId) {
        throw new functions.https.HttpsError("invalid-argument", "The function must be called with a 'teamId'.");
    }

    try {
        await db.collection('slackInstallations').doc(teamId).delete();
        logger.info(`Successfully revoked and deleted Slack installation for team: ${teamId}`);
        return { success: true };
    } catch (error) {
        logger.error(`Error revoking tokens for team ${teamId}:`, error);
        throw new functions.https.HttpsError("internal", "Could not revoke Slack tokens.");
    }
});
