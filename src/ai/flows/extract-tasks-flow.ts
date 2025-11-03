
// src/ai/flows/extract-tasks-flow.ts
'use server';
/**
 * @fileOverview This flow is responsible for general-purpose task extraction from a user's message.
 * It is used when no specific meeting transcript is provided. It can create a new task list
 * from scratch or modify an existing list based on the user's instructions.
 */

import { z } from 'zod';
import { ai } from '@/ai/genkit';
import { 
  TaskSchema, 
  ExtractTasksFromMessageInputSchema,
  type ExtractTasksFromMessageInput,
  ExtractTasksFromMessageOutputSchema,
  type ExtractTasksFromMessageOutput,
} from './schemas';
import { isValidTitle, filterTaskRecursive } from '@/lib/ai-utils';

// --- GENKIT PROMPT ---

// A helper schema to stringify the JSON task list for the prompt
const PromptInputSchema = ExtractTasksFromMessageInputSchema.extend({
    existingTasksJSON: z.string().optional(),
});

const extractTasksPrompt = ai.definePrompt({
  name: 'extractTasksFromMessagePrompt',
  input: { schema: PromptInputSchema },
  output: { schema: ExtractTasksFromMessageOutputSchema },
  prompt: `
You are an expert AI assistant focused on creating and managing tasks.

**Core Directives:**
- Your primary goal is to analyze the user's message and respond with a structured list of tasks.
- If the user's message is a simple greeting or question, still create at least one relevant task based on the implied intent.
- CRITICAL: Do not create tasks with empty or meaningless placeholder titles like "1.", "a)", or "Subtask". Every title must be descriptive.

{{#if existingTasks}}
**Scenario: Modifying an Existing Task List**
The user wants to add, remove, or change their current tasks.
-   **Current Task List (JSON):** \`\`\`json
{{{existingTasksJSON}}}
\`\`\`
-   **User's Request:** "{{{message}}}"
-   **Instructions:**
    1.  Analyze the user's request. It may refer to specific tasks by title. The request **only applies to the tasks it explicitly mentions**.
    2.  Apply the changes (add, remove, merge, reword, etc.) **only to the mentioned tasks**.
    3.  **CRITICAL**: Return the **complete, final, and updated** list of tasks in the \`tasks\` field. This list MUST include **all of the original tasks that were NOT mentioned** in the user's request. Do NOT omit any unmentioned tasks.
    4.  **CRITICAL**: Preserve all existing task properties and IDs unless the user explicitly asks to change them for a specific task.
    5.  Formulate a concise \`chatResponseText\` confirming the action. Example: "Done. I've updated the task list as you requested."

{{else}}
**Scenario: Creating a New Task List from Scratch**
The user provides a general request, a topic, or raw text.
-   **User's Input:** {{{message}}}
-   **Instructions:**
    1.  **CRITICAL: Generate Three Levels of Detail.** You must generate three complete, hierarchical task lists for the user's input and place them in the \`allTaskLevels\` object:
        *   \`allTaskLevels.light\`: Generate only top-level, high-level macro tasks. If you only generate a few (1-3) tasks, make their descriptions more detailed to provide a useful summary.
        *   \`allTaskLevels.medium\`: Generate the main tasks and one level of important sub-tasks.
        *   \`allTaskLevels.detailed\`: Generate a deep, hierarchical breakdown with multiple levels of granular sub-tasks.
    2.  **Set Primary Task List:** Based on the user's \`requestedDetailLevel\` ('light', 'medium', 'detailed'), copy the corresponding task list from \`allTaskLevels\` into the main \`tasks\` output field.
    3.  **Chat Response:** Formulate a concise \`chatResponseText\`.
    4.  {{#if isFirstMessage}}**Session Title:** Generate a short, descriptive \`sessionTitle\` for this new session.{{/if}}
{{/if}}

**Output Requirement:** Your final output MUST be a single, valid JSON object that strictly adheres to the provided output schema.
  `,
});

// --- GENKIT FLOW ---

const extractTasksFromMessageFlow = ai.defineFlow(
  {
    name: 'extractTasksFromMessageFlow',
    inputSchema: ExtractTasksFromMessageInputSchema,
    outputSchema: ExtractTasksFromMessageOutputSchema,
  },
  async (input) => {
    const promptInput = {
        ...input,
        existingTasksJSON: input.existingTasks ? JSON.stringify(input.existingTasks, null, 2) : undefined,
    };
    const { output } = await extractTasksPrompt(promptInput);

    if (!output) {
      throw new Error("AI failed to extract tasks from the message.");
    }
    
    // Filter out invalid tasks from all levels
    if (output.allTaskLevels) {
        output.allTaskLevels.light = (output.allTaskLevels.light || []).map(t => filterTaskRecursive(t)).filter(Boolean) as z.infer<typeof TaskSchema>[];
        output.allTaskLevels.medium = (output.allTaskLevels.medium || []).map(t => filterTaskRecursive(t)).filter(Boolean) as z.infer<typeof TaskSchema>[];
        output.allTaskLevels.detailed = (output.allTaskLevels.detailed || []).map(t => filterTaskRecursive(t)).filter(Boolean) as z.infer<typeof TaskSchema>[];
    }
    output.tasks = (output.tasks || []).map(t => filterTaskRecursive(t)).filter(Boolean) as z.infer<typeof TaskSchema>[];


    return output;
  }
);

/**
 * Wrapper function to be called from the orchestrator.
 */
export async function extractTasksFromMessage(input: ExtractTasksFromMessageInput): Promise<ExtractTasksFromMessageOutput> {
  return await extractTasksFromMessageFlow(input);
}
