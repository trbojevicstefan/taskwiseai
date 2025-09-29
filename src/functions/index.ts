// src/functions/index.ts
import * as admin from "firebase-admin";

// Initialize Firebase Admin SDK if not already initialized
if (admin.apps.length === 0) {
  admin.initializeApp();
}

// Export functions from their own files
export { generalWebhook } from "./generalWebhook";
export { generateWebhookToken } from "./generateWebhookToken";
export { getSlackAuthUrl, slackOauthCallback, slackRevokeTokens, fetchSlackChannels, shareTasksToSlack } from "./slack";
export { getGoogleAuthUrl, googleAuthCallback, revokeGoogleUserTokens, refreshGoogleAccessToken } from "./google";
export { trelloGetRequestToken, trelloGetAccessToken, trelloRevokeToken } from "./trello";
