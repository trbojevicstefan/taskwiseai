import {genkit} from 'genkit';
import {googleAI} from '@genkit-ai/googleai';

export const ai = genkit({
  plugins: [
    googleAI(),
  ],
  logLevel: 'debug',
  // Set a default model for any direct `ai.generate()` calls.
  // Using a stable 2.0 model to resolve 404 errors with newer versions.
  model: 'gemini-2.0-flash-001',
  temperature: 0.2,
  maxOutputTokens: 8192,
});
