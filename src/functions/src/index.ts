// functions/src/index.ts
import { HttpsError, onCall, onRequest } from "firebase-functions/v2/https";
import { logger } from "firebase-functions";
import { admin, db } from "./admin"; // Use centralized admin
import fetch from "node-fetch";
import { addPlanningSessionToFirestore } from "./firestore-helpers";

// Import Trello OAuth functions
import { getRequestToken, getAccessToken, trelloCallback } from "./trelloOAuth";

// admin.initializeApp() is now handled in admin.ts

// Export Trello OAuth functions
export const trello = {
    getRequestToken,
    getAccessToken,
    callback: trelloCallback,
};

// Helper to safely get error messages
function getErrorMessage(error: unknown): string {
  if (error instanceof Error) return error.message;
  if (typeof error === "string") return error;
  if (error && typeof error === "object" && "message" in error && typeof error.message === "string") return error.message;
  return "An unknown error occurred";
}

// Helper to get environment variables for OAuth
function getOAuthConfig() {
  const clientId = process.env.GOOGLEOAUTH_CLIENT_ID;
  const clientSecret = process.env.GOOGLEOAUTH_CLIENT_SECRET;

  if (!clientId || !clientSecret) {
    logger.error("Google OAuth configuration (GOOGLEOAUTH_CLIENT_ID or GOOGLEOAUTH_CLIENT_SECRET) is missing in function environment variables.");
    throw new HttpsError(
      "failed-precondition",
      "Google OAuth is not configured correctly on the server."
    );
  }
  return { clientId, clientSecret };
}


export const exchangeAuthCodeForGoogleTokens = onCall(async (request) => {
  logger.info("exchangeAuthCodeForGoogleTokens invoked with data:", request.data);
  if (!request.auth) {
    throw new HttpsError("unauthenticated", "The function must be called while authenticated.");
  }
  if (!request.data.code) {
    throw new HttpsError("invalid-argument", "The function must be called with an authorization code.");
  }
  if (!request.data.redirectUri) {
    throw new HttpsError("invalid-argument", "The function must be called with a redirect URI.");
  }


  const { clientId, clientSecret } = getOAuthConfig();
  const code = request.data.code;
  const redirectUri = request.data.redirectUri;
  const userId = request.auth.uid;
  
  try {
    logger.info(`Exchanging auth code for user ${userId}. ClientID: ${clientId}, RedirectURI: ${redirectUri}`);

    const tokenResponse = await fetch("https://oauth2.googleapis.com/token", {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({
        code: code,
        client_id: clientId,
        client_secret: clientSecret,
        redirect_uri: redirectUri,
        grant_type: "authorization_code",
      }),
    });

    if (!tokenResponse.ok) {
      const errorBody = await tokenResponse.json() as any;
      logger.error("Google token exchange failed:", tokenResponse.status, errorBody);
      throw new HttpsError("internal", `Google token exchange failed: ${errorBody.error_description || tokenResponse.statusText}`);
    }

    const tokens = await tokenResponse.json() as any;
    logger.info("Tokens received from Google for user:", userId, { hasRefreshToken: !!tokens.refresh_token });


    const expiryDate = admin.firestore.Timestamp.fromMillis(Date.now() + (tokens.expires_in * 1000));
    const tokenDataToStore = {
      accessToken: tokens.access_token,
      refreshToken: tokens.refresh_token,
      expiryDate: expiryDate,
      scope: tokens.scope,
      tokenType: tokens.token_type,
      lastUpdated: admin.firestore.FieldValue.serverTimestamp(),
      userId: userId,
    };

    const userIntegrationsRef = db.collection("users").doc(userId).collection("integrations").doc("googleTasks");
    await userIntegrationsRef.set(tokenDataToStore, { merge: true });
    logger.info("Successfully stored Google tokens for user:", userId);

    return { status: "success", message: "Google tokens stored successfully." };
  } catch (error) {
    const errorMessage = getErrorMessage(error);
    logger.error("Error in exchangeAuthCodeForGoogleTokens for user", userId, ":", error);
    if (error instanceof HttpsError) {
      throw error;
    }
    throw new HttpsError("internal", `Server error during token exchange: ${errorMessage}`);
  }
});

export const refreshGoogleAccessToken = onCall(async (request) => {
  logger.info("refreshGoogleAccessToken invoked.");
  if (!request.auth) {
    throw new HttpsError("unauthenticated", "The function must be called while authenticated.");
  }
  const userId = request.auth.uid;
  const { clientId, clientSecret } = getOAuthConfig();
  
  try {
    const userIntegrationsRef = db.collection("users").doc(userId).collection("integrations").doc("googleTasks");
    const tokenDoc = await userIntegrationsRef.get();

    if (!tokenDoc.exists) {
      throw new HttpsError("not-found", "No Google tokens found for this user to refresh.");
    }

    const storedTokenData = tokenDoc.data();
    if (!storedTokenData?.refreshToken) {
      throw new HttpsError("failed-precondition", "No refresh token available. User may need to re-authenticate.");
    }

    logger.info(`Refreshing Google access token for user ${userId}.`);
    const refreshResponse = await fetch("https://oauth2.googleapis.com/token", {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({
        client_id: clientId,
        client_secret: clientSecret,
        refresh_token: storedTokenData.refreshToken,
        grant_type: "refresh_token",
      }),
    });

    if (!refreshResponse.ok) {
      const errorBody = await refreshResponse.json() as any;
      logger.error("Google token refresh failed:", refreshResponse.status, errorBody);
      if (errorBody.error === "invalid_grant") {
        await userIntegrationsRef.delete();
        logger.info("Deleted invalid Google tokens for user:", userId);
        throw new HttpsError("permission-denied", "Refresh token invalid. Please re-authenticate with Google.");
      }
      throw new HttpsError("internal", `Google token refresh failed: ${errorBody.error_description || refreshResponse.statusText}`);
    }

    const newTokens = await refreshResponse.json() as any;
    const newExpiryDate = admin.firestore.Timestamp.fromMillis(Date.now() + (newTokens.expires_in * 1000));

    const updatedTokenData = {
      accessToken: newTokens.access_token,
      refreshToken: newTokens.refresh_token || storedTokenData.refreshToken,
      expiryDate: newExpiryDate,
      scope: newTokens.scope || storedTokenData.scope,
      lastUpdated: admin.firestore.FieldValue.serverTimestamp(),
    };

    await userIntegrationsRef.set(updatedTokenData, { merge: true });
    logger.info("Successfully refreshed and stored new Google access token for user:", userId);

    return { status: "success", message: "Access token refreshed successfully." };
  } catch (error) {
    const errorMessage = getErrorMessage(error);
    logger.error("Error in refreshGoogleAccessToken for user", userId, ":", error);
    if (error instanceof HttpsError) {
      throw error;
    }
    throw new HttpsError("internal", `Server error during token refresh: ${errorMessage}`);
  }
});


export const revokeGoogleUserTokens = onCall(async (request) => {
  logger.info("revokeGoogleUserTokens invoked.");
  if (!request.auth) {
    throw new HttpsError("unauthenticated", "The function must be called while authenticated.");
  }
  const userId = request.auth.uid;

  try {
    const userIntegrationsRef = db.collection("users").doc(userId).collection("integrations").doc("googleTasks");
    const tokenDoc = await userIntegrationsRef.get();

    if (!tokenDoc.exists || !tokenDoc.data()?.accessToken) {
      logger.info("No Google tokens found for user to revoke or already revoked:", userId);
      if (tokenDoc.exists) await userIntegrationsRef.delete();
      return { status: "success", message: "No active tokens to revoke or tokens already cleared." };
    }

    const accessTokenToRevoke = tokenDoc.data()?.accessToken;
    const refreshTokenToRevoke = tokenDoc.data()?.refreshToken;

    logger.info(`Attempting to revoke Google tokens for user ${userId}.`);

    if (accessTokenToRevoke) {
        const revokeAccessResponse = await fetch(`https://oauth2.googleapis.com/revoke?token=${accessTokenToRevoke}`, {
          method: "POST",
          headers: { "Content-Type": "application/x-www-form-urlencoded" },
        });
        if (revokeAccessResponse.ok) {
          logger.info("Access token successfully revoked for user:", userId);
        } else {
          const errorBody = await revokeAccessResponse.text();
          logger.warn("Could not revoke access token (this might be okay if already invalid):", revokeAccessResponse.status, errorBody);
        }
    }

    if (refreshTokenToRevoke) {
        const revokeRefreshResponse = await fetch(`https://oauth2.googleapis.com/revoke?token=${refreshTokenToRevoke}`, {
          method: "POST",
          headers: { "Content-Type": "application/x-www-form-urlencoded" },
        });
         if (revokeRefreshResponse.ok) {
          logger.info("Refresh token successfully revoked for user:", userId);
        } else {
          const errorBody = await revokeRefreshResponse.text();
          logger.warn("Could not revoke refresh token (this might be okay if already invalid):", revokeRefreshResponse.status, errorBody);
        }
    }

    await userIntegrationsRef.delete();
    logger.info("Successfully deleted Google tokens from Firestore for user:", userId);

    return { status: "success", message: "Google tokens revoked and cleared from storage." };
  } catch (error) {
    const errorMessage = getErrorMessage(error);
    logger.error("Error in revokeGoogleUserTokens for user", userId, ":", error);
    if (error instanceof HttpsError) {
      throw error;
    }
    throw new HttpsError("internal", `Server error during token revocation: ${errorMessage}`);
  }
});


export const firefliesWebhook = onRequest(async (req, res) => {
    if (req.method !== "POST") {
        res.status(405).send({ success: false, error: "Method Not Allowed" });
        return;
    }

    const token = req.query.token;
    if (typeof token !== "string" || !token) {
        res.status(401).send({ success: false, error: "Unauthorized: Missing or invalid token." });
        return;
    }

    try {
        const usersRef = db.collection("users");
        const q = usersRef.where("firefliesWebhookToken", "==", token).limit(1);
        const userSnapshot = await q.get();

        if (userSnapshot.empty) {
            logger.warn("Received webhook with invalid token:", token);
            res.status(401).send({ success: false, error: "Unauthorized: Invalid token." });
            return;
        }

        const userDoc = userSnapshot.docs[0];
        const userId = userDoc.id;
        const transcript = req.body.transcript;

        if (!transcript || typeof transcript !== "string") {
            logger.error("Invalid payload received from Fireflies for user:", userId, req.body);
            res.status(400).send({ success: false, error: "Bad Request: Missing or invalid 'transcript' field." });
            return;
        }

        const meetingTitle = req.body.title || `Fireflies Meeting Transcript - ${new Date().toLocaleDateString()}`;

        const newSessionId = await addPlanningSessionToFirestore(userId, {
            title: meetingTitle,
            inputText: transcript,
            extractedTasks: [],
            folderId: null,
        });

        logger.info(`Successfully created new planning session for user ${userId} from Fireflies webhook. Session ID: ${newSessionId}`);
        res.status(200).send({ success: true, message: "Planning session created.", sessionId: newSessionId });

    } catch (error) {
        const errorMessage = getErrorMessage(error);
        logger.error("Error in firefliesWebhook:", error);
        res.status(500).send({ success: false, error: `Internal Server Error: ${errorMessage}` });
    }
});
