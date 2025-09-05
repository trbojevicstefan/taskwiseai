// src/functions/index.ts
import { setGlobalOptions } from 'firebase-functions/v2/options';

// Set the region for all functions
setGlobalOptions({ region: 'us-central1' });

// Export the general-purpose webhook function
export * from './generalWebhook';
