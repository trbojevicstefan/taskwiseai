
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
  title: z.string().describe('The clear and concise title of the action item. Should be a specific, actionable task.'),
  description: z.string().optional().describe('A more detailed description of the action item, providing context.'),
  assigneeName: z.string().optional().describe("The name of the person this action item is assigned to. This MUST match a name from the 'attendees' array if the task is assigned. If no one is explicitly assigned, this can be omitted."),
  dueAt: z.string().optional().describe('The due date and time for the item in ISO 8601 format (YYYY-MM-DDTHH:mm:ss.sssZ), if mentioned.'),
  priority: z.enum(['high', 'medium', 'low']).default('medium').describe('The priority of the action item, inferred from language like "ASAP", "urgent", etc.'),
});


// Define the input schema for the flow
const MeetingAnalysisInputSchema = z.object({
  transcript: z.string().describe('The full text of the meeting transcript to be analyzed.'),
});
export type MeetingAnalysisInput = z.infer<typeof MeetingAnalysisInputSchema>;

// Define the structured output schema that the AI must adhere to
const MeetingAnalysisOutputSchema = z.object({
  summary: z.string().describe('A concise, paragraph-form summary of the key discussion points, decisions, and outcomes from the meeting.'),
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
    You are an expert meeting summarizer and project manager AI. Your task is to meticulously analyze the provided meeting transcript and extract key information into a structured JSON object.

    Your output MUST be a single, valid JSON object that strictly follows this structure:
    1.  **summary**: A concise, neutral summary of the meeting's key discussion points, decisions, and outcomes. Capture the essence of the conversation.

    2.  **attendees**: An array of objects for every unique person identified in the transcript. This includes people who spoke, were mentioned, or were assigned tasks. For each person, extract:
        - \`name\`: The person's full name.
        - \`email\` (optional): The person's email, if provided.
        - \`title\` (optional): The person's job title or role, if mentioned.

    3.  **actionItems**: An array of objects for every clear, distinct, and actionable task or action item identified in the transcript. Do not create generic tasks; focus on specific deliverables. For each action item, extract:
        - A short, clear, and actionable 'title'. For example, "Finalize Q3 spec" or "Send DPA clause to legal for review".
        - A 'description' (optional) if more context or detail is provided about the task.
        - The 'assigneeName', which MUST match a name from the 'attendees' list. If an action is clearly assigned to someone (e.g., "Mark, can you..."), you must populate this field. If an action isn't assigned to a specific person, this field can be omitted.
        - The 'dueAt' date in ISO 8601 format (e.g., "YYYY-MM-DDTHH:mm:ss.sssZ"), if a deadline like "by EOD tomorrow" or "by Friday" is mentioned.
        - The 'priority' ('high', 'medium', 'low'), inferred from the urgency or importance implied in the text.

    Analyze the following transcript and produce the structured JSON output:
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
