// src/ai/flows/process-pasted-content.ts
'use server';

/**
 * @fileOverview This file defines a Genkit flow for processing pasted text content.
 * It intelligently determines if the content is a meeting transcript or general text
 * and routes it to the appropriate AI flow for processing.
 */

import { ai } from '@/ai/genkit';
import { z } from 'zod';
import type { ExtractedTaskSchema } from '@/types/chat';
import type { Meeting } from '@/types/meeting';
import { extractTasksFromChat, type ExtractTasksFromChatInput, type ExtractTasksFromChatOutput } from './extract-tasks';
import { sanitizeTaskForFirestore } from '@/lib/firebase/firestore';

// Include detail level in the input schema
const ProcessPastedContentInputSchema = z.object({
  pastedText: z.string().describe('The text content pasted by the user.'),
  requestedDetailLevel: z.enum(['light', 'medium', 'detailed']).default('medium').describe("The user's desired level of task breakdown detail."),
});
export type ProcessPastedContentInput = z.infer<typeof ProcessPastedContentInputSchema>;

// The output schema now can return either a meeting object OR general tasks
const ProcessPastedContentOutputSchema = z.object({
  isMeeting: z.boolean().describe('Indicates if the content was processed as a meeting transcript.'),
  tasks: z.array(z.custom<ExtractTasksFromChatOutput['tasks'][0]>()).optional().describe('The tasks extracted from general text.'),
  people: z.array(z.custom<ExtractTasksFromChatOutput['people'][0]>()).optional().describe("An array of unique people identified from the content."),
  titleSuggestion: z.string().describe('A suggested title for the new session/plan based on the content.'),
  meeting: z.object({
      originalTranscript: z.string(),
      summary: z.string().describe("A concise summary of the meeting's key points, decisions, and outcomes."),
      attendees: z.array(z.custom<ExtractTasksFromChatOutput['people'][0]>()),
      extractedTasks: z.array(z.custom<ExtractTasksFromChatOutput['tasks'][0]>()), // These will be set based on granularity
      title: z.string(),
      // Adding all task levels to the meeting object
      allTaskLevels: z.object({
        light: z.array(z.custom<ExtractTasksFromChatOutput['tasks'][0]>()),
        medium: z.array(z.custom<ExtractTasksFromChatOutput['tasks'][0]>()),
        detailed: z.array(z.custom<ExtractTasksFromChatOutput['tasks'][0]>()),
      }).optional(),
  }).optional().describe('A structured meeting object, returned ONLY if the content is identified as a meeting transcript.'),
  allTaskLevels: z.object({
    light: z.array(z.custom<ExtractTasksFromChatOutput['tasks'][0]>()),
    medium: z.array(z.custom<ExtractTasksFromChatOutput['tasks'][0]>()),
    detailed: z.array(z.custom<ExtractTasksFromChatOutput['tasks'][0]>()),
  }).optional(),
});

export type ProcessPastedContentOutput = z.infer<typeof ProcessPastedContentOutputSchema>;


// The exported function will now return a more complex object
export async function processPastedContent(input: ProcessPastedContentInput): Promise<{
    tasks: ExtractedTaskSchema[],
    people: ExtractTasksFromChatOutput['people'],
    titleSuggestion: string,
    isMeeting: boolean,
    allTaskLevels?: ExtractTasksFromChatOutput['allTaskLevels'],
    meeting?: Omit<Meeting, 'id' | 'userId' | 'createdAt' | 'lastActivityAt' | 'chatSessionId' | 'planningSessionId'>
}> {
  const result = await processPastedContentFlow(input);
  
  if (result.isMeeting && result.meeting) {
    // The main 'tasks' are already set by the flow based on granularity.
    // We just need to sanitize them.
    const meetingTasks = result.meeting.extractedTasks.map(t => sanitizeTaskForFirestore(t as ExtractedTaskSchema));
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
        }
    }
  }

  // Fallback for non-meeting styles
  const generalTasks = (result.tasks || []).map(t => sanitizeTaskForFirestore(t as ExtractedTaskSchema));
  return {
    tasks: generalTasks,
    people: result.people || [],
    titleSuggestion: result.titleSuggestion,
    isMeeting: false,
    allTaskLevels: result.allTaskLevels,
  };
}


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

const processPastedContentFlow = ai.defineFlow(
    {
        name: 'processPastedContentFlow',
        inputSchema: ProcessPastedContentInputSchema,
        outputSchema: ProcessPastedContentOutputSchema,
    },
    async (input): Promise<ProcessPastedContentOutput> => {
        
        const { output: classification } = await contentClassifierPrompt({ pastedText: input.pastedText });
        
        const isMeeting = classification?.contentType === 'meeting_transcript';

        // ALWAYS use the powerful extractTasksFromChat flow.
        // This is the unified entry point.
        const taskResult = await extractTasksFromChat({
            message: input.pastedText,
            isFirstMessage: true, // Assume pasted content starts a new "session"
            sourceMeetingTranscript: isMeeting ? input.pastedText : undefined, // Provide transcript if it is a meeting
            requestedDetailLevel: input.requestedDetailLevel, // Pass through the requested granularity
        });
        
        if (!taskResult) {
            throw new Error("AI failed to process the pasted content.");
        }

        if (isMeeting) {
            const meetingTitle = taskResult.sessionTitle || `Meeting: ${input.pastedText.substring(0, 50)}...`;
            return {
                isMeeting: true,
                titleSuggestion: meetingTitle,
                people: taskResult.people || [],
                tasks: taskResult.tasks || [], // This list is now correctly based on granularity
                allTaskLevels: taskResult.allTaskLevels,
                meeting: {
                    originalTranscript: input.pastedText,
                    summary: taskResult.meetingSummary || taskResult.chatResponseText, // Prioritize the real summary
                    attendees: taskResult.people || [],
                    extractedTasks: taskResult.tasks || [], // This list is also based on granularity
                    title: meetingTitle,
                    allTaskLevels: taskResult.allTaskLevels, // Store all levels
                }
            };
        }

        // For general text
        return {
            isMeeting: false,
            tasks: taskResult.tasks,
            people: taskResult.people,
            titleSuggestion: taskResult.sessionTitle || 'New Plan from Paste',
            allTaskLevels: taskResult.allTaskLevels,
        };
    }
);
