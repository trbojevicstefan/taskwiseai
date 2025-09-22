
'use server';

/**
 * @fileOverview This file defines a Genkit flow for processing pasted text content
 * and generating tasks based on a specified style and destination.
 * It now handles meeting transcripts by creating a dedicated Meeting record.
 */

import { ai } from '@/ai/genkit';
import { z } from 'zod';
import type { ExtractedTaskSchema } from '@/types/chat';
import { styleOptions, type StyleOption } from '@/types/paste-options';
import { summarizeAndExtractFromTranscript, type MeetingAnalysisOutput } from './summarize-and-extract-from-transcript';
import type { Meeting } from '@/types/meeting';

const ProcessPastedContentInputSchema = z.object({
  pastedText: z.string().describe('The text content pasted by the user.'),
  style: styleOptions.describe('The desired style or tone for the task breakdown.'),
});
export type ProcessPastedContentInput = z.infer<typeof ProcessPastedContentInputSchema>;

// This remains for non-meeting styles
const BaseTaskSchema = z.object({
  title: z.string().describe('The meaningful and descriptive title of the task.'),
  description: z.string().optional().describe('A more detailed description of the task.'),
  priority: z.enum(['high', 'medium', 'low']).default('medium').describe('The priority of the task.'),
  dueAt: z.string().optional().describe('The due date and time for the task in ISO 8601 format, if mentioned.'),
});

type LocalTaskType = z.infer<typeof BaseTaskSchema> & {
  subtasks?: LocalTaskType[];
};

const LocalTaskSchema: z.ZodType<LocalTaskType> = BaseTaskSchema.extend({
  subtasks: z.array(z.lazy(() => LocalTaskSchema)).optional().describe('A list of sub-tasks.'),
});

const PersonSchema = z.object({
    name: z.string().describe("The full name of the person identified in the transcript."),
    email: z.string().optional().describe("The person's email address, if mentioned."),
    title: z.string().optional().describe("The person's job title or role, if mentioned."),
});
export type PersonSchema = z.infer<typeof PersonSchema>;

// The output schema now can return either a meeting object OR general tasks
const ProcessPastedContentOutputSchema = z.object({
  tasks: z.array(LocalTaskSchema).optional().describe('The tasks extracted and formatted based on the selected style. Used for non-meeting styles.'),
  people: z.array(PersonSchema).optional().describe("An array of unique people identified from the transcript. This is REQUIRED for 'meeting_transcript' style, can be empty otherwise."),
  titleSuggestion: z.string().describe('A suggested title for the new session/plan based on the content.'),
  meeting: z.object({
      originalTranscript: z.string(),
      summary: z.string(),
      attendees: z.array(PersonSchema),
      extractedTasks: z.array(LocalTaskSchema),
      title: z.string(),
  }).optional().describe('A structured meeting object, returned ONLY if the style is meeting_transcript.'),
});

export type ProcessPastedContentOutput = z.infer<typeof ProcessPastedContentOutputSchema>;


// The exported function will now return a more complex object
export async function processPastedContent(input: ProcessPastedContentInput): Promise<{
    tasks: ExtractedTaskSchema[],
    people: PersonSchema[],
    titleSuggestion: string,
    meeting?: Omit<Meeting, 'id' | 'userId' | 'createdAt' | 'lastActivityAt' | 'chatSessionId' | 'planningSessionId'>
}> {
  const result = await processPastedContentFlow(input);

  // Helper to convert from the AI's output structure to the app's unified ExtractedTaskSchema
  const convertToExtractedTaskSchema = (tasks: LocalTaskType[]): ExtractedTaskSchema[] => {
    return tasks.map(task => ({
        id: `temp-id-${Date.now()}-${Math.random().toString(16).slice(2, 8)}`,
        title: task.title,
        description: task.description ?? null,
        priority: task.priority,
        dueAt: task.dueAt ?? null,
        subtasks: task.subtasks ? convertToExtractedTaskSchema(task.subtasks) : null,
        addedToProjectId: null,
        addedToProjectName: null,
        firestoreTaskId: null,
        researchBrief: null,
        aiAssistanceText: null,
        assigneeName: null,
    }));
  };
  
  if (result.meeting) {
    const meetingTasks = convertToExtractedTaskSchema(result.meeting.extractedTasks);
    return {
        tasks: meetingTasks, // Also return tasks for immediate use
        people: result.meeting.attendees,
        titleSuggestion: result.meeting.title,
        meeting: {
            ...result.meeting,
            extractedTasks: meetingTasks,
        }
    }
  }

  // Fallback for non-meeting styles
  return {
    tasks: convertToExtractedTaskSchema(result.tasks || []),
    people: result.people || [],
    titleSuggestion: result.titleSuggestion
  };
}

const getStyleInstructions = (style: StyleOption) => {
    // For meeting_transcript, we no longer need instructions here as it's handled by a separate flow.
    // We just need a way to identify it in the main flow function.
    switch (style) {
        case 'vibe_coding':
            return `
            Adopt a 'Vibe Coding' persona. Your response should be casual, use developer slang, and maybe some emojis.
            The tasks should be framed from a developer's perspective. Think in terms of features, bugs, sprints, and tech debt.
            For example, instead of "Create marketing materials", suggest "feat: scaffold new marketing component" or "chore: refactor legacy email templates".
            The tone should be encouraging and slightly humorous. Let's get this bread! 🚀
            `;
        case 'ai_chatgpt':
            return `
            Format the tasks as if you were responding in a ChatGPT session.
            The breakdown should be clear, logical, and well-structured, suitable for a project management context.
            Use clear headings and bullet points. The tasks should be phrased as direct instructions.
            `;
        case 'ai_claude':
            return `
            Adopt the persona of Claude. Your response should be thoughtful, slightly verbose, and constitutionally helpful.
            The tasks should be framed with context, explaining the 'why' behind each task.
            The breakdown should feel like a helpful, collaborative plan.
            `;
        case 'ai_gemini':
            return `
            Adopt the persona of Gemini. Your response should be creative, multi-modal in thinking, and focused on possibilities.
            The tasks can include suggestions for research, exploration, and alternative approaches.
            The structure should be flexible, perhaps using nested lists or tables if appropriate.
            `;
        case 'general':
        case 'meeting_transcript': // Keep this to fall through to default for the prompt.
        default:
            return `
            Adopt a standard, professional project manager persona.
            The tasks should be clear, actionable, and business-oriented.
            The breakdown should be logical and easy for a non-technical stakeholder to understand.
            `;
    }
};

const processPastedContentPrompt = ai.definePrompt({
    name: 'processPastedContentPrompt',
    input: { schema: z.object({ pastedText: z.string(), style: styleOptions }) },
    output: { schema: ProcessPastedContentOutputSchema.omit({ meeting: true }) }, // This prompt doesn't generate meetings
    prompt: `
    You are an expert AI assistant that processes raw text and converts it into a structured list of tasks and subtasks.
    Your response MUST be tailored to the specified style.

    **Language Handling:** The user's pasted content may be in any language. Your entire output, including all task titles, descriptions, and the title suggestion, MUST be in English.

    **Style Instructions:**
    {{{styleInstructions}}}

    **User's Pasted Content:**
    """
    {{{pastedText}}}
    """

    **Your Task:**
    1.  Read the user's pasted content.
    2.  Analyze it based on the style instructions provided.
    3.  Generate a list of actionable tasks and sub-tasks in the 'tasks' field.
    4.  Create a concise and relevant 'titleSuggestion' for a new Chat or Plan session based on the content.
    5.  Ensure your entire output is a valid JSON object that adheres to the defined output schema.
    `,
});

const processPastedContentFlow = ai.defineFlow(
    {
        name: 'processPastedContentFlow',
        inputSchema: ProcessPastedContentInputSchema,
        outputSchema: ProcessPastedContentOutputSchema,
    },
    async (input): Promise<ProcessPastedContentOutput> => {
        
        if (input.style === 'meeting_transcript') {
            const meetingResult = await summarizeAndExtractFromTranscript({ transcript: input.pastedText });
            const title = `Meeting: ${meetingResult.summary.substring(0, 50)}...`
            return {
                titleSuggestion: title,
                meeting: {
                    originalTranscript: input.pastedText,
                    summary: meetingResult.summary,
                    attendees: meetingResult.attendees,
                    extractedTasks: meetingResult.actionItems.map(item => ({...item, subtasks: [] })), // Adapt ActionItem to LocalTaskType
                    title: title,
                }
            };
        }

        // For all other styles, use the original prompt
        const styleInstructions = getStyleInstructions(input.style);
        const { output } = await processPastedContentPrompt({
            pastedText: input.pastedText,
            style: input.style,
        }, {
            context: { styleInstructions }
        });

        if (!output) {
            throw new Error("AI failed to process the pasted content.");
        }
        
        return output;
    }
);
