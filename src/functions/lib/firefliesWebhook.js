"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.firefliesWebhook = void 0;
// src/functions/firefliesWebhook.ts
const https_1 = require("firebase-functions/v2/https");
const firebase_functions_1 = require("firebase-functions");
// We will re-add db and types when we implement the full logic
// import { db } from './admin'; 
// import type { ExtractedTaskSchema } from '../types/chat';
exports.firefliesWebhook = (0, https_1.onRequest)(async (req, res) => {
    firebase_functions_1.logger.info('Fireflies webhook received a request.');
    const payload = req.body;
    firebase_functions_1.logger.info('Received payload:', { payload: JSON.stringify(payload, null, 2) });
    if (payload && payload.id) {
        const title = payload.title || 'New Meeting';
        const transcriptText = payload.transcript || 'No transcript text available.';
        firebase_functions_1.logger.info(`Processing meeting: "${title}"`);
        firebase_functions_1.logger.info(`Transcript snippet: ${transcriptText.substring(0, 100)}...`);
        // Future steps:
        // 1. Find the user associated with this webhook.
        // 2. Call a Genkit flow to process the transcript.
        // 3. Create a new "Plan" in the user's workspace.
    }
    res.status(200).send('Webhook received successfully.');
});
//# sourceMappingURL=firefliesWebhook.js.map