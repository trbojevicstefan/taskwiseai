import {genkit} from 'genkit';
import {googleAI} from '@genkit-ai/googleai';

export const ai = genkit({
  plugins: [
    googleAI({
      // Pin the model version for stability.
      // Use the flash model for speed and cost-effectiveness.
      model: 'gemini-1.5-flash-latest',
    }),
  ],
  // Log all AI activity to the console for debugging.
  // This can be removed in production.
  logLevel: 'debug',
  // Define default generation config for all calls.
  temperature: 0.2,
  maxOutputTokens: 8192,
});
