import {genkit} from 'genkit';
import {googleAI} from '@genkit-ai/googleai';

export const ai = genkit({
  plugins: [
    googleAI(),
  ],
  logLevel: 'debug',
  // Set a default model for any direct `ai.generate()` calls.
  // Using the generally cheapest model, but this may cause a 404 error if not provisioned.
  model: 'gemini-2.5-nano-latest', // <-- Updated to the cheapest model
  temperature: 0.2,
  maxOutputTokens: 8192,
});
