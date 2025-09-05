// src/functions/index.ts
import { setGlobalOptions } from 'firebase-functions/v2/options';

// Set the region for all functions
setGlobalOptions({ region: 'us-central1' });

// We will re-add other functions as we create them.
// export * from './googleOAuth';
// export * from './trelloOAuth';
// export * from './invitations';
export * from './firefliesWebhook';
