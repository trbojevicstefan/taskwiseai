// src/functions/genericWebhook.ts
import { onRequest } from 'firebase-functions/v2/https';
import { logger } from 'firebase-functions';
import { db } from './admin'; // Import the initialized db instance
import type { ExtractedTaskSchema } from '../types/chat';

/**
 * A generic webhook to receive text data from any source.
 * Expects a POST request with a JSON body containing:
 *  - token: The user's unique webhook token for authentication.
 *  - text: The text content to be processed.
 *  - title (optional): A title for the new plan.
 */
export const genericWebhook = onRequest(
  { secrets: ["FIREFLIES_WEBHOOK_SECRET"] }, // Keeping for potential future use, but not enforcing in code
  async (req, res) => {
    logger.info('Generic webhook received a request.');

    // We will validate the token to find the user
    const token = req.query.token as string;
    if (!token) {
        logger.warn('Request received without a token.');
        res.status(401).send('Unauthorized: Missing token.');
        return;
    }

    const payload = req.body;
    logger.info('Received payload:', { payload: JSON.stringify(payload, null, 2) });

    const text = payload.text;
    if (!text) {
        logger.warn('Payload received without a "text" field.');
        res.status(400).send('Bad Request: Missing "text" field in body.');
        return;
    }

    try {
        // Find user by webhook token
        const usersRef = db.collection('users');
        const userQuery = await usersRef.where('firefliesWebhookToken', '==', token).limit(1).get();

        if (userQuery.empty) {
            logger.warn(`No user found for token: ${token}`);
            res.status(403).send('Forbidden: Invalid token.');
            return;
        }

        const user = userQuery.docs[0];
        const userId = user.id;
        logger.info(`Request authenticated for user ID: ${userId}`);

        const title = payload.title || `New Plan from Webhook - ${new Date().toLocaleDateString()}`;

        // Here we would call the Genkit flow to process the text.
        // This is a placeholder for that future implementation.
        logger.info(`Processing text for user ${userId} with title: "${title}"`);
        logger.info(`Text snippet: ${text.substring(0, 150)}...`);

        // Placeholder: Creating a new plan would happen here.
        // const newPlan = await createNewPlanningSession(userId, text, []);
        // logger.info(`Successfully created new plan with ID: ${newPlan.id}`);
        
        res.status(200).send('Webhook data is being processed.');

    } catch (error) {
        logger.error('Error processing webhook:', error);
        res.status(500).send('Internal Server Error.');
    }
  }
);
