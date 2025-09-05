"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.firefliesWebhook = void 0;
// src/functions/firefliesWebhook.ts
const https_1 = require("firebase-functions/v2/https");
const firebase_functions_1 = require("firebase-functions");
// Helper to parse the raw transcript into a more usable format
// This is a placeholder; a more sophisticated parser would be needed for production.
const parseFirefliesSentences = (sentences) => {
    return sentences.map(s => s.text).join(' ');
};
exports.firefliesWebhook = (0, https_1.onRequest)(async (req, res) => {
    firebase_functions_1.logger.info('Fireflies webhook received a request.');
    // 2. Log the incoming payload for debugging
    const payload = req.body;
    firebase_functions_1.logger.info('Received payload:', { payload: JSON.stringify(payload, null, 2) });
    // 3. Process the transcript (future step)
    // For now, we'll just log that we received it.
    // In the future, this is where you would call your Genkit AI flow
    // to extract tasks and create a new Plan.
    if (payload && payload.id) {
        const title = payload.title || 'New Meeting';
        const transcriptText = payload.transcript || 'No transcript text available.';
        firebase_functions_1.logger.info(`Processing meeting: "${title}"`);
        firebase_functions_1.logger.info(`Transcript snippet: ${transcriptText.substring(0, 100)}...`);
        // TODO: Find the user associated with this webhook.
        // TODO: Call a Genkit flow (like processPastedContent or a new one)
        // TODO: Create a new "Plan" in the user's workspace.
    }
    // 4. Acknowledge receipt to Fireflies
    res.status(200).send('Webhook received successfully.');
});
//# sourceMappingURL=firefliesWebhook.js.map