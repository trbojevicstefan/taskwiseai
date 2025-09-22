
// src/ai/flows/extract-tasks.ts
'use server';

/**
 * @fileOverview This file defines a Genkit flow for automatically extracting tasks and subtasks from chat messages or breaking down existing tasks.
 * It focuses on creating macro tasks for projects or sub-tasks for a given context. It also provides a textual summary for the chat and can suggest a session title.
 *
 * - extractTasksFromChat - The primary exported function that wraps the Genkit flow.
 * - processChatForTasks - A pure function containing the business logic for processing AI output, designed for testability.
 * - ExtractTasksFromChatInput - The input type for the extractTasksFromChat function.
 * - ExtractTasksFromChatOutput - The output type for the extractTasksFromChat function.
 */

import {ai} from '@/ai/genkit';
import {z} from 'genkit';

const PersonSchema = z.object({
    name: z.string().describe("The full name of the person identified in the transcript."),
    email: z.string().optional().describe("The person's email address, if mentioned."),
    title: z.string().optional().describe("The person's job title or role, if mentioned."),
});

const BaseTaskSchema = z.object({
  title: z.string().describe('The meaningful and descriptive title of the task, topic, or item. Avoid using generic placeholders. Ensure title is not empty.'),
  description: z.string().optional().describe('A more detailed description of the item.'),
  priority: z.enum(['high', 'medium', 'low']).default('medium').describe('The priority of the item.'),
  dueAt: z.string().optional().describe('The due date and time for the item in ISO 8601 format (YYYY-MM-DDTHH:mm:ss.sssZ), if mentioned.'),
  assigneeName: z.string().optional().describe("The name of the person this task is assigned to. This MUST match a name from the 'people' array if the task is assigned.")
});

export type TaskType = z.infer<typeof BaseTaskSchema> & {
  subtasks?: TaskType[];
};

const TaskSchema: z.ZodType<TaskType> = BaseTaskSchema.extend({
  subtasks: z.array(z.lazy(() => TaskSchema)).optional().describe('A list of sub-topics or sub-items related to this main topic. Only create sub-items if they represent distinct, meaningful steps.'),
});

export const ExtractTasksFromChatInputSchema = z.object({
  message: z.string().describe('The chat message to extract tasks from, or a topic to create a mind map for.'),
  isFirstMessage: z.boolean().optional().describe('Set to true if this is the first message of a new session, to trigger title generation.'),
  requestedDetailLevel: z.enum(['light', 'medium', 'detailed']).optional().describe("The user's desired level of task breakdown detail. Defaults to 'medium' if not specified."),
  contextTaskTitle: z.string().optional().describe('The title of an existing task to break down further.'),
  contextTaskDescription: z.string().optional().describe('The description of an existing task to break down further.'),
  existingTasks: z.array(TaskSchema).optional().describe('An optional list of existing tasks in the current session. Use this context to modify, add to, or remove from the task list based on the user\'s message.'),
});
export type ExtractTasksFromChatInput = z.infer<typeof ExtractTasksFromChatInputSchema>;


export const ExtractTasksFromChatOutputSchema = z.object({
  chatResponseText: z.string().describe('A concise textual response for the chat interface, summarizing the action taken.'),
  sessionTitle: z.string().optional().describe('A short, descriptive title for the chat session. This should only be generated if `isFirstMessage` was true.'),
  tasks: z.array(TaskSchema).describe('The final list of tasks. If existingTasks were provided, this should be the modified list. If no existing tasks were provided, this is the newly extracted list.'),
  people: z.array(z.object(PersonSchema.shape)).optional().describe("An array of unique people identified from the chat, if any. This is especially relevant for meeting transcripts."),
});

export type ExtractTasksFromChatOutput = z.infer<typeof ExtractTasksFromChatOutputSchema>;


// Define a new input schema for the prompt that includes the stringified JSON
const PromptInputSchema = ExtractTasksFromChatInputSchema.extend({
    existingTasksJSON: z.string().optional().describe('The stringified JSON representation of the existing tasks.')
});

export const extractTasksPrompt = ai.definePrompt({
  name: 'extractTasksPrompt',
  input: {schema: PromptInputSchema},
  output: {schema: ExtractTasksFromChatOutputSchema},
  prompt: `
{{#if existingTasks}}
You are an AI assistant helping a user manage a list of tasks. The user wants to modify their current task list.
Your goal is to understand their request and return the *complete, final list* of tasks.

Current Task List:
\`\`\`json
{{{existingTasksJSON}}}
\`\`\`

User's Modification Request: "{{{message}}}"

Instructions for Modifying Tasks:
1.  **Analyze the Request**: Determine if the user wants to add, remove, update, or re-order tasks.
2.  **Apply the Changes**: Modify the provided \`existingTasks\` JSON structure to reflect the user's request.
3.  **Return the Full List**: The \`tasks\` field in your JSON output MUST contain the entire, updated list of tasks. Do not just return the changed tasks.
4.  **Formulate a Chat Response**: Create a concise \`chatResponseText\` that confirms the action taken. (e.g., "Okay, I've removed that task for you.", "I've added the new sub-task under 'Project X'.", "Done. I've updated the task list as you requested.")

{{else if contextTaskTitle}}
You are an AI assistant helping to break down an existing task into smaller, actionable sub-tasks.
Existing Task Title: {{{contextTaskTitle}}}
{{#if contextDescription}}Existing Task Description: {{{contextDescription}}}{{/if}}

Your goal is to generate a list of sub-tasks for this specific existing task.
The user's message might provide additional instructions or context for how to break it down.
User's additional instructions/context for breakdown: {{{message}}}

Detail Level for Sub-tasks:
Prioritize the 'requestedDetailLevel' parameter ({{requestedDetailLevel}}) if provided.
- 'light': Focus on a few major sub-tasks.
- 'medium': Provide essential sub-tasks (default if not specified).
- 'detailed': Break down into more fine-grained sub-tasks.

Instructions for Sub-task Generation:
1.  Analyze the existing task and any additional user instructions.
2.  Generate a list of actionable sub-tasks. Each sub-task MUST have a meaningful, descriptive title.
3.  For each sub-task, extract: \`title\`, \`description\` (optional), \`priority\` (optional, default 'medium'), \`dueAt\` (optional).
4.  The output MUST be a list of these sub-tasks under the \`tasks\` field of the JSON output.
5.  Formulate a concise \`chatResponseText\`. This text should confirm the breakdown and mention the number of sub-tasks created. Example: "Okay, I've broken down '{{contextTaskTitle}}' into [N] sub-tasks."

{{else}}
You are an expert project planner and concept visualizer AI. Your goal is to analyze a user's input and structure it as a hierarchical list of tasks. If the input appears to be a meeting transcript, you MUST identify the people and assign tasks to them.

**Instructions for Task Generation:**
1.  **Analyze Input Type**: First, determine if the input is a general topic or a meeting transcript (look for speaker cues like "Name:" or dialogue).
2.  **For Meeting Transcripts**:
    a. **Identify People**: Identify every unique person. For each person, create an object for the 'people' array with their 'name', 'email' (if available), and 'title' (if available).
    b. **Group by Person**: Create a top-level task for each person identified. The task 'title' MUST be the person's name.
    c. **Assign Action Items**: All action items assigned to a person go as sub-tasks under their name. Crucially, each of these sub-tasks MUST have its 'assigneeName' field set to the person's name.
    d. **General Tasks**: Create a top-level task named "General Tasks" and put a DUPLICATE of every single action item under it for a complete overview. These duplicates should also have the correct 'assigneeName' field set.
    e. **Chat Response**: Your 'chatResponseText' should summarize what you did. Example: "I've processed the transcript, identified [N] people, and extracted [M] action items. You can review the tasks and sync the new people."
3.  **For General Topics**:
    a. **Identify Main Topics**: Determine the central ideas. These will be the root tasks.
    b. **Define Sub-Topics**: Break down each root task into its primary components. These will be the sub-tasks.
    c. **Detail Granular Items**: Break down sub-topics further.
    d. **Chat Response**: Formulate a concise \`chatResponseText\`. Example: "Okay, I've created a plan for '{{{message}}}'. You can see the breakdown in the Suggestions panel."
4.  **Extract Details for ALL tasks/subtasks**: Extract \`title\`, \`description\` (optional), \`priority\` (optional, default 'medium'), \`dueAt\` (optional), and \`assigneeName\` (if applicable).
5.  **Task Output**: Populate the \`tasks\` array with the entire nested structure.
6.  {{#if isFirstMessage}}**Session Title**: Generate a short, descriptive \`sessionTitle\` for this new session based on the content of the user's message. (e.g., "Q3 Roadmap Planning", "Website Redesign Brainstorm").{{/if}}

Your output MUST be a valid JSON object adhering to the ExtractTasksFromChatOutputSchema.

Current User's Message/Topic (Generate a new task list):
{{{message}}}
{{/if}}
`,
});

// Helper function to validate if a title is meaningful
function isValidTitle(title: string | undefined): boolean {
  if (!title || title.trim() === "") {
    return false;
  }
  // Requires at least one letter, allowing numbers/punctuation around it.
  const hasLetterPattern = /[a-zA-Z]/;
  if (!hasLetterPattern.test(title.trim())) {
     return false;
  }
  // Avoid titles that are purely numerical or very short simple list markers
  const purelyNumericOrAlpha = /^(?:[0-9]+|[a-zA-Z])$/; // e.g., "1" or "A"
  const simpleListMarker = /^[0-9a-zA-Z]{1,2}[\.\)]?$/; // e.g., "1." or "a)" or "1a" (short)

  if (purelyNumericOrAlpha.test(title.trim()) || (title.trim().length <=3 && simpleListMarker.test(title.trim())) ) {
      return false;
  }
  return true;
}

// Recursive helper function to filter out tasks with invalid titles
function filterTasksRecursive(tasks: TaskType[]): TaskType[] {
  return tasks.filter(task => {
    if (!task) {
      return false;
    }
    if (!isValidTitle(task.title)) {
      console.warn(`Filtering out task with invalid title: "${task.title}"`);
      return false;
    }
    if (task.subtasks && task.subtasks.length > 0) {
      task.subtasks = filterTasksRecursive(task.subtasks);
    }
    return true;
  });
}

/**
 * A pure function to process the output from the AI prompt.
 * This is separated for testability.
 * @param aiOutput The direct output from the Genkit prompt.
 * @returns The processed and filtered chat output.
 */
export async function processChatForTasks(aiOutput: ExtractTasksFromChatOutput | null | undefined): Promise<ExtractTasksFromChatOutput> {
  if (!aiOutput) {
    return {
      chatResponseText: "I processed your request, but couldn't generate a specific summary.",
      tasks: [],
      people: [],
    };
  }

  let filteredTasks: TaskType[] = [];
  if (aiOutput.tasks && aiOutput.tasks.length > 0) {
      filteredTasks = filterTasksRecursive(aiOutput.tasks);
  }

  return {
      chatResponseText: aiOutput.chatResponseText,
      sessionTitle: aiOutput.sessionTitle,
      tasks: filteredTasks,
      people: aiOutput.people || [],
  };
}

// This is the main function that will be called by the application.
// It wraps the Genkit flow and the processing logic.
export async function extractTasksFromChat(input: ExtractTasksFromChatInput): Promise<ExtractTasksFromChatOutput> {
  const promptInput = {
    ...input,
    existingTasksJSON: input.existingTasks ? JSON.stringify(input.existingTasks, null, 2) : undefined,
  };

  const { output } = await extractTasksPrompt(promptInput);

  return processChatForTasks(output);
}


// The Genkit flow definition. It now simply calls our main testable function.
const extractTasksFromChatFlow = ai.defineFlow(
  {
    name: 'extractTasksFromChatFlow',
    inputSchema: ExtractTasksFromChatInputSchema,
    outputSchema: ExtractTasksFromChatOutputSchema,
  },
  async (input) => extractTasksFromChat(input)
);
