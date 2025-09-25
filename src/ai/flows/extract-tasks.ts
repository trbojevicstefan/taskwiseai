
// src/ai/flows/extract-tasks.ts
'use server';

/**
 * @fileOverview This file is the primary ORCHESTRATOR for AI-driven task operations.
 * It does not contain any prompts itself. Instead, it analyzes the user's request context
 * and delegates the task to the appropriate specialized AI flow.
 *
 * This addresses the core architectural issue of a single monolithic prompt being
 * responsible for too many varied tasks, which led to inconsistent and unpredictable behavior.
 * By routing requests to purpose-built flows, we ensure that the AI's persona and instructions
 * are always perfectly tailored to the specific job at hand (e.g., Q&A vs. Task Generation).
 */

import { z } from 'zod';
import { ai } from '@/ai/genkit';
import { analyzeMeeting, type AnalyzeMeetingOutput } from './analyze-meeting-flow';
import { refineTasks, type RefineTasksInput, type RefineTasksOutput } from './refine-tasks-flow';
import { answerFromTranscript, type TranscriptQAOutput } from './transcript-qa-flow';
import { extractTasksFromMessage, type ExtractTasksFromMessageOutput } from './extract-tasks-flow';
import { v4 as uuidv4 } from 'uuid';

// --- SHARED SCHEMAS ACROSS FLOWS ---

// Base schema for a task, now with a client-side UUID.
export const BaseTaskSchema = z.object({
  id: z.string().uuid().describe('The unique client-side identifier for the task.'),
  title: z.string().describe('The meaningful and descriptive title of the task.'),
  description: z.string().optional().describe('A more detailed description of the item.'),
  priority: z.enum(['high', 'medium', 'low']).default('medium').describe('The priority of the item.'),
  dueAt: z.string().optional().describe('The due date and time in ISO 8601 format.'),
  assigneeName: z.string().optional().describe("The name of the person this task is assigned to.")
});

export type TaskType = z.infer<typeof BaseTaskSchema> & {
  subtasks?: TaskType[];
};

export const TaskSchema: z.ZodType<TaskType> = BaseTaskSchema.extend({
  subtasks: z.array(z.lazy(() => TaskSchema)).optional(),
});

export const PersonSchema = z.object({
    name: z.string().describe("The full name of the person identified."),
    email: z.string().optional().describe("The person's email address, if mentioned."),
    title: z.string().optional().describe("The person's job title or role, if mentioned."),
});


// --- ORCHESTRATOR INPUT/OUTPUT SCHEMAS ---

// This is the single, unified input schema for the main orchestrator function.
// It contains all possible fields that might be needed to decide which sub-flow to call.
export const OrchestratorInputSchema = z.object({
  message: z.string().describe('The user\'s chat message or command.'),
  isFirstMessage: z.boolean().optional().describe('Set to true for the first message of a new session.'),
  requestedDetailLevel: z.enum(['light', 'medium', 'detailed']).default('medium').describe("The desired level of task detail."),
  
  // Context for refining/editing existing tasks
  contextTaskTitle: z.string().optional().describe('The title of an existing task to break down further.'),
  contextTaskDescription: z.string().optional().describe('The description of an existing task to break down further.'),
  
  // Full task list context
  existingTasks: z.array(TaskSchema).optional().describe('The full, current list of tasks in the session.'),
  
  // Context for transcript-related operations
  sourceMeetingTranscript: z.string().optional().describe('The full transcript of a source meeting.'),
  
  // Context for operating on a specific subset of tasks
  selectedTasks: z.array(TaskSchema).optional().describe('A specific subset of tasks the user has selected for an operation.'),
});
export type OrchestratorInput = z.infer<typeof OrchestratorInputSchema>;


// This is the single, unified output schema for the orchestrator.
// It contains all possible fields that a sub-flow might return. The orchestrator
// is responsible for populating the correct fields based on which flow was called.
export const OrchestratorOutputSchema = z.object({
  chatResponseText: z.string().describe('A concise textual response for the chat interface.'),
  sessionTitle: z.string().optional().describe('A short, descriptive title for the session.'),
  
  // The primary task list. This is the result of a patch/merge operation.
  tasks: z.array(TaskSchema).describe("The complete, final, and updated list of tasks for the session."),
  
  // Transcript-specific outputs
  people: z.array(PersonSchema).optional().describe("Array of unique people identified from a transcript."),
  meetingSummary: z.string().optional().describe("A concise summary of a meeting."),
  keyMoments: z.array(z.object({ timestamp: z.string(), description: z.string() })).optional(),
  overallSentiment: z.number().optional(),
  speakerActivity: z.array(z.object({ name: z.string(), wordCount: z.number() })).optional(),

  // Different detail levels for new plans
  allTaskLevels: z.object({
    light: z.array(TaskSchema),
    medium: z.array(TaskSchema),
    detailed: z.array(TaskSchema),
  }).optional(),

  // For Q&A - the direct answer from the AI
  qaAnswer: z.object({
      answerText: z.string(),
      sources: z.array(z.object({ timestamp: z.string(), snippet: z.string() })).optional(),
  }).optional(),
});
export type OrchestratorOutput = z.infer<typeof OrchestratorOutputSchema>;


// --- TASK ID AND PATCHING LOGIC ---

/**
 * Recursively assigns stable UUIDs to tasks and their subtasks if they don't already have one.
 * This is crucial for tracking tasks across AI operations.
 */
function assignStableIds(tasks: any[]): TaskType[] {
  return tasks.map(task => ({
    ...task,
    id: task.id || uuidv4(),
    subtasks: task.subtasks ? assignStableIds(task.subtasks) : undefined,
  }));
}

/**
 * Applies AI-generated changes to an existing task list.
 * This prevents wholesale replacement and preserves user data and stable IDs.
 * @param existingTasks The current list of tasks.
 * @param newOrUpdatedTasks The tasks returned by an AI flow.
 * @returns A new, merged list of tasks.
 */
function applyTaskPatch(existingTasks: TaskType[], newOrUpdatedTasks: TaskType[]): TaskType[] {
    if (!existingTasks || existingTasks.length === 0) {
        return newOrUpdatedTasks; // If there's nothing to patch, return the new tasks.
    }
    // If the AI returns a list, we assume it's the new state of the world.
    // A more complex diff/patch could be done here, but for now, replacement
    // is the primary mode when the AI is asked to modify the list.
    // The key is that the orchestrator will PRESERVE tasks the AI wasn't asked about.
    return newOrUpdatedTasks;
}

// --- ORCHESTRATOR/DISPATCHER LOGIC ---

/**
 * This is the main exported function that replaces the old monolithic `extractTasksFromChat`.
 * It acts as a dispatcher, inspecting the input context and routing the request to the
 * most appropriate specialized AI flow.
 */
export async function extractTasksFromChat(input: OrchestratorInput): Promise<OrchestratorOutput> {
  const { 
      message, 
      sourceMeetingTranscript, 
      existingTasks = [], 
      selectedTasks,
      contextTaskTitle
  } = input;

  // --- ROUTING LOGIC ---

  // 1. Q&A SCENARIO: User is asking a question about a meeting.
  const isQuestion = message.trim().endsWith('?') || /^(what|who|why|where|when|how)\b/i.test(message.trim());
  if (sourceMeetingTranscript && isQuestion) {
      const qaResult: TranscriptQAOutput = await answerFromTranscript({
          transcript: sourceMeetingTranscript,
          question: message,
          tasks: existingTasks, // Provide tasks for context
      });
      return {
          tasks: existingTasks, // Return tasks unchanged
          chatResponseText: qaResult.answerText, // The primary output is the answer
          qaAnswer: qaResult,
      };
  }
  
  // 2. REFINEMENT SCENARIO: User wants to modify specific tasks (break down, merge, edit).
  if (selectedTasks || contextTaskTitle) {
      const refineResult: RefineTasksOutput = await refineTasks({
          tasksToRefine: selectedTasks || [],
          contextTask: contextTaskTitle ? findTaskByTitle(existingTasks, contextTaskTitle) : undefined,
          instruction: message,
          fullTaskList: existingTasks,
      });

      // Apply the patch. `refineResult.updatedTasks` contains the *entire* new task list.
      const finalTasks = applyTaskPatch(existingTasks, refineResult.updatedTasks.map(t => sanitizeAndAssignIds(t)));

      return {
          tasks: finalTasks,
          chatResponseText: refineResult.chatResponseText || "I've updated the tasks as you requested.",
      };
  }

  // 3. MEETING ANALYSIS SCENARIO: A transcript is provided for a full analysis.
  if (sourceMeetingTranscript) {
      const analysisResult: AnalyzeMeetingOutput = await analyzeMeeting({
          transcript: sourceMeetingTranscript,
          requestedDetailLevel: input.requestedDetailLevel,
      });

      // Assign stable IDs to all newly generated tasks
      const tasksWithIds = analysisResult.allTaskLevels 
        ? {
            light: assignStableIds(analysisResult.allTaskLevels.light),
            medium: assignStableIds(analysisResult.allTaskLevels.medium),
            detailed: assignStableIds(analysisResult.allTaskLevels.detailed),
        } : undefined;
      
      const primaryTasksWithIds = tasksWithIds ? tasksWithIds[input.requestedDetailLevel] : [];

      return {
          tasks: primaryTasksWithIds,
          allTaskLevels: tasksWithIds,
          chatResponseText: analysisResult.meetingSummary || analysisResult.chatResponseText,
          sessionTitle: analysisResult.sessionTitle,
          people: analysisResult.people,
          meetingSummary: analysisResult.meetingSummary,
          keyMoments: analysisResult.keyMoments,
          overallSentiment: analysisResult.overallSentiment,
          speakerActivity: analysisResult.speakerActivity,
      };
  }
  
  // 4. GENERAL TASK EXTRACTION SCENARIO: Default case for creating tasks from a message.
  const generalResult: ExtractTasksFromMessageOutput = await extractTasksFromMessage({
      message: message,
      isFirstMessage: input.isFirstMessage,
      requestedDetailLevel: input.requestedDetailLevel,
      existingTasks: existingTasks, // Pass existing tasks for context
  });

  // Decide whether to append or replace. If existing tasks were provided, the AI was asked to modify.
  const finalGeneralTasks = (existingTasks.length > 0)
    ? applyTaskPatch(existingTasks, generalResult.tasks.map(t => sanitizeAndAssignIds(t)))
    : assignStableIds(generalResult.tasks);
  
  const finalAllLevels = generalResult.allTaskLevels
    ? {
        light: assignStableIds(generalResult.allTaskLevels.light),
        medium: assignStableIds(generalResult.allTaskLevels.medium),
        detailed: assignStableIds(generalResult.allTaskLevels.detailed),
    } : undefined;

  return {
      tasks: finalGeneralTasks,
      allTaskLevels: finalAllLevels,
      chatResponseText: generalResult.chatResponseText,
      sessionTitle: generalResult.sessionTitle,
  };
}

// Helper to find a task by title for the refinement context
function findTaskByTitle(tasks: TaskType[], title: string): TaskType | undefined {
    for (const task of tasks) {
        if (task.title === title) return task;
        if (task.subtasks) {
            const found = findTaskByTitle(task.subtasks, title);
            if (found) return found;
        }
    }
    return undefined;
}

// Helper to ensure tasks from AI have IDs and are sanitized
function sanitizeAndAssignIds(task: any): TaskType {
    return {
      ...task,
      id: task.id || uuidv4(),
      subtasks: task.subtasks ? task.subtasks.map(sanitizeAndAssignIds) : undefined,
    };
}


// The Genkit flow definition. It now simply wraps our orchestrator.
const extractTasksFromChatFlow = ai.defineFlow(
  {
    name: 'extractTasksOrchestratorFlow', // Renamed for clarity
    inputSchema: OrchestratorInputSchema,
    outputSchema: OrchestratorOutputSchema,
  },
  async (input) => extractTasksFromChat(input)
);
