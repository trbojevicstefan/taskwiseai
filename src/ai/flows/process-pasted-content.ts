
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

// IMPORTANT: Use the current Google Genkit plugin package name.
import { googleAI } from '@genkit-ai/googleai';

// Centralize the model reference used for quick, cheap classification.
const CLASSIFIER_MODEL = googleAI('gemini-1.5-flash-latest'); // or 'googleai/gemini-2.5-flash'

/**
 * Lightweight classifier that calls ai.generate with an explicit model + schema.
 * This avoids "Must supply a model" errors if no default is configured on `ai`.
 */
async function classifyPastedText(pastedText: string): Promise<{
  contentType: 'meeting_transcript' | 'general_text';
}> {
  const ClassificationSchema = z.object({
    contentType: z.enum(['meeting_transcript', 'general_text']),
  });

  const { output } = await ai.generate({
    model: CLASSIFIER_MODEL,
    // System-style instruction to keep the model focused and deterministic.
    system:
      "You are a classifier. Respond ONLY with valid JSON matching the provided schema.",
    prompt: `
Analyze the following text and classify it as either a 'meeting_transcript' or 'general_text'.

- A 'meeting_transcript' typically contains dialogue, speaker labels (like "Name:", "Speaker 1:"), action items, or mentions of syncing up.
- 'general_text' is anything else, like a list of ideas, a project brief, an article, or a single topic.

Text to classify:
"""
${pastedText}
"""
Return JSON only.
    `,
    output: { schema: ClassificationSchema },
  });

  // If schema parsing fails, default to general_text (safe fallback).
  return output ?? { contentType: 'general_text' };
}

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
    // --- FIX: classify with an explicit model so generate() always has one ---
    const classification = await classifyPastedText(input.pastedText);
    const isMeeting = classification?.contentType === 'meeting_transcript';

    // ALWAYS use the powerful extractTasksFromChat flow.
    // This is the unified entry point.
    const taskResult: OrchestratorOutput = await extractTasksFromChat({
      message: input.pastedText,
      isFirstMessage: true, // Assume pasted content starts a new "session"
      sourceMeetingTranscript: isMeeting ? input.pastedText : undefined, // Provide transcript if it is a meeting
      requestedDetailLevel: input.requestedDetailLevel, // Pass through the requested granularity
    });

    if (!taskResult) {
      throw new Error('AI failed to process the pasted content.');
    }

    if (isMeeting) {
      const meetingTitle =
        taskResult.sessionTitle ||
        `Meeting: ${input.pastedText.substring(0, 50)}...`;
      return {
        isMeeting: true,
        titleSuggestion: meetingTitle,
        people: taskResult.people || [],
        tasks: taskResult.tasks || [], // Based on granularity
        allTaskLevels: taskResult.allTaskLevels,
        meeting: {
          originalTranscript: input.pastedText,
          summary: taskResult.meetingSummary || taskResult.chatResponseText, // Prioritize the real summary
          attendees: taskResult.people || [],
          extractedTasks: taskResult.tasks || [], // Based on granularity
          title: meetingTitle,
          allTaskLevels: taskResult.allTaskLevels, // Store all levels
        },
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
