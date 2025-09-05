// src/functions/index.ts
import * as admin from 'firebase-admin';
import * as functions from 'firebase-functions';
import { v4 as uuidv4 } from 'uuid';

if (admin.apps.length === 0) {
  admin.initializeApp();
}
const db = admin.firestore();

// Callable function to generate a unique webhook token for a user.
export const generateWebhookToken = functions.https.onCall(async (data, context) => {
  // Check for authentication
  if (!context.auth) {
    throw new functions.https.HttpsError(
      'unauthenticated',
      'The function must be called while authenticated.'
    );
  }

  const userId = context.auth.uid;
  const newToken = uuidv4();

  try {
    const userRef = db.collection('users').doc(userId);
    await userRef.update({ firefliesWebhookToken: newToken });

    return { token: newToken };
  } catch (error) {
    console.error('Error generating and saving webhook token:', error);
    throw new functions.https.HttpsError(
      'internal',
      'Failed to generate and save the webhook token.'
    );
  }
});

// Exchange authorization code for Google API tokens
export const exchangeAuthCodeForGoogleTokens = functions.https.onCall(async (data, context) => {
     if (!context.auth) {
        throw new functions.https.HttpsError('unauthenticated', 'The function must be called while authenticated.');
    }

    const { code, redirectUri } = data;
    if (!code || !redirectUri) {
        throw new functions.https.HttpsError('invalid-argument', 'The function must be called with "code" and "redirectUri" arguments.');
    }
    
    const userId = context.auth.uid;
    
    try {
        const { OAuth2Client } = require('google-auth-library');
        const clientId = functions.config().googleoauth.client_id || process.env.GOOGLEOAUTH_CLIENT_ID;
        const clientSecret = functions.config().googleoauth.client_secret || process.env.GOOGLEOAUTH_CLIENT_SECRET;

        const client = new OAuth2Client(clientId, clientSecret, redirectUri);
        const { tokens } = await client.getToken(code);

        if (!tokens.access_token) {
            throw new functions.https.HttpsError('internal', 'Failed to retrieve access token from Google.');
        }

        const tokenData = {
            accessToken: tokens.access_token,
            refreshToken: tokens.refresh_token,
            scope: tokens.scope,
            tokenType: tokens.token_type,
            expiryDate: new Date(tokens.expiry_date!),
            lastUpdated: admin.firestore.FieldValue.serverTimestamp(),
        };

        await db.collection(`users/${userId}/integrations`).doc('googleTasks').set(tokenData);

        return { status: 'success', message: 'Successfully connected to Google Tasks.' };
    } catch (error) {
        console.error('Error exchanging auth code for tokens:', error);
        throw new functions.https.HttpsError('internal', 'An error occurred while connecting to Google.', (error as Error).message);
    }
});


// Trello Auth Functions
const TrelloOAuth = require('trello-oauth');
const trelloApiKey = functions.config().trello.key || process.env.TRELLO_API_KEY;
const trelloApiSecret = functions.config().trello.secret || process.env.TRELLO_API_SECRET;

export const trelloGetRequestToken = functions.https.onCall(async (data, context) => {
    if (!context.auth) {
        throw new functions.https.HttpsError('unauthenticated', 'The function must be called while authenticated.');
    }
    const appName = "TaskWiseAI";
    const callbackUrl = `https://us-central1-${process.env.GCLOUD_PROJECT}.cloudfunctions.net/trello-callback`;
    const oauth = new TrelloOAuth(trelloApiKey, trelloApiSecret, callbackUrl, appName);
    
    return new Promise((resolve, reject) => {
        oauth.getRequestToken((error: Error | null, token: string, tokenSecret: string) => {
            if (error) {
                console.error("Trello getRequestToken error:", error);
                reject(new functions.https.HttpsError('internal', 'Could not get Trello request token.'));
            } else {
                 db.collection(`users/${context.auth!.uid}/trelloAuth`).doc('request').set({ token, tokenSecret });
                 const authUrl = `https://trello.com/1/OAuthAuthorizeToken?oauth_token=${token}&scope=read,write&expiration=1day`;
                 resolve({ authUrl });
            }
        });
    });
});

export const trelloCallback = functions.https.onRequest(async (request, response) => {
    const oauth_token = request.query.oauth_token as string;
    const oauth_verifier = request.query.oauth_verifier as string;

    if (!oauth_token || !oauth_verifier) {
        response.status(400).send("Missing Trello auth tokens in callback.");
        return;
    }
    
    const userRequestRef = await db.collectionGroup('trelloAuth').where('token', '==', oauth_token).limit(1).get();
    if (userRequestRef.empty) {
        response.status(404).send("No matching Trello auth request found.");
        return;
    }
    const userId = userRequestRef.docs[0].ref.parent.parent!.id;
    const { token, tokenSecret } = userRequestRef.docs[0].data();

    const callbackUrl = `https://us-central1-${process.env.GCLOUD_PROJECT}.cloudfunctions.net/trello-callback`;
    const oauth = new TrelloOAuth(trelloApiKey, trelloApiSecret, callbackUrl, "TaskWiseAI");

    oauth.getAccessToken(token, tokenSecret, oauth_verifier, async (error: Error | null, accessToken: string, accessTokenSecret: string) => {
        if (error) {
            console.error('Trello getAccessToken error:', error);
            response.status(500).send("Error getting Trello access token.");
        } else {
            await db.collection(`users/${userId}/integrations`).doc('trello').set({
                accessToken,
                accessTokenSecret,
                lastUpdated: admin.firestore.FieldValue.serverTimestamp()
            });
            // Redirect user back to the settings page
            const appUrl = `https://${process.env.GCLOUD_PROJECT}.web.app/settings?trello_success=true`;
            response.redirect(appUrl);
        }
    });
});

// Revoke Google Tokens
export const revokeGoogleUserTokens = functions.https.onCall(async (data, context) => {
  if (!context.auth) {
    throw new functions.https.HttpsError('unauthenticated', 'The function must be called while authenticated.');
  }
  const userId = context.auth.uid;
  const tokenDoc = await db.collection(`users/${userId}/integrations`).doc('googleTasks').get();
  if (!tokenDoc.exists) {
      console.log("No Google tokens to revoke for user:", userId);
      return { status: 'success', message: 'No tokens found to revoke.' };
  }
  const refreshToken = tokenDoc.data()?.refreshToken;
  if (refreshToken) {
      try {
        const { OAuth2Client } = require('google-auth-library');
        const clientId = functions.config().googleoauth.client_id || process.env.GOOGLEOAUTH_CLIENT_ID;
        const clientSecret = functions.config().googleoauth.client_secret || process.env.GOOGLEOAUTH_CLIENT_SECRET;
        const client = new OAuth2Client(clientId, clientSecret);
        await client.revokeToken(refreshToken);
        console.log("Successfully revoked Google refresh token for user:", userId);
      } catch (error) {
          console.error("Error revoking Google token:", error);
          // Don't throw an error to the client, just log it. The token will be deleted anyway.
      }
  }
  await db.collection(`users/${userId}/integrations`).doc('googleTasks').delete();
  return { status: 'success', message: 'Successfully disconnected from Google.' };
});

// Refresh Google Token
export const refreshGoogleAccessToken = functions.https.onCall(async (data, context) => {
    if (!context.auth) {
        throw new functions.https.HttpsError('unauthenticated', 'The function must be called while authenticated.');
    }
    const userId = context.auth.uid;
    const tokenDocRef = db.collection(`users/${userId}/integrations`).doc('googleTasks');
    const tokenDoc = await tokenDocRef.get();

    if (!tokenDoc.exists || !tokenDoc.data()?.refreshToken) {
        throw new functions.https.HttpsError('not-found', 'No refresh token found for the user.');
    }

    const refreshToken = tokenDoc.data()!.refreshToken;
    try {
        const { OAuth2Client } = require('google-auth-library');
        const clientId = functions.config().googleoauth.client_id || process.env.GOOGLEOAUTH_CLIENT_ID;
        const clientSecret = functions.config().googleoauth.client_secret || process.env.GOOGLEOAUTH_CLIENT_SECRET;
        const client = new OAuth2Client(clientId, clientSecret);
        client.setCredentials({ refresh_token: refreshToken });

        const { credentials } = await client.refreshAccessToken();
        
        const newExpiryDate = new Date();
        newExpiryDate.setSeconds(newExpiryDate.getSeconds() + (credentials.expiry_date! - Date.now()) / 1000);

        const updatedTokenData = {
            accessToken: credentials.access_token,
            expiryDate: newExpiryDate,
            lastUpdated: admin.firestore.FieldValue.serverTimestamp(),
            scope: credentials.scope,
            tokenType: credentials.token_type,
        };

        await tokenDocRef.update(updatedTokenData);
        return { status: 'success', message: 'Token refreshed successfully.' };

    } catch (error: any) {
        console.error("Error refreshing Google access token:", error);
        // If refresh fails (e.g., token revoked by user externally), delete the stored token
        if (error.response && (error.response.status === 400 || error.response.status === 401)) {
            await tokenDocRef.delete();
            throw new functions.https.HttpsError('permission-denied', 'The refresh token is invalid. Please reconnect your Google account.');
        }
        throw new functions.https.HttpsError('internal', 'An error occurred while refreshing the token.');
    }
});
