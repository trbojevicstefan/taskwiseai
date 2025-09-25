import {genkit} from 'genkit';
import {googleAI} from '@genkit-ai/googleai';

export const ai = genkit({
  plugins: [
    googleAI({
      // Pin the model version for stability.
      // Add temperature and maxOutputTokens to reduce randomness and ensure complete responses.
      model: 'gemini-1.5-pro-latest',
      temperature: 0.2,
      maxOutputTokens: 8192,
    }),
  ],
  // Log all AI activity to the console for debugging.
  // This can be removed in production.
  logLevel: 'debug',
});
