// src/functions/index.ts
import * as admin from "firebase-admin";

// Initialize Firebase Admin SDK if not already initialized
if (admin.apps.length === 0) {
  admin.initializeApp();
}

// Export functions from their own files
export * from "./generalWebhook";
export * from "./generateWebhookToken";
export * from "./slack";
