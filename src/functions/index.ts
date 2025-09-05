/**
 * This file is the main entry point for your Cloud Functions.
 * It exports all the functions that will be deployed.
 */

// We are importing and re-exporting the functions from their individual files.
// This keeps our main index file clean and organized.

// Import and export the generalWebhook function
import { generalWebhook } from "./generalWebhook";
export { generalWebhook };

// Import and export the new generateWebhookToken function
import { generateWebhookToken } from "./generateWebhookToken";
export { generateWebhookToken };
