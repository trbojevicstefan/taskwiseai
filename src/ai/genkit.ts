import {genkit} from 'genkit';
import {googleAI} from '@genkit-ai/googleai';

export const ai = genkit({
  plugins: [
    googleAI({
      // Pin the model version for stability.
      // Add temperature and maxOutputTokens to reduce randomness and ensure complete responses.
      // Use a more powerful default model for complex analysis.
      model: 'gemini-1.5-flash-latest',
      temperature: 0.2,
      maxOutputTokens: 8192,
    }),
  ],
});
