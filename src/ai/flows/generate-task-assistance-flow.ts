
'use server';
/**
 * @fileOverview AI flow for providing assistance on a given task, including potential obstacles, solution strategies, and research prompts.
 *
 * - generateTaskAssistance - A function that takes task details and returns helpful assistance.
 * - GenerateTaskAssistanceInput - The input type for the generateTaskAssistance function.
 * - GenerateTaskAssistanceOutput - The return type for the generateTaskAssistance function.
 */

import {ai} from '@/ai/genkit';
import {z} from 'genkit';

const GenerateTaskAssistanceInputSchema = z.object({
  taskTitle: z.string().describe('The title of the task for which assistance is requested.'),
  taskDescription: z.string().optional().describe('The detailed description of the task, if available.'),
});
export type GenerateTaskAssistanceInput = z.infer<typeof GenerateTaskAssistanceInputSchema>;

const GenerateTaskAssistanceOutputSchema = z.object({
  assistanceMarkdown: z.string().describe('The AI-generated assistance in markdown format. This should include sections for potential obstacles, solution strategies, and key questions or research pointers.'),
});
export type GenerateTaskAssistanceOutput = z.infer<typeof GenerateTaskAssistanceOutputSchema>;

export async function generateTaskAssistance(input: GenerateTaskAssistanceInput): Promise<GenerateTaskAssistanceOutput> {
  return generateTaskAssistanceFlow(input);
}

const taskAssistancePrompt = ai.definePrompt({
  name: 'taskAssistancePrompt',
  models: [{ model: 'googleai/gemini-1.5-flash-latest' }],
  input: {schema: GenerateTaskAssistanceInputSchema},
  output: {schema: GenerateTaskAssistanceOutputSchema},
  prompt: `You are a helpful AI assistant and an expert project coach. A user is looking for help with the following task:

Task Title: {{{taskTitle}}}
{{#if taskDescription}}
Task Description: {{{taskDescription}}}
{{/if}}

Based on this task, please provide assistance by outlining:
1.  **Potential Obstacles:** What are 2-3 common challenges or roadblocks someone might encounter when trying to complete this type of task?
2.  **Suggested Strategies:** Offer 2-3 high-level strategies or approaches to tackle this task effectively or overcome the identified obstacles.
3.  **Key Questions / Research Pointers:** Suggest 2-3 specific questions the user could ask themselves or research areas they could explore to gain clarity or find solutions related to this task.

Format your entire response as a single markdown string. Use headings for each section (e.g., "### Potential Obstacles").
Keep your advice concise, actionable, and generally applicable.
`,
});

const generateTaskAssistanceFlow = ai.defineFlow(
  {
    name: 'generateTaskAssistanceFlow',
    inputSchema: GenerateTaskAssistanceInputSchema,
    outputSchema: GenerateTaskAssistanceOutputSchema,
  },
  async (input) => {
    const {output} = await taskAssistancePrompt(input);
    if (!output?.assistanceMarkdown) {
      return { assistanceMarkdown: "Could not generate task assistance at this time. Please try rephrasing or try again later." };
    }
    return output;
  }
);
