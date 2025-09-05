// src/functions/index.ts
import { setGlobalOptions } from 'firebase-functions/v2/options';

// Set the region for all functions
setGlobalOptions({ region: 'us-central1' });

// Export the new generic webhook function
export * from './genericWebhook';
