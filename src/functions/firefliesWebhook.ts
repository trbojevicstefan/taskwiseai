// src/functions/firefliesWebhook.ts
import { onRequest } from 'firebase-functions/v2/https';
import { logger } from 'firebase-functions';
import { db } from './admin'; // Import the initialized db instance
import type { ExtractedTaskSchema } from '../types/chat'; // Assuming a shared type

interface FirefliesTranscript {
    id: string;
    title: string;
    transcript_url: string;
    transcript: string;
    // Add other fields from the Fireflies payload as needed
}

// Helper to parse the raw transcript into a more usable format
// This is a placeholder; a more sophisticated parser would be needed for production.
const parseFirefliesSentences = (sentences: any[]): string => {
    return sentences.map(s => s.text).join(' ');
};

export const firefliesWebhook = onRequest(
  // It's highly recommended to secure your webhook with secrets.
  { secrets: ['FIREFLIES_WEBHOOK_SECRET'] },
  async (req, res) => {
    logger.info('Fireflies webhook received a request.');

    // 1. Validate the secret token from Fireflies
    const firefliesSecret = process.env.FIREFLIES_WEBHOOK_SECRET;
    const requestToken = req.query.token;

    if (!firefliesSecret || requestToken !== firefliesSecret) {
      logger.warn('Unauthorized webhook access attempt.');
      res.status(401).send('Unauthorized');
      return;
    }

    // 2. Log the incoming payload for debugging
    const payload = req.body;
    logger.info('Received payload:', { payload: JSON.stringify(payload, null, 2) });

    // 3. Process the transcript (future step)
    // For now, we'll just log that we received it.
    // In the future, this is where you would call your Genkit AI flow
    // to extract tasks and create a new Plan.
    if (payload && payload.id) {
        const title = payload.title || 'New Meeting';
        const transcriptText = payload.transcript || 'No transcript text available.';
        
        logger.info(`Processing meeting: "${title}"`);
        logger.info(`Transcript snippet: ${transcriptText.substring(0, 100)}...`);

        // TODO: Find the user associated with this webhook.
        // TODO: Call a Genkit flow (like processPastedContent or a new one)
        // TODO: Create a new "Plan" in the user's workspace.
    }


    // 4. Acknowledge receipt to Fireflies
    res.status(200).send('Webhook received successfully.');
  }
);
