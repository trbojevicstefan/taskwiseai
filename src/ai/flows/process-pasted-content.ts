
'use server';

/**
 * @fileOverview This file defines a Genkit flow for processing pasted text content.
 * It intelligently determines if the content is a meeting transcript or general text
 * and routes it to the appropriate AI flow for processing.
 */

import { ai } from '@/ai/genkit';
import { z } from 'zod';
import {
  type OrchestratorInput,
  type OrchestratorOutput,
  ProcessPastedContentInputSchema,
  type ProcessPastedContentInput,
  ProcessPastedContentOutputSchema,
  type ProcessPastedContentOutput,
} from './schemas';
import { extractTasksFromChat } from './extract-tasks';
import { sanitizeTaskForFirestore } from '@/lib/firebase/firestore';
import type { ExtractedTaskSchema } from '@/types/chat';
import type { Meeting } from '@/types/meeting';


const contentClassifierPrompt = ai.definePrompt({
    name: 'contentClassifierPrompt',
    input: { schema: z.object({ pastedText: z.string() }) },
    output: { schema: z.object({ contentType: z.enum(['meeting_transcript', 'general_text']) }) },
    prompt: `
    Analyze the following text and classify it as either a 'meeting_transcript' or 'general_text'.

    - A 'meeting_transcript' typically contains dialogue, speaker labels (like "Name:", "Speaker 1:"), action items, or mentions of syncing up.
    - 'general_text' is anything else, like a list of ideas, a project brief, an article, or a single topic.

    Text to classify:
    """
    {{{pastedText}}}
    """
    `,
});

// The exported function will now return a more complex object
export async function processPastedContent(
  input: ProcessPastedContentInput
): Promise<{
  tasks: ExtractedTaskSchema[];
  people: OrchestratorOutput['people'];
  titleSuggestion: string;
  isMeeting: boolean;
  allTaskLevels?: OrchestratorOutput['allTaskLevels'];
  meeting?: Omit<
    Meeting,
    'id' | 'userId' | 'createdAt' | 'lastActivityAt' | 'chatSessionId' | 'planningSessionId'
  >;
}> {
  const result = await processPastedContentFlow(input);

  if (result.isMeeting && result.meeting) {
    // The main 'tasks' are already set by the flow based on granularity.
    // We just need to sanitize them.
    const meetingTasks = (result.meeting.extractedTasks || []).map((t) =>
      sanitizeTaskForFirestore(t as ExtractedTaskSchema)
    );
    return {
      tasks: meetingTasks,
      people: result.meeting.attendees,
      titleSuggestion: result.meeting.title,
      isMeeting: true,
      allTaskLevels: result.allTaskLevels,
      meeting: {
        ...result.meeting,
        extractedTasks: meetingTasks,
        allTaskLevels: result.allTaskLevels, // Pass all levels through
      },
    };
  }

  // Fallback for non-meeting styles
  const generalTasks = (result.tasks || []).map((t) =>
    sanitizeTaskForFirestore(t as ExtractedTaskSchema)
  );
  return {
    tasks: generalTasks,
    people: result.people || [],
    titleSuggestion: result.titleSuggestion,
    isMeeting: false,
    allTaskLevels: result.allTaskLevels,
  };
}

const processPastedContentFlow = ai.defineFlow(
    {
        name: 'processPastedContentFlow',
        inputSchema: ProcessPastedContentInputSchema,
        outputSchema: ProcessPastedContentOutputSchema,
    },
    async (input): Promise<ProcessPastedContentOutput> => {
        
        const { output: classification } = await contentClassifierPrompt({ pastedText: input.pastedText });
        
        const isMeeting = classification?.contentType === 'meeting_transcript';

        // This is the unified entry point. It's safe to always provide a sourceMeetingTranscript
        // because the orchestrator inside extractTasksFromChat will correctly route the request
        // based on this context.
        const orchestratorInput: OrchestratorInput = {
            message: input.pastedText,
            isFirstMessage: true, // This is key for triggering the right logic path
            sourceMeetingTranscript: input.pastedText, // Always provide the text as potential transcript
            requestedDetailLevel: input.requestedDetailLevel,
        };
        
        const taskResult: OrchestratorOutput = await extractTasksFromChat(orchestratorInput);
        
        if (!taskResult) {
            throw new Error("AI failed to process the pasted content.");
        }

        if (isMeeting && taskResult.allTaskLevels) {
            const meetingTitle =
                taskResult.sessionTitle ||
                `Meeting: ${input.pastedText.substring(0, 50)}...`;

            // The main tasks are now correctly selected based on the requested detail level
            const primaryTasks = taskResult.allTaskLevels[input.requestedDetailLevel] || [];

            // **THE FIX**: Combine attendees and mentioned people into one list
            const allPeople = [...(taskResult.people || []), ...(taskResult.mentionedPeople || [])];
            // De-duplicate the combined list
            const uniquePeople = Array.from(new Map(allPeople.map(p => [p.name.toLowerCase(), p])).values());

            return {
                isMeeting: true,
                titleSuggestion: meetingTitle,
                people: uniquePeople,
                tasks: primaryTasks, // Use the correct task list here
                allTaskLevels: taskResult.allTaskLevels,
                meeting: {
                    originalTranscript: input.pastedText,
                    summary: taskResult.meetingSummary || taskResult.chatResponseText || '',
                    attendees: uniquePeople, // Save the combined, unique list
                    extractedTasks: primaryTasks, // Ensure meeting object also gets the correct list
                    title: meetingTitle,
                    allTaskLevels: taskResult.allTaskLevels, // Store all levels
                }
            };
        }

        // For general text, the orchestrator would have taken the non-meeting path.
        return {
            isMeeting: false,
            tasks: taskResult.tasks,
            people: taskResult.people || [],
            titleSuggestion: taskResult.sessionTitle || 'New Plan from Paste',
            allTaskLevels: taskResult.allTaskLevels,
        };
    }
);
