"use strict";
// src/ai/flows/refine-tasks-flow.ts
'use server';
Object.defineProperty(exports, "__esModule", { value: true });
exports.refineTasks = refineTasks;
/**
 * @fileOverview This flow is specialized in refining or editing an existing set of tasks.
 * It's triggered when a user wants to break down a single task, or provides an instruction
 * to modify a specific selection of tasks. It returns the *complete, updated* task list.
 */
const zod_1 = require("zod");
const genkit_1 = require("@/ai/genkit");
const schemas_1 = require("./schemas");
// --- GENKIT PROMPT ---
// A helper schema to stringify the JSON task list for the prompt
const PromptInputSchema = schemas_1.RefineTasksInputSchema.extend({
    fullTaskListJSON: zod_1.z.string(),
    contextTaskJSON: zod_1.z.string().optional(),
    tasksToRefineJSON: zod_1.z.string().optional(),
});
const refineTasksPrompt = genkit_1.ai.definePrompt({
    name: 'refineTasksPrompt',
    models: [{ model: 'googleai/gemini-1.5-flash-latest' }],
    input: { schema: PromptInputSchema },
    output: { schema: schemas_1.RefineTasksOutputSchema },
    prompt: `
You are an expert AI assistant specializing in task refinement. Your goal is to intelligently modify an existing task list based on a user's specific instruction.

**CRITICAL DIRECTIVE:** You MUST return the **complete and final list of all tasks**. This includes all original tasks that were not affected by the user's request. Do not omit any tasks. Preserve the original IDs of all tasks unless you are merging them.

**Full Current Task List (for context):**
\`\`\`json
{{{fullTaskListJSON}}}
\`\`\`

{{#if contextTask}}
**Scenario: Breaking Down a Single Task**
- **Task to Break Down:** \`{{contextTask.title}}\`
- **User's Instruction:** "{{{instruction}}}"
- **Instructions:**
    1.  Generate a list of new sub-tasks for the provided "Task to Break Down".
    2.  Incorporate these new sub-tasks under the correct parent task within the full task list.
    3.  Return the complete, updated task list in the \`updatedTasks\` field.
    4.  Formulate a concise \`chatResponseText\`. Example: "Okay, I've broken down '{{contextTask.title}}' into sub-tasks."

{{else if tasksToRefine}}
**Scenario: Modifying a Specific Selection of Tasks**
- **Selected Tasks to Modify:**
\`\`\`json
{{{tasksToRefineJSON}}}
\`\`\`
- **User's Instruction:** "{{{instruction}}}"
- **Instructions:**
    1.  Analyze the user's instruction. It could be to merge, reword, add subtasks to, or delete the **selected tasks**.
    2.  Apply the changes **only to the selected tasks** within the context of the full task list.
    3.  Return the **complete, final, and updated** list of tasks in the \`updatedTasks\` field, including all original, unselected tasks.
    4.  Formulate a concise \`chatResponseText\` confirming the action. Example: "Done. I've updated the selected tasks as you requested."
{{/if}}

**Output Requirement:** Your final output MUST be a single, valid JSON object that strictly adheres to the provided output schema. Remember to return the entire task list.
  `,
});
// --- GENKIT FLOW ---
const refineTasksFlow = genkit_1.ai.defineFlow({
    name: 'refineTasksFlow',
    inputSchema: schemas_1.RefineTasksInputSchema,
    outputSchema: schemas_1.RefineTasksOutputSchema,
}, async (input) => {
    const promptInput = Object.assign(Object.assign({}, input), { fullTaskListJSON: JSON.stringify(input.fullTaskList, null, 2), contextTaskJSON: input.contextTask ? JSON.stringify(input.contextTask, null, 2) : undefined, tasksToRefineJSON: input.tasksToRefine ? JSON.stringify(input.tasksToRefine, null, 2) : undefined });
    const { output } = await refineTasksPrompt(promptInput);
    if (!output || !output.updatedTasks) {
        throw new Error("AI failed to refine the tasks.");
    }
    return output;
});
/**
 * Wrapper function to be called from the orchestrator.
 */
async function refineTasks(input) {
    return await refineTasksFlow(input);
}
//# sourceMappingURL=refine-tasks-flow.js.map