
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
import { extractTasksFromChat } from './extract-tasks';

const ProcessPastedContentInputSchema = z.object({
  pastedText: z.string().describe('The text content pasted by the user.'),
});
export type ProcessPastedContentInput = z.infer<typeof ProcessPastedContentInputSchema>;

// This remains for non-meeting styles
const BaseTaskSchema = z.object({
  title: z.string().describe('The meaningful and descriptive title of the task.'),
  description: z.string().optional().describe('A more detailed description of the task.'),
  priority: z.enum(['high', 'medium', 'low']).default('medium').describe('The priority of the task.'),
  dueAt: z.string().optional().describe('The due date and time for the task in ISO 8601 format, if mentioned.'),
  assigneeName: z.string().optional().describe("The name of the person this task is assigned to. This MUST match a name from the 'people' array if the task is assigned.")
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
  isMeeting: z.boolean().describe('Indicates if the content was processed as a meeting transcript.'),
  tasks: z.array(LocalTaskSchema).optional().describe('The tasks extracted from general text.'),
  people: z.array(PersonSchema).optional().describe("An array of unique people identified from the content."),
  titleSuggestion: z.string().describe('A suggested title for the new session/plan based on the content.'),
  meeting: z.object({
      originalTranscript: z.string(),
      summary: z.string().describe("A concise summary of the meeting's key points, decisions, and outcomes."),
      attendees: z.array(PersonSchema),
      extractedTasks: z.array(LocalTaskSchema),
      title: z.string(),
  }).optional().describe('A structured meeting object, returned ONLY if the content is identified as a meeting transcript.'),
});

export type ProcessPastedContentOutput = z.infer<typeof ProcessPastedContentOutputSchema>;


// The exported function will now return a more complex object
export async function processPastedContent(input: ProcessPastedContentInput): Promise<{
    tasks: ExtractedTaskSchema[],
    people: PersonSchema[],
    titleSuggestion: string,
    isMeeting: boolean,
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
        assigneeName: (task as any).assigneeName || null,
        assignee: null,
    }));
  };
  
  if (result.isMeeting && result.meeting) {
    const meetingTasks = convertToExtractedTaskSchema(result.meeting.extractedTasks);
    return {
        tasks: meetingTasks,
        people: result.meeting.attendees,
        titleSuggestion: result.meeting.title,
        isMeeting: true,
        meeting: {
            ...result.meeting,
            extractedTasks: meetingTasks,
        }
    }
  }

  // Fallback for non-meeting styles
  const generalTasks = convertToExtractedTaskSchema(result.tasks || []);
  return {
    tasks: generalTasks,
    people: result.people || [],
    titleSuggestion: result.titleSuggestion,
    isMeeting: false,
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
        // We now ask it for a real summary if it's a meeting.
        const taskResult = await extractTasksFromChat({
            message: input.pastedText,
            isFirstMessage: true, // Assume pasted content starts a new "session"
            isMeetingTranscript: isMeeting, // Tell the next flow it's a meeting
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
                tasks: [], // No general tasks when it's a meeting
                meeting: {
                    originalTranscript: input.pastedText,
                    summary: taskResult.meetingSummary || taskResult.chatResponseText, // Prioritize the real summary
                    attendees: taskResult.people || [],
                    extractedTasks: taskResult.tasks || [], 
                    title: meetingTitle,
                }
            };
        }

        // For general text
        return {
            isMeeting: false,
            tasks: taskResult.tasks,
            people: taskResult.people,
            titleSuggestion: taskResult.sessionTitle || 'New Plan from Paste'
        };
    }
);
