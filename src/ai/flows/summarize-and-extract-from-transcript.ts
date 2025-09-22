
'use server';

/**
 * @fileOverview A dedicated Genkit flow to process meeting transcripts.
 * It extracts a summary, a list of attendees, and structured action items.
 *
 * - summarizeAndExtractFromTranscript - The main exported function for this flow.
 * - MeetingAnalysisInput - The Zod schema for the flow's input.
 * - MeetingAnalysisOutput - The Zod schema for the flow's structured output.
 */

import { ai } from '@/ai/genkit';
import { z } from 'zod';

// Schema for an individual attendee
const AttendeeSchema = z.object({
  name: z.string().describe("The full name of the person identified in the transcript."),
  email: z.string().optional().describe("The person's email address, if mentioned."),
  title: z.string().optional().describe("The person's job title or role, if mentioned."),
});

// Schema for an individual action item (task)
const ActionItemSchema = z.object({
  title: z.string().describe('The clear and concise title of the action item.'),
  description: z.string().optional().describe('A more detailed description of the action item.'),
  assigneeName: z.string().optional().describe("The name of the person this action item is assigned to. This MUST match a name from the 'attendees' array if the task is assigned."),
  dueAt: z.string().optional().describe('The due date and time for the item in ISO 8601 format (YYYY-MM-DDTHH:mm:ss.sssZ), if mentioned.'),
  priority: z.enum(['high', 'medium', 'low']).default('medium').describe('The priority of the action item.'),
});

// Define the input schema for the flow
export const MeetingAnalysisInputSchema = z.object({
  transcript: z.string().describe('The full text of the meeting transcript to be analyzed.'),
});
export type MeetingAnalysisInput = z.infer<typeof MeetingAnalysisInputSchema>;

// Define the structured output schema that the AI must adhere to
export const MeetingAnalysisOutputSchema = z.object({
  summary: z.string().describe('A concise, paragraph-form summary of the key discussion points and decisions from the meeting.'),
  attendees: z.array(AttendeeSchema).describe('A list of all unique people who participated or were mentioned in the meeting.'),
  actionItems: z.array(ActionItemSchema).describe('A list of all actionable tasks or action items identified in the transcript.'),
});
export type MeetingAnalysisOutput = z.infer<typeof MeetingAnalysisOutputSchema>;


// Define the prompt for the AI model
const meetingAnalyzerPrompt = ai.definePrompt({
  name: 'meetingAnalyzerPrompt',
  input: { schema: MeetingAnalysisInputSchema },
  output: { schema: MeetingAnalysisOutputSchema },
  prompt: `
    You are an expert meeting summarizer and project manager AI. Your task is to analyze the provided meeting transcript and extract key information.

    Your output MUST be a valid JSON object that strictly follows this structure:
    1.  **summary**: A concise, neutral summary of the meeting's key discussion points, decisions, and outcomes.
    2.  **attendees**: An array of objects for every unique person identified in the transcript. Include their name, and if available, their email and title.
    3.  **actionItems**: An array of objects for every clear action item. For each action item, extract:
        - A short, clear 'title'.
        - A 'description' if more context is provided.
        - The 'assigneeName', which must match a name from the 'attendees' list. If an action isn't assigned, this can be omitted.
        - The 'dueAt' date in ISO 8601 format, if mentioned.
        - The 'priority' ('high', 'medium', 'low').

    Analyze the following transcript:
    ---
    {{{transcript}}}
    ---
  `,
});


// Define the main Genkit flow
const summarizeAndExtractFromTranscriptFlow = ai.defineFlow(
  {
    name: 'summarizeAndExtractFromTranscript',
    inputSchema: MeetingAnalysisInputSchema,
    outputSchema: MeetingAnalysisOutputSchema,
  },
  async (input) => {
    const { output } = await meetingAnalyzerPrompt(input);
    if (!output) {
      throw new Error("The AI model failed to return a structured response.");
    }
    return output;
  }
);

// Export a wrapper function for easier invocation from other server components.
export async function summarizeAndExtractFromTranscript(input: MeetingAnalysisInput): Promise<MeetingAnalysisOutput> {
  return summarizeAndExtractFromTranscriptFlow(input);
}
