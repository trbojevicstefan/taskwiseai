// functions/src/trelloOAuth.ts
import { HttpsError, onCall, onRequest } from "firebase-functions/v2/https";
import { logger } from "firebase-functions";
import { admin, db } from "./admin"; // Use centralized admin
import * as OAuth from "oauth";

// Helper to check for required Trello OAuth configuration from environment variables
function getTrelloOAuthConfig() {
  const consumerKey = process.env.TRELLO_CONSUMER_KEY;
  const consumerSecret = process.env.TRELLO_CONSUMER_SECRET;

  if (!consumerKey || !consumerSecret) {
    logger.error("Trello configuration (TRELLO_CONSUMER_KEY or TRELLO_CONSUMER_SECRET) is missing in function environment variables.");
    throw new HttpsError("failed-precondition", "Trello integration is not configured correctly on the server.");
  }

  return { consumerKey, consumerSecret };
}


export const getRequestToken = onCall(async (request) => {
  if (!request.auth) {
    throw new HttpsError("unauthenticated", "The function must be called while authenticated.");
  }
  const { consumerKey, consumerSecret } = getTrelloOAuthConfig();
  const userId = request.auth.uid;

  const callbackUrl = `https://us-central1-taskwiseai-v0.cloudfunctions.net/trello-callback?uid=${userId}`;

  const oauth = new OAuth.OAuth(
    "https://trello.com/1/OAuthGetRequestToken",
    "https://trello.com/1/OAuthGetAccessToken",
    consumerKey,
    consumerSecret,
    "1.0A",
    callbackUrl,
    "HMAC-SHA1"
  );

  return new Promise((resolve, reject) => {
    oauth.getOAuthRequestToken((error, oauthToken, oauthTokenSecret) => {
      if (error) {
        logger.error("Error getting Trello request token:", error);
        reject(new HttpsError("internal", "Failed to get Trello request token."));
        return;
      }
      const tokenRef = db.collection("trello_request_tokens").doc(oauthToken);
      tokenRef.set({
        token_secret: oauthTokenSecret,
        uid: userId,
        created_at: admin.firestore.FieldValue.serverTimestamp(),
      });

      const authUrl = `https://trello.com/1/OAuthAuthorizeToken?oauth_token=${oauthToken}&name=TaskWiseAI&scope=read,write&expiration=never`;
      resolve({ authUrl });
    });
  });
});

export const trelloCallback = onRequest(async (req, res) => {
    const { oauth_token, oauth_verifier, uid } = req.query;
  
    if (!oauth_token || !oauth_verifier || !uid || typeof uid !== 'string') {
      res.status(400).send("Missing or invalid oauth_token, oauth_verifier, or uid query parameter.");
      return;
    }
  
    const { consumerKey, consumerSecret } = getTrelloOAuthConfig();
  
    const oauth = new OAuth.OAuth(
      "https://trello.com/1/OAuthGetRequestToken",
      "https://trello.com/1/OAuthGetAccessToken",
      consumerKey,
      consumerSecret,
      "1.0A",
      null, // Callback URL not needed here
      "HMAC-SHA1"
    );
  
    const tokenRef = db.collection("trello_request_tokens").doc(oauth_token as string);
    const tokenDoc = await tokenRef.get();
  
    if (!tokenDoc.exists) {
      res.status(404).send("Request token not found or expired.");
      return;
    }
  
    const { token_secret } = tokenDoc.data()!;
  
    oauth.getOAuthAccessToken(
      oauth_token as string,
      token_secret,
      oauth_verifier as string,
      async (error, accessToken, accessTokenSecret) => {
        if (error) {
          logger.error("Error getting Trello access token:", error);
          res.status(500).send("Failed to get Trello access token.");
          return;
        }
  
        const userIntegrationsRef = db.collection("users").doc(uid).collection("integrations").doc("trello");
        await userIntegrationsRef.set({
          accessToken: accessToken,
          tokenSecret: accessTokenSecret,
          lastUpdated: admin.firestore.FieldValue.serverTimestamp(),
        });
  
        await tokenRef.delete();
  
        // Redirect user back to the settings page in the app
        res.redirect(`https://app.taskwise.ai/settings?trello_success=true`);
      }
    );
  });

  // This is a placeholder as direct exchange is not part of OAuth 1.0a flow from client
  export const getAccessToken = onCall(async () => {
    throw new HttpsError("unimplemented", "This function is not used in Trello's OAuth 1.0a flow.");
  });
