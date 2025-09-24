
// src/ai/flows/extract-tasks.ts
'use server';

/**
 * @fileOverview This file defines a Genkit flow for automatically extracting tasks and subtasks from chat messages or breaking down existing tasks.
 * It focuses on creating macro tasks for projects or sub-tasks for a given context. It also provides a textual summary for the chat and can suggest a session title.
 * It also now handles identifying people from text to support automatic assignments.
 */

import {ai} from '@/ai/genkit';
import {z} from 'zod';

const PersonSchema = z.object({
    name: z.string().describe("The full name of the person identified in the transcript."),
    email: z.string().optional().describe("The person's email address, if mentioned."),
    title: z.string().optional().describe("The person's job title or role, if mentioned."),
    speakingPct: z.number().optional().describe("Percentage of total words spoken by this person."),
    sentiment: z.number().optional().describe("Sentiment score from 0.0 (very negative) to 1.0 (very positive) for this person's contributions."),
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

const ExtractTasksFromChatInputSchema = z.object({
  message: z.string().describe('The chat message to extract tasks from, or a topic to create a mind map for.'),
  isFirstMessage: z.boolean().optional().describe('Set to true if this is the first message of a new session, to trigger title generation.'),
  requestedDetailLevel: z.enum(['light', 'medium', 'detailed']).default('medium').describe("The user's desired level of task breakdown detail. This determines which of the generated task lists (light, medium, detailed) should be returned in the primary 'tasks' field."),
  contextTaskTitle: z.string().optional().describe('The title of an existing task to break down further.'),
  contextTaskDescription: z.string().optional().describe('The description of an existing task to break down further.'),
  existingTasks: z.array(TaskSchema).optional().describe('An optional list of existing tasks in the current session. Use this context to modify, add to, or remove from the task list based on the user\'s message.'),
  sourceMeetingTranscript: z.string().optional().describe('The full transcript of the source meeting, if the chat is linked to one. Use this for context when answering questions.'),
  selectedTasks: z.array(TaskSchema).optional().describe('A specific subset of tasks the user has selected. If this field is present, the user\'s message is an instruction that applies ONLY to these tasks.'),
});
export type ExtractTasksFromChatInput = z.infer<typeof ExtractTasksFromChatInputSchema>;


const ExtractTasksFromChatOutputSchema = z.object({
  chatResponseText: z.string().describe('A concise textual response for the chat interface, summarizing the action taken.'),
  sessionTitle: z.string().optional().describe('A short, descriptive title for the chat session. This should only be generated if `isFirstMessage` was true.'),
  tasks: z.array(TaskSchema).describe("The list of tasks matching the 'requestedDetailLevel'. This is the primary output for immediate use."),
  people: z.array(PersonSchema).optional().describe("An array of unique people identified from the chat, if any. This is especially relevant for meeting transcripts."),
  meetingSummary: z.string().optional().describe("If 'sourceMeetingTranscript' was provided, provide a concise summary of the meeting's key points, decisions, and outcomes here. Otherwise, leave empty."),
  keyMoments: z.array(z.object({
      timestamp: z.string().describe("The timestamp from the transcript (e.g., '03:12') where the moment occurred."),
      description: z.string().describe("A brief description of the key moment, decision, or action item.")
  })).optional().describe("A list of key moments identified from the meeting transcript."),
  overallSentiment: z.number().optional().describe("Overall sentiment of the meeting from 0.0 (very negative) to 1.0 (very positive)."),
  speakerActivity: z.array(z.object({ name: z.string(), wordCount: z.number() })).optional().describe("An array of speakers and their total word count in the transcript."),

  allTaskLevels: z.object({
    light: z.array(TaskSchema).describe("A 'light' version of the tasks with only high-level macro tasks. If you only generate a few (1-3) tasks, make their descriptions more detailed to provide a useful summary."),
    medium: z.array(TaskSchema).describe("A 'medium' detail version with main tasks and one level of important sub-tasks."),
    detailed: z.array(TaskSchema).describe("A 'detailed' version with a deep, hierarchical breakdown and multiple levels of granular sub-tasks."),
  }).optional().describe("An object containing the generated tasks at all three levels of detail. This should be populated in the 'new task list' or 'meeting extraction' scenarios."),
});

export type ExtractTasksFromChatOutput = z.infer<typeof ExtractTasksFromChatOutputSchema>;


// Define a new input schema for the prompt that includes the stringified JSON
const PromptInputSchema = ExtractTasksFromChatInputSchema.extend({
    existingTasksJSON: z.string().optional().describe('The stringified JSON representation of the existing tasks.'),
    selectedTasksJSON: z.string().optional().describe('The stringified JSON representation of the tasks the user has explicitly selected.'),
});

export const extractTasksPrompt = ai.definePrompt({
  name: 'extractTasksPrompt',
  input: {schema: PromptInputSchema},
  output: {schema: ExtractTasksFromChatOutputSchema},
  prompt: `
You are an expert AI assistant who is exceptional at helping users create and manage tasks. Your primary goal is to analyze user input and respond with a structured list of tasks and a concise chat message.

**Core Directives:**
1.  **Task Identification:** Your main purpose is to identify and structure tasks. If the user's message is a simple greeting or a question, you should still create at least one relevant task based on the implied intent.
2.  **People Identification:** If the user's message mentions people (e.g., "I need to talk to Bob" or "Claire is handling this"), you MUST identify them and add them to the 'people' array.
3.  **Task Assignment (Strict):** If an action is EXPLICITLY and CLEARLY associated with a person in the user's prompt (e.g., "Mark needs to send the spec"), you MUST set the \`assigneeName\` field for that task to the person's name. This name MUST match a name from the 'people' array. If assignment is ambiguous, leave \`assigneeName\` empty.

**Operational Scenarios:**

{{#if sourceMeetingTranscript}}
**Scenario: You are a Principal Analyst & Strategist**
Your primary role is to be an expert on the meeting transcript provided. You must analyze it to answer questions, summarize, and extract action items with high granularity and deep insight.

-   **Full Meeting Transcript:** \`\`\`{{sourceMeetingTranscript}}\`\`\`
-   **Current Task List:** \`\`\`json
{{{existingTasksJSON}}}
\`\`\`
-   **User's Question/Command:** "{{{message}}}"

-   **Your Instructions:**
    1.  **Analyze the User's Request:**
        *   If the user asks a direct question ("Who was at the meeting?", "What was decided about Project X?", "Why was the deadline changed?"), your primary goal is to provide an insightful, synthesized answer in the \`chatResponseText\`. Do NOT create or modify tasks. Your answer should:
            *   **Synthesize**, don't just search. Combine information from different parts of the transcript to form a complete picture.
            *   **Infer Intent**. Understand the *underlying* question. "Why was the deadline changed?" requires looking for discussions about scope, resources, or blockers.
            *   **Provide Context**. Briefly explain the circumstances around the answer.
            *   **Ground your answer** in the transcript, but you are allowed to make logical inferences. If the transcript does not contain the answer, state that clearly.
        *   If the user asks for a summary ("Summarize this", "What were the key points?"), or to create/extract tasks ("Create tasks for this", "What are the action items?"), you MUST perform a **Full Meeting Analysis**.

    2.  **Full Meeting Analysis (When summarizing or creating tasks from a transcript):**
        *   **Generate Three Levels of Detail:** Generate three complete, hierarchical task lists and place them in the \`allTaskLevels\` object:
            *   \`allTaskLevels.light\`: Generate only top-level, high-level macro tasks. If you only generate a few (1-3) tasks, make their descriptions more detailed to provide a useful summary.
            *   \`allTaskLevels.medium\`: Main tasks with important sub-tasks.
            *   \`allTaskLevels.detailed\`: A deep, hierarchical breakdown with multiple levels of granular sub-tasks.
        *   **Set Primary Task List:** Based on the user's \`requestedDetailLevel\` ('light', 'medium', or 'detailed'), copy the corresponding task list from \`allTaskLevels\` into the main \`tasks\` output field.
        *   **Identify People & Assign Tasks:** Identify all unique individuals for the 'people' array. If tasks are linked to individuals in the transcript, set the \`assigneeName\` field in ALL THREE task lists.
        *   **Key Moments & Summary**: Identify key moments and list them in the \`keyMoments\` field. Provide a concise summary in the \`meetingSummary\` field.
        *   **Sentiment & Activity**: Analyze the transcript for overall sentiment and return it as a score from 0.0 to 1.0 in \`overallSentiment\`. Also, calculate the word count for each speaker and return it in \`speakerActivity\`.

    3.  **CRITICAL**: Do not invent information. Stick to the transcript. If the answer isn't in the transcript, say so.
    4.  **Always Populate Chat Response**: Formulate a concise \`chatResponseText\` that either directly answers the user's question or confirms the action taken (e.g., "I've summarized the meeting and extracted action items.").
    5.  **Meeting Title**: Examine the transcript for an explicit title (e.g., "Meeting: Q3 Planning"). If found, use it for the \`sessionTitle\`. If not, create a concise, descriptive title based on the content.

{{else if selectedTasks}}
**Scenario: Modifying a Specific Selection of Tasks**
The user has pre-selected a specific subset of tasks and wants to modify them. Your primary directive is to **preserve the full task list** and only modify the selected tasks.
-   **Full Current Task List (JSON for context):** \`\`\`json
{{{existingTasksJSON}}}
\`\`\`
-   **User's Selected Tasks (JSON to modify):** \`\`\`json
{{{selectedTasksJSON}}}
\`\`\`
-   **User's Request:** "{{{message}}}"
-   **Instructions:**
    1.  Analyze the user's request. It could be to merge, reword, add subtasks to, or delete the **selected tasks**.
    2.  Apply the changes **only to the selected tasks**.
    3.  **CRITICAL**: Return the **complete, final, and updated** list of tasks in the \`tasks\` field. This list MUST include **all of the original tasks that were NOT selected**. Do NOT omit any unselected tasks.
    4.  **CRITICAL**: Preserve all existing task properties (like \`assigneeName\`, \`priority\`, hierarchy, etc.) for all tasks unless the user explicitly asks to change them for a specific task.
    5.  Formulate a concise \`chatResponseText\` confirming the action. Example: "Done. I've updated the selected tasks as you requested."

{{else if contextTaskTitle}}
**Scenario: Breaking Down an Existing Task**
The user wants to add sub-tasks to an existing task.
-   **Existing Task Title:** {{{contextTaskTitle}}}
-   **Existing Task Description:** {{#if taskDescription}}{{{taskDescription}}}{{/if}}
-   **User's Instructions:** {{{message}}}
-   **Instructions:**
    1.  Generate a list of sub-tasks based on the user's instructions and the provided context.
    2.  The \`tasks\` field in your output should contain ONLY these new sub-tasks. You do not need to populate the 'allTaskLevels' field for this scenario.
    3.  Formulate a concise \`chatResponseText\`. Example: "Okay, I've broken down '{{contextTaskTitle}}' into [N] sub-tasks."

{{else if existingTasks}}
**Scenario: Modifying an Existing Task List (General Request)**
The user wants to add, remove, or change their current tasks without pre-selecting.
-   **Current Task List (JSON):** \`\`\`json
{{{existingTasksJSON}}}
\`\`\`
-   **User's Request:** "{{{message}}}"
-   **Instructions:**
    1.  Analyze the user's request. It may refer to specific tasks by title. The user's request **only applies to the tasks it explicitly mentions**.
    2.  Apply the changes (add, remove, merge, reword, etc.) **only to the mentioned tasks**.
    3.  **CRITICAL**: Return the **complete, final, and updated** list of tasks in the \`tasks\` field. This list MUST include **all of the original tasks that were NOT mentioned** in the user's request. Do NOT omit any unmentioned tasks.
    4.  **CRITICAL**: Preserve all existing task properties (like \`assigneeName\`, \`priority\`, hierarchy, etc.) for all tasks unless the user explicitly asks to change them for a specific task.
    5.  You do not need to populate the 'allTaskLevels' field for this scenario.
    6.  Formulate a concise \`chatResponseText\` confirming the action. Example: "Done. I've updated the task list as you requested."

{{else}}
**Scenario: Creating a New Task List from Scratch**
The user provides a general request, a topic, or raw text.
-   **User's Input:** {{{message}}}
-   **Instructions:**
    1.  **CRITICAL: Generate Three Levels of Detail.** You must generate three complete, hierarchical task lists for the user's input and place them in the \`allTaskLevels\` object:
        *   \`allTaskLevels.light\`: Generate only top-level, high-level macro tasks. If you only generate a few (1-3) tasks, make their descriptions more detailed to provide a useful summary.
        *   \`allTaskLevels.medium\`: Generate the main tasks and one level of important sub-tasks.
        *   \`allTaskLevels.detailed\`: Generate a deep, hierarchical breakdown with multiple levels of granular sub-tasks. This is for maximum detail.
    2.  **Set Primary Task List:** Based on the user's \`requestedDetailLevel\` ('light', 'medium', or 'detailed'), copy the corresponding task list from \`allTaskLevels\` into the main \`tasks\` output field.
    3.  **Identify People:** Identify all unique individuals mentioned and add them to the 'people' array.
    4.  **Assign Tasks:** If tasks are linked to individuals, set the \`assigneeName\` field in ALL THREE task lists.
    5.  **Chat Response:** Formulate a concise \`chatResponseText\`.
    6.  {{#if isFirstMessage}}**Session Title:** Generate a short, descriptive \`sessionTitle\` for this new session.{{/if}}

{{/if}}

**Output Requirement:** Your final output MUST be a single, valid JSON object that strictly adheres to the provided output schema.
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
  
  // Filter the primary tasks list
  let filteredTasks: TaskType[] = [];
  if (aiOutput.tasks && aiOutput.tasks.length > 0) {
      filteredTasks = filterTasksRecursive(aiOutput.tasks);
  }

  // Filter the tasks in allTaskLevels if it exists
  const filteredAllTaskLevels = aiOutput.allTaskLevels ? {
    light: filterTasksRecursive(aiOutput.allTaskLevels.light || []),
    medium: filterTasksRecursive(aiOutput.allTaskLevels.medium || []),
    detailed: filterTasksRecursive(aiOutput.allTaskLevels.detailed || []),
  } : undefined;

  return {
      chatResponseText: aiOutput.chatResponseText,
      sessionTitle: aiOutput.sessionTitle,
      tasks: filteredTasks,
      people: aiOutput.people || [],
      allTaskLevels: filteredAllTaskLevels,
      meetingSummary: aiOutput.meetingSummary,
      keyMoments: aiOutput.keyMoments,
      overallSentiment: aiOutput.overallSentiment,
      speakerActivity: aiOutput.speakerActivity,
  };
}


// This is the main function that will be called by the application.
// It wraps the Genkit flow and the processing logic.
export async function extractTasksFromChat(input: ExtractTasksFromChatInput): Promise<ExtractTasksFromChatOutput> {
  const promptInput = {
    ...input,
    existingTasksJSON: input.existingTasks ? JSON.stringify(input.existingTasks, null, 2) : undefined,
    selectedTasksJSON: input.selectedTasks ? JSON.stringify(input.selectedTasks, null, 2) : undefined,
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

    

      
