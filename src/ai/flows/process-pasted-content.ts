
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

const PersonSchema = z.object({
    name: z.string().describe("The full name of the person identified in the transcript."),
    email: z.string().optional().describe("The person's email address, if mentioned."),
    title: z.string().optional().describe("The person's job title or role, if mentioned."),
});
export type PersonSchema = z.infer<typeof PersonSchema>;


const ProcessPastedContentOutputSchema = z.object({
  tasks: z.array(LocalTaskSchema).describe('The tasks extracted and formatted based on the selected style.'),
  people: z.array(PersonSchema).optional().describe("An array of unique people identified from the transcript. This is REQUIRED for 'meeting_transcript' style, can be empty otherwise."),
  titleSuggestion: z.string().describe('A suggested title for the new session/plan based on the content.'),
});
// This type is local to the flow, but we will return ExtractedTaskSchema[] from the exported function
export type ProcessPastedContentOutput = z.infer<typeof ProcessPastedContentOutputSchema>;

// The exported function will now explicitly return the app-wide ExtractedTaskSchema type
export async function processPastedContent(input: ProcessPastedContentInput): Promise<{ tasks: ExtractedTaskSchema[], people: PersonSchema[], titleSuggestion: string }> {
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
    people: result.people || [],
    titleSuggestion: result.titleSuggestion
  };
}

// Generate the style-specific instructions for the prompt
const getStyleInstructions = (style: StyleOption) => {
    switch (style) {
        case 'meeting_transcript':
            return `
            Adopt the persona of an expert meeting summarizer and project manager.
            Your goal is to parse a meeting transcript to identify attendees, extract their details, and assign action items (tasks) to them.

            Instructions:
            1.  **Identify All People**: First, read through the transcript and identify every unique person mentioned by name (e.g., Mark, Sam, Desiree). For each person, create an object for the 'people' array with their 'name', and if available, their 'email' and 'title'. If no people are mentioned by name, you MUST return an empty 'people' array.
            2.  **Create Person-Tasks**: Create a top-level task where the 'title' is the name of each person identified. These names MUST EXACTLY MATCH the names in the 'people' array.
            3.  **Assign Action Items**: Read through the transcript again and identify all action items. Place each action item as a sub-task under the person it was assigned to. If an action item is mentioned but not assigned to a specific person, add it to the "General Tasks" list.
            4.  **Create a "General Tasks" Category**: Create one additional top-level task with the title "General Tasks".
            5.  **CRUCIAL FINAL STEP**: Go through all the individual action items you assigned to people and add a DUPLICATE of every single one under the "General Tasks" list. This provides a complete list of all actions in one place.
            6.  **Extract Details**: For each action item (sub-task), extract priority and due dates if mentioned.

            **Example:**
            *Input Transcript:*
            "Team Sync - Q3 Roadmap. Desiree (Product Manager, desiree@example.com): Alright team, let's sync. Mark, what's the status on the spec? Mark: I need legal to review the DPA clause. I'll send it to them by EOD tomorrow. Sam: My team can start the front-end work once the spec is final. Also, we need to fix the login bug. Desiree: Okay, let's target a public beta launch for July 20th. I will create the master ticket."

            *Expected JSON Output (people and tasks fields):*
            "people": [
                { "name": "Desiree", "email": "desiree@example.com", "title": "Product Manager" },
                { "name": "Mark" },
                { "name": "Sam" }
            ],
            "tasks": [
              {
                "title": "Desiree",
                "subtasks": [
                  { "title": "Create the master ticket for the beta launch" }
                ]
              },
              {
                "title": "Mark",
                "subtasks": [
                  { "title": "Get legal to review the DPA clause", "dueAt": "..." }
                ]
              },
              {
                "title": "Sam",
                "subtasks": [
                  { "title": "Start front-end work after spec is final" },
                  { "title": "Fix the login bug" }
                ]
              },
              {
                "title": "General Tasks",
                "subtasks": [
                  { "title": "Create the master ticket for the beta launch" },
                  { "title": "Get legal to review the DPA clause", "dueAt": "..." },
                  { "title": "Start front-end work after spec is final" },
                  { "title": "Fix the login bug" }
                ]
              }
            ]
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
    {{{styleInstructions}}}

    **User's Pasted Content:**
    """
    {{{pastedText}}}
    """

    **Your Task:**
    1.  Read the user's pasted content.
    2.  Analyze it based on the style instructions provided.
    3.  Generate a list of actionable tasks and sub-tasks.
    4.  If the style is 'meeting_transcript', generate a list of identified people in the 'people' field. If it's not a meeting transcript style, this field can be an empty array.
    5.  Create a concise and relevant 'titleSuggestion' for a new Chat, Plan, or Canvas session based on the content.
    6.  Ensure your entire output is a valid JSON object that adheres to the defined output schema.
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
        
        // Ensure people is an array, even if the AI fails to provide it for meeting_transcript style
        if (input.style === 'meeting_transcript' && !output.people) {
            output.people = [];
        }

        return output;
    }
);

  
