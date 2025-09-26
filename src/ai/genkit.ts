
import {genkit} from 'genkit';
import {googleAI} from '@genkit-ai/googleai';

export const ai = genkit({
  plugins: [
    googleAI(),
  ],
  logLevel: 'debug',
  // Set a default model for any direct `ai.generate()` calls.
  // Note: `definePrompt` does not inherit this automatically.
  model: 'gemini-1.5-flash-latest', 
  temperature: 0.2,
  maxOutputTokens: 8192,
});
