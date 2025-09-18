
'use server';

/**
 * @fileOverview This file defines a Genkit flow for processing pasted text content
 * and generating tasks based on a specified style and destination.
 *
 * - processPastedContent - The main function to process pasted content.
 * - ProcessPastedContentInput - The input type for the flow.
 * - ProcessPastedContentOutput - The output type for the flow.
 */

import { ai } from '@/ai/genkit';
import { z } from 'zod';
import type { ExtractedTaskSchema } from '@/types/chat'; // Import the unified type
import { styleOptions, type StyleOption } from '@/types/paste-options'; // Updated import

const ProcessPastedContentInputSchema = z.object({
  pastedText: z.string().describe('The text content pasted by the user.'),
  style: styleOptions.describe('The desired style or tone for the task breakdown.'),
});
export type ProcessPastedContentInput = z.infer<typeof ProcessPastedContentInputSchema>;


const BaseTaskSchema = z.object({
  title: z.string().describe('The meaningful and descriptive title of the task.'),
  description: z.string().optional().describe('A more detailed description of the task.'),
  priority: z.enum(['high', 'medium', 'low']).default('medium').describe('The priority of the task.'),
  dueAt: z.string().optional().describe('The due date and time for the task in ISO 8601 format, if mentioned.'),
});

// We can define a local TaskType for the recursive schema definition
type LocalTaskType = z.infer<typeof BaseTaskSchema> & {
  subtasks?: LocalTaskType[];
};

const LocalTaskSchema: z.ZodType<LocalTaskType> = BaseTaskSchema.extend({
  subtasks: z.array(z.lazy(() => LocalTaskSchema)).optional().describe('A list of sub-tasks.'),
});


const ProcessPastedContentOutputSchema = z.object({
  tasks: z.array(LocalTaskSchema).describe('The tasks extracted and formatted based on the selected style.'),
  titleSuggestion: z.string().describe('A suggested title for the new session/plan based on the content.'),
});
// This type is local to the flow, but we will return ExtractedTaskSchema[] from the exported function
export type ProcessPastedContentOutput = z.infer<typeof ProcessPastedContentOutputSchema>;

// The exported function will now explicitly return the app-wide ExtractedTaskSchema type
export async function processPastedContent(input: ProcessPastedContentInput): Promise<{ tasks: ExtractedTaskSchema[], titleSuggestion: string }> {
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
        // Add other ExtractedTaskSchema fields with default null values if they dont exist on LocalTaskType
        addedToProjectId: null,
        addedToProjectName: null,
        firestoreTaskId: null,
        researchBrief: null,
        aiAssistanceText: null,
    }));
  };
  
  return {
    tasks: convertToExtractedTaskSchema(result.tasks),
    titleSuggestion: result.titleSuggestion
  };
}

// Generate the style-specific instructions for the prompt
const getStyleInstructions = (style: StyleOption) => {
    switch (style) {
        case 'meeting_transcript':
            return `
            Adopt the persona of an expert meeting summarizer and project manager.
            Your goal is to parse a meeting transcript to identify attendees and assign action items (tasks) to them.
            1.  Identify the people mentioned in the transcript.
            2.  For each person who has been assigned a task or mentioned in relation to an action item, create a top-level task. The 'title' of this top-level task MUST be the person's name.
            3.  Nest all action items for that person as sub-tasks under their name.
            4.  If a task is mentioned but not assigned to anyone specific, create a top-level task with the title "General Tasks" or "Unassigned" and place it there.
            5.  Ensure each sub-task is a clear, actionable item. Extract priority and due dates if mentioned.
            The final output should be a list of people, each with their assigned tasks.
            `;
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
    input: { schema: ProcessPastedContentInputSchema },
    output: { schema: ProcessPastedContentOutputSchema },
    prompt: `
    You are an expert AI assistant that processes raw text and converts it into a structured list of tasks and subtasks.
    Your response MUST be tailored to the specified style.

    **Language Handling:** The user's pasted content may be in any language. Your entire output, including all task titles, descriptions, and the title suggestion, MUST be in English.

    **Style Instructions:**
    {{styleInstructions}}

    **User's Pasted Content:**
    """
    {{{pastedText}}}
    """

    **Your Task:**
    1.  Read the user's pasted content.
    2.  Analyze it based on the style instructions provided.
    3.  Generate a list of actionable tasks and sub-tasks.
    4.  Create a concise and relevant 'titleSuggestion' for a new Chat, Plan, or Canvas session based on the content.
    5.  Ensure your entire output is a valid JSON object that adheres to the defined output schema.
    `,
});

const processPastedContentFlow = ai.defineFlow(
    {
        name: 'processPastedContentFlow',
        inputSchema: ProcessPastedContentInputSchema,
        outputSchema: ProcessPastedContentOutputSchema,
    },
    async (input) => {
        const styleInstructions = getStyleInstructions(input.style);

        const { output } = await processPastedContentPrompt({
            pastedText: input.pastedText,
            style: input.style,
            // We pass the instructions into the prompt context, but they are not part of the schema
        }, {
            // This is an example of passing additional data to the prompt that is not in the input schema
            // but can be used in the handlebars template.
            context: {
                styleInstructions: styleInstructions
            }
        });

        if (!output) {
            throw new Error("AI failed to process the pasted content.");
        }
        return output;
    }
);
