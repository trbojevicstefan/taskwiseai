// src/functions/index.ts
import { setGlobalOptions } from 'firebase-functions/v2/options';

// Set the region for all functions
setGlobalOptions({ region: 'us-central1' });

// Import and export other functions
export * from './googleOAuth';
export * from './trelloOAuth';
export * from './invitations';
export * from './firefliesWebhook'; // Export the new Fireflies function
