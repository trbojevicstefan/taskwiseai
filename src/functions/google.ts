
// src/functions/google.ts
import { onCall, onRequest, HttpsError } from "firebase-functions/v2/https";
import { logger } from "firebase-functions";
import * as admin from "firebase-admin";
import fetch from "node-fetch";

if (admin.apps.length === 0) {
  admin.initializeApp();
}
const db = admin.firestore();

const GOOGLE_TOKEN_URL = "https://oauth2.googleapis.com/token";
const GOOGLE_REVOKE_URL = "https://oauth2.googleapis.com/revoke";
const GOOGLE_TASKS_SCOPES = "https://www.googleapis.com/auth/tasks https://www.googleapis.com/auth/tasks.readonly";


export const getGoogleAuthUrl = onCall({ secrets: ["GOOGLEOAUTH_CLIENT_ID"], cors: true }, (request) => {
    if (!request.auth) {
        throw new HttpsError("unauthenticated", "The function must be called while authenticated.");
    }
    const userId = request.auth.uid;
    const clientOrigin = request.data.origin || 'https://taskwiseai-v0.web.app';
    
    // This is the static, authorized Redirect URI for the production Cloud Function.
    const callbackUrl = "https://us-central1-taskwiseai-v0.cloudfunctions.net/googleAuthCallback";
    
    const state = Buffer.from(JSON.stringify({ userId, origin: clientOrigin })).toString('base64');
    
    const googleClientId = process.env.GOOGLEOAUTH_CLIENT_ID;
    if (!googleClientId) {
        logger.error("Google Client ID is not configured.");
        throw new HttpsError("internal", "Server configuration error.");
    }

    const params = new URLSearchParams({
        client_id: googleClientId,
        redirect_uri: callbackUrl,
        response_type: 'code',
        scope: GOOGLE_TASKS_SCOPES,
        access_type: 'offline',
        prompt: 'consent',
        state: state,
    });
    
    const authUrl = `https://accounts.google.com/o/oauth2/v2/auth?${params.toString()}`;
    return { authUrl };
});


export const googleAuthCallback = onRequest({ secrets: ["GOOGLEOAUTH_CLIENT_ID", "GOOGLEOAUTH_CLIENT_SECRET"], cors: true }, async (req, res) => {
    // Handle CORS preflight requests
    if (req.method === 'OPTIONS') {
        res.status(204).send('');
        return;
    }

    if (req.method !== 'GET') {
        res.status(405).send('Method Not Allowed');
        return;
    }

    const { code, state } = req.query;
    
    if (!state || typeof state !== 'string') {
        return res.status(400).send("Invalid 'state' parameter.");
    }
    
    let decodedState: { userId: string; origin: string; };
    try {
        decodedState = JSON.parse(Buffer.from(state, 'base64').toString('utf8'));
    } catch (error) {
        logger.error("Failed to decode state:", error);
        return res.status(400).send("Invalid state parameter format.");
    }

    const { userId, origin } = decodedState;
    const finalRedirectUrl = `${origin}/settings`;


    if (!code || typeof code !== 'string') {
        logger.error("Missing or invalid 'code' in query.");
        res.redirect(`${finalRedirectUrl}?error=google_auth_failed&message=Missing_authorization_code`);
        return;
    }

    const callbackUrl = "https://us-central1-taskwiseai-v0.cloudfunctions.net/googleAuthCallback";
    const clientId = process.env.GOOGLEOAUTH_CLIENT_ID;
    const clientSecret = process.env.GOOGLEOAUTH_CLIENT_SECRET;

    if (!clientId || !clientSecret) {
        logger.error("Google OAuth client ID or secret is not configured.");
        res.redirect(`${finalRedirectUrl}?error=google_config_error&message=Server_configuration_error`);
        return;
    }

    const body = new URLSearchParams({
        client_id: clientId,
        client_secret: clientSecret,
        code: code,
        grant_type: "authorization_code",
        redirect_uri: callbackUrl,
    });

    try {
        const response = await fetch(GOOGLE_TOKEN_URL, {
            method: 'POST',
            headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
            body,
        });

        const tokens: any = await response.json();
        if (!response.ok || tokens.error) {
            logger.error("Error exchanging auth code for tokens:", tokens.error_description);
            throw new Error(tokens.error_description || 'Failed to exchange code');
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

        logger.info(`Successfully stored Google tokens for user ${userId}.`);
        res.send(`<script>window.close();</script>`);

    } catch (error: any) {
        logger.error("Exception in googleAuthCallback:", error);
        res.redirect(`${finalRedirectUrl}?error=google_callback_failed&message=${encodeURIComponent(error.message)}`);
    }
});


/**
 * Revokes Google user tokens.
 */
export const revokeGoogleUserTokens = onCall({ cors: true }, async (request) => {
    if (!request.auth) {
        throw new HttpsError("unauthenticated", "The function must be called while authenticated.");
    }
    const userId = request.auth.uid;
    const integrationRef = db.collection(`users/${userId}/integrations`).doc('googleTasks');
    const docSnap = await integrationRef.get();

    if (!docSnap.exists) {
        logger.info(`No Google tokens to revoke for user ${userId}.`);
        return { status: "success", message: "No active connection to disconnect." };
    }

    const { refreshToken } = docSnap.data() as any;

    if (refreshToken) {
        try {
            await fetch(`${GOOGLE_REVOKE_URL}?token=${refreshToken}`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/x-www-form-urlencoded' }
            });
            logger.info(`Successfully revoked Google refresh token for user ${userId}.`);
        } catch (error) {
            // Log the error but proceed with deleting our record anyway.
            logger.error(`Failed to revoke Google token for user ${userId}, but proceeding with deletion.`, error);
        }
    }

    await integrationRef.delete();
    return { status: "success", message: "Successfully disconnected from Google." };
});


/**
 * Refreshes an expired Google access token using the stored refresh token.
 */
export const refreshGoogleAccessToken = onCall({ secrets: ["GOOGLEOAUTH_CLIENT_ID", "GOOGLEOAUTH_CLIENT_SECRET"], cors: true }, async (request) => {
    if (!request.auth) {
        throw new HttpsError("unauthenticated", "The function must be called while authenticated.");
    }

    const userId = request.auth.uid;
    const integrationRef = db.collection(`users/${userId}/integrations`).doc('googleTasks');
    const docSnap = await integrationRef.get();

    if (!docSnap.exists || !docSnap.data()?.refreshToken) {
        throw new HttpsError("failed-precondition", "No refresh token available. Please re-authenticate.");
    }

    const { refreshToken } = docSnap.data() as any;
    const clientId = process.env.GOOGLEOAUTH_CLIENT_ID;
    const clientSecret = process.env.GOOGLEOAUTH_CLIENT_SECRET;

    const body = new URLSearchParams({
        client_id: clientId!,
        client_secret: clientSecret!,
        refresh_token: refreshToken,
        grant_type: 'refresh_token',
    });

    try {
        const response = await fetch(GOOGLE_TOKEN_URL, {
            method: 'POST',
            headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
            body,
        });

        const tokens: any = await response.json();

        if (!response.ok || tokens.error) {
            logger.error("Error refreshing access token:", tokens.error_description);
            // If refresh fails, it might be revoked. Clean up.
            await integrationRef.delete();
            throw new HttpsError("permission-denied", "Failed to refresh token. Please re-authenticate.");
        }

        await integrationRef.update({
            accessToken: tokens.access_token,
            expiryDate: admin.firestore.Timestamp.fromMillis(Date.now() + tokens.expires_in * 1000),
            lastUpdated: admin.firestore.FieldValue.serverTimestamp(),
        });

        logger.info(`Successfully refreshed Google access token for user ${userId}.`);
        return { status: "success", message: "Token refreshed." };

    } catch (error: any) {
        logger.error("Exception in refreshGoogleAccessToken:", error);
        if (error instanceof HttpsError) {
          throw error;
        }
        throw new HttpsError("internal", "An unexpected error occurred while refreshing the token.");
    }
});


