
// src/ai/flows/transcript-qa-flow.ts
'use server';
/**
 * @fileOverview This flow is dedicated to answering questions about a meeting transcript.
 * It is designed to provide direct, synthesized answers grounded in the provided text,
 * rather than generating tasks or other structured data.
 */

import { z } from 'zod';
import { ai } from '@/ai/genkit';
import { 
  TaskSchema,
  TranscriptQAInputSchema,
  type TranscriptQAInput,
  TranscriptQAOutputSchema,
  type TranscriptQAOutput,
} from './schemas';

// --- GENKIT PROMPT ---

const qaPrompt = ai.definePrompt({
  name: 'transcriptQAPrompt',
  models: [{ model: 'googleai/gemini-1.5-flash-latest' }],
  input: { schema: TranscriptQAInputSchema },
  output: { schema: TranscriptQAOutputSchema },
  prompt: `
You are a Principal Analyst & Strategist. Your only job is to answer the user's question based on the provided meeting transcript.

**Full Meeting Transcript:**
\`\`\`
{{{transcript}}}
\`\`\`

{{#if tasks}}
**Current Task List (for context):**
\`\`\`json
{{json tasks}}
\`\`\`
{{/if}}

**User's Question:**
"{{{question}}}"

**Your Instructions:**
1.  **Synthesize an Answer:** Do NOT just search for keywords. Read and understand the relevant parts of the transcript to form a complete, insightful answer to the user's question.
2.  **Infer Intent:** Understand the *underlying* question. "Why was the deadline changed?" requires looking for discussions about scope, resources, or blockers, not just the word "deadline".
3.  **Ground Your Answer:** Your entire answer must be based on the provided transcript. If the transcript does not contain the information to answer the question, you MUST state that clearly. For example: "The transcript does not mention the specific reason for the budget change."
4.  **Cite Your Sources:** For every piece of information you use in your answer, you MUST populate the \`sources\` array with the corresponding \`timestamp\` and \`snippet\` from the transcript. This is mandatory for providing evidence.
5.  **Output:** Your response must be a single JSON object containing the \`answerText\` and the \`sources\` array. Do not create tasks or any other data.
  `,
});

// --- GENKIT FLOW ---

const answerFromTranscriptFlow = ai.defineFlow(
  {
    name: 'answerFromTranscriptFlow',
    inputSchema: TranscriptQAInputSchema,
    outputSchema: TranscriptQAOutputSchema,
  },
  async (input) => {
    const { output } = await qaPrompt(input);
    if (!output) {
      return {
        answerText: "I'm sorry, I was unable to process your question about the transcript. Please try again."
      };
    }
    return output;
  }
);

/**
 * Wrapper function to be called from the orchestrator.
 */
export async function answerFromTranscript(input: TranscriptQAInput): Promise<TranscriptQAOutput> {
  return await answerFromTranscriptFlow(input);
}
