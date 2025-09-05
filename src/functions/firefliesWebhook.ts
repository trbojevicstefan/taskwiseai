// src/functions/firefliesWebhook.ts
import { onRequest } from 'firebase-functions/v2/https';
import { logger } from 'firebase-functions';
// We will re-add db and types when we implement the full logic
// import { db } from './admin'; 
// import type { ExtractedTaskSchema } from '../types/chat';

export const firefliesWebhook = onRequest(
  async (req, res) => {
    logger.info('Fireflies webhook received a request.');

    const payload = req.body;
    logger.info('Received payload:', { payload: JSON.stringify(payload, null, 2) });

    if (payload && payload.id) {
        const title = payload.title || 'New Meeting';
        const transcriptText = payload.transcript || 'No transcript text available.';
        
        logger.info(`Processing meeting: "${title}"`);
        logger.info(`Transcript snippet: ${transcriptText.substring(0, 100)}...`);

        // Future steps:
        // 1. Find the user associated with this webhook.
        // 2. Call a Genkit flow to process the transcript.
        // 3. Create a new "Plan" in the user's workspace.
    }

    res.status(200).send('Webhook received successfully.');
  }
);
