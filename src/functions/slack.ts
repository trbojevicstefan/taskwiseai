import { onCall, onRequest, HttpsError } from "firebase-functions/v2/https";
import { setGlobalOptions } from "firebase-functions/v2/options";
import { logger } from "firebase-functions";
import * as admin from "firebase-admin";
import fetch from "node-fetch";

// Ensure Firebase Admin is initialized
if (admin.apps.length === 0) {
  admin.initializeApp();
}
const db = admin.firestore();

// Set the region for all functions in this file
setGlobalOptions({ region: "us-central1" });

const SLACK_CALLBACK_FUNCTION_URL = `https://us-central1-taskwiseai-v0.cloudfunctions.net/slackOauthCallback`;

// 1. Function to get the Slack authorization URL (Callable)
export const getSlackAuthUrl = onCall({ secrets: ["SLACK_CLIENT_ID"], cors: true }, async (req) => {
  if (!req.auth) {
    throw new HttpsError("unauthenticated", "The function must be called while authenticated.");
  }
  const userId = req.auth.uid;
  const clientOrigin = req.data.origin || 'https://taskwiseai-v0.web.app';

  // Encode user ID and origin in the state parameter
  const state = Buffer.from(JSON.stringify({ userId, origin: clientOrigin })).toString('base64');
  
  if (!process.env.SLACK_CLIENT_ID) {
    logger.error("SLACK_CLIENT_ID environment variable not set.");
    throw new HttpsError("internal", "Server configuration error (missing client ID).");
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
export const slackOauthCallback = onRequest({ secrets: ["SLACK_CLIENT_ID", "SLACK_CLIENT_SECRET"], invoker: "public" }, async (req, res) => {
  const { code, state } = req.query;

  let clientOrigin = 'https://taskwiseai-v0.web.app';
  let userId: string | null = null;

  if (typeof state === 'string') {
      try {
          const decodedState = JSON.parse(Buffer.from(state, 'base64').toString('utf8'));
          clientOrigin = decodedState.origin || clientOrigin;
          userId = decodedState.userId || null;
      } catch (e) {
          logger.warn("Invalid or malformed state parameter received:", state);
      }
  }

  if (!userId) {
    logger.error("OAuth callback is missing user context in state parameter.");
    res.redirect(`${clientOrigin}/settings?error=slack_missing_context`);
    return;
  }

  if (!code || typeof code !== 'string') {
    res.redirect(`${clientOrigin}/settings?error=slack_missing_code`);
    return;
  }
  if (!process.env.SLACK_CLIENT_ID || !process.env.SLACK_CLIENT_SECRET) {
      logger.error("Slack Client ID or Secret is not configured.");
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
    const response = await fetch('https://slack.com/api/oauth.v2.access', {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body
    });
    const data: any = await response.json();

    if (!data.ok) {
      logger.error("Slack OAuth Error:", data.error);
      res.redirect(`${clientOrigin}/settings?error=slack_oauth_failed&message=${data.error}`);
      return;
    }

    const teamId = data.team?.id;
    if (!teamId) {
      res.redirect(`${clientOrigin}/settings?error=slack_no_team_id`);
      return;
    }
    
    const installationData = {
      teamId: teamId,
      teamName: data.team?.name,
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

    logger.info(`Successfully installed and associated Slack app for team: ${teamId} with user: ${userId}`);
    res.redirect(`${clientOrigin}/settings?slack_success=true`);
  } catch (error) {
    logger.error("Error during Slack OAuth callback:", error);
    res.redirect(`${clientOrigin}/settings?error=slack_callback_failed`);
  }
});

// 3. Function to revoke Slack tokens
export const slackRevokeTokens = onCall({ secrets: ["SLACK_CLIENT_SECRET"] }, async (req) => {
  const { teamId } = req.data;
  if (!req.auth) {
      throw new HttpsError("unauthenticated", "User must be authenticated to revoke tokens.");
  }
  if (!teamId) {
    throw new HttpsError("invalid-argument", "The function must be called with a 'teamId'.");
  }

  const userId = req.auth.uid;
  const userRef = db.collection('users').doc(userId);

  try {
    const batch = db.batch();
    batch.update(userRef, { slackTeamId: admin.firestore.FieldValue.delete() });
    await batch.commit();

    logger.info(`Successfully disassociated Slack for user: ${userId}`);
    return { success: true };
  } catch (error) {
    logger.error(`Error revoking tokens for user ${userId}:`, error);
    throw new HttpsError("internal", "Could not revoke Slack tokens.");
  }
});


// 4. NEW: Function to fetch Slack channels
export const fetchSlackChannels = onCall(async (request) => {
    if (!request.auth) {
      throw new HttpsError("unauthenticated", "The function must be called while authenticated.");
    }
  
    const userId = request.auth.uid;
  
    try {
      // Get user's profile to find their slackTeamId
      const userDoc = await db.collection('users').doc(userId).get();
      if (!userDoc.exists) {
        throw new HttpsError("not-found", "User profile not found.");
      }
      const userData = userDoc.data();
      const teamId = userData?.slackTeamId;
  
      if (!teamId) {
        throw new HttpsError("failed-precondition", "User is not connected to a Slack team.");
      }
  
      // Get the installation object for that team
      const installationDoc = await db.collection('slackInstallations').doc(teamId).get();
      if (!installationDoc.exists) {
        throw new HttpsError("not-found", "Slack installation data not found for this team.");
      }
      const installationData = installationDoc.data();
      const accessToken = installationData?.accessToken;
  
      if (!accessToken) {
        throw new HttpsError("failed-precondition", "Missing Slack access token for this team.");
      }
  
      // Call Slack API to list channels
      const response = await fetch('https://slack.com/api/conversations.list?types=public_channel', {
        method: 'GET',
        headers: {
          'Authorization': `Bearer ${accessToken}`,
        },
      });
  
      const result: any = await response.json();
  
      if (!result.ok) {
        logger.error("Slack API error fetching channels:", result.error);
        throw new HttpsError("internal", `Slack API error: ${result.error}`);
      }
      
      const channels = result.channels
        .filter((c: any) => c.is_channel && !c.is_archived)
        .map((c: any) => ({
          id: c.id,
          name: c.name,
          is_private: c.is_private,
          is_member: c.is_member,
        }));
  
      return { channels };
  
    } catch (error: any) {
      logger.error('Error fetching Slack channels callable function:', error);
      if (error instanceof HttpsError) {
        throw error;
      }
      throw new HttpsError("internal", "An unexpected error occurred while fetching Slack channels.");
    }
});
