
import {genkit} from 'genkit';
import {googleAI} from '@genkit-ai/googleai';

export const ai = genkit({
  plugins: [
    googleAI(),
  ],
  logLevel: 'debug',
  model: 'googleai/gemini-1.5-flash-latest', 
  temperature: 0.2,
  maxOutputTokens: 8192,
});
