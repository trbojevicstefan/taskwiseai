
// src/ai/flows/analyze-meeting-flow.ts
'use server';
/**
 * @fileOverview This flow is dedicated to performing a deep analysis of a meeting transcript.
 * It's responsible for extracting tasks at multiple detail levels, summarizing the meeting,
 * identifying attendees, and analyzing sentiment and speaker activity.
 */

import { z } from 'zod';
import { ai } from '@/ai/genkit';
import { 
  TaskSchema, 
  PersonSchema,
  AnalyzeMeetingInputSchema,
  type AnalyzeMeetingInput,
  AnalyzeMeetingOutputSchema,
  type AnalyzeMeetingOutput,
} from './schemas';

// --- GENKIT PROMPT ---

const analyzeMeetingPrompt = ai.definePrompt({
  name: 'analyzeMeetingPrompt',
  models: [{ model: 'googleai/gemini-1.5-flash-latest' }],
  input: { schema: AnalyzeMeetingInputSchema },
  output: { schema: AnalyzeMeetingOutputSchema },
  prompt: `
You are a Principal Analyst & Strategist. Your sole purpose is to perform a deep and comprehensive analysis of the provided meeting transcript.

**Full Meeting Transcript:**
\`\`\`
{{{transcript}}}
\`\`\`

**Your Instructions:**

1.  **Full Meeting Analysis:** You MUST perform a complete analysis of the transcript.
    *   **Generate Three Levels of Detail:** Create three complete, hierarchical task lists and place them in the \`allTaskLevels\` object:
        *   \`allTaskLevels.light\`: Generate only top-level, high-level macro tasks. If you only generate a few (1-3) tasks, make their descriptions more detailed to provide a useful summary.
        *   \`allTaskLevels.medium\`: Generate main tasks with important sub-tasks.
        *   \`allTaskLevels.detailed\`: Generate a deep, hierarchical breakdown with multiple levels of granular sub-tasks.
    *   **Identify People & Assign Tasks:** Identify all unique individuals for the 'people' array. If tasks are clearly linked to individuals in the transcript, set the \`assigneeName\` field in ALL THREE task lists.
    *   **Key Moments & Summary**: Identify key moments and list them in the \`keyMoments\` field. Provide a concise, insightful summary in the \`meetingSummary\` field.
    *   **Sentiment & Activity**: Analyze the transcript for overall sentiment and return it as a score from 0.0 to 1.0 in \`overallSentiment\`. Also, calculate the word count for each speaker and return it in \`speakerActivity\`.
    *   **Meeting Title**: Examine the transcript for an explicit title (e.g., "Meeting: Q3 Planning"). If found, use it for the \`sessionTitle\`. If not, create a concise, descriptive title based on the content.

2.  **CRITICAL**: Do not invent information. All outputs must be grounded in the provided transcript.
3.  **Chat Response**: Formulate a concise \`chatResponseText\` that confirms the action taken (e.g., "I've summarized the meeting and extracted the action items.").
4.  **Output Requirement:** Your final output MUST be a single, valid JSON object that strictly adheres to the provided output schema.
  `,
});

// --- GENKIT FLOW ---

const analyzeMeetingFlow = ai.defineFlow(
  {
    name: 'analyzeMeetingFlow',
    inputSchema: AnalyzeMeetingInputSchema,
    outputSchema: AnalyzeMeetingOutputSchema,
  },
  async (input) => {
    const { output } = await analyzeMeetingPrompt(input);
    if (!output) {
      throw new Error("AI failed to analyze the meeting transcript.");
    }
    return output;
  }
);

/**
 * Wrapper function to be called from the orchestrator.
 */
export async function analyzeMeeting(input: AnalyzeMeetingInput): Promise<AnalyzeMeetingOutput> {
  return await analyzeMeetingFlow(input);
}
