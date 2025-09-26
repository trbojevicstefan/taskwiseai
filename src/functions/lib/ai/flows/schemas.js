"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.ProcessPastedContentOutputSchema = exports.ProcessPastedContentInputSchema = exports.TranscriptQAOutputSchema = exports.TranscriptQAInputSchema = exports.RefineTasksOutputSchema = exports.RefineTasksInputSchema = exports.OrchestratorOutputSchema = exports.OrchestratorInputSchema = exports.ExtractTasksFromMessageOutputSchema = exports.ExtractTasksFromMessageInputSchema = exports.AnalyzeMeetingOutputSchema = exports.AnalyzeMeetingInputSchema = exports.PersonSchema = exports.TaskSchema = exports.BaseTaskSchema = void 0;
// src/ai/flows/schemas.ts
const zod_1 = require("zod");
// --- Base Schemas ---
// This schema is what the AI is expected to produce. 
// The `id` is made optional here because the AI is not expected to generate UUIDs.
// The client application will assign stable UUIDs after receiving the data.
exports.BaseTaskSchema = zod_1.z.object({
    id: zod_1.z.string().optional().describe('The unique client-side identifier for the task.'),
    title: zod_1.z.string().describe('The meaningful and descriptive title of the task.'),
    description: zod_1.z.string().optional().describe('A more detailed description of the item.'),
    priority: zod_1.z.enum(['high', 'medium', 'low']).default('medium').describe('The priority of the item.'),
    dueAt: zod_1.z.string().optional().describe('The due date and time in ISO 8601 format.'),
    assigneeName: zod_1.z.string().optional().describe("The name of the person this task is assigned to.")
});
exports.TaskSchema = exports.BaseTaskSchema.extend({
    subtasks: zod_1.z.array(zod_1.z.lazy(() => exports.TaskSchema)).optional(),
});
exports.PersonSchema = zod_1.z.object({
    name: zod_1.z.string().describe("The full name of the person identified."),
    email: zod_1.z.string().optional().describe("The person's email address, if mentioned."),
    title: zod_1.z.string().optional().describe("The person's job title or role, if mentioned."),
});
// --- AnalyzeMeetingFlow Schemas ---
exports.AnalyzeMeetingInputSchema = zod_1.z.object({
    transcript: zod_1.z.string().describe('The full transcript of the source meeting.'),
    requestedDetailLevel: zod_1.z.enum(['light', 'medium', 'detailed']).default('medium'),
});
exports.AnalyzeMeetingOutputSchema = zod_1.z.object({
    chatResponseText: zod_1.z.string().describe('A concise textual response summarizing the action taken.'),
    sessionTitle: zod_1.z.string().optional().describe('A short, descriptive title for the session based on the meeting content.'),
    allTaskLevels: zod_1.z.object({
        light: zod_1.z.array(exports.TaskSchema).describe("A 'light' version with only high-level macro tasks. Task descriptions should be more detailed if only a few tasks are generated."),
        medium: zod_1.z.array(exports.TaskSchema).describe("A 'medium' detail version with main tasks and one level of important sub-tasks."),
        detailed: zod_1.z.array(exports.TaskSchema).describe("A 'detailed' version with a deep, hierarchical breakdown and multiple levels of granular sub-tasks."),
    }),
    people: zod_1.z.array(exports.PersonSchema).optional().describe("An array of unique people identified from the transcript."),
    meetingSummary: zod_1.z.string().optional().describe("A concise summary of the meeting's key points, decisions, and outcomes."),
    keyMoments: zod_1.z.array(zod_1.z.object({
        timestamp: zod_1.z.string().describe("The timestamp from the transcript (e.g., '03:12') where the moment occurred."),
        description: zod_1.z.string().describe("A brief description of the key moment, decision, or action item.")
    })).optional().describe("A list of key moments identified from the meeting transcript."),
    overallSentiment: zod_1.z.number().optional().describe("Overall sentiment of the meeting from 0.0 (very negative) to 1.0 (very positive)."),
    speakerActivity: zod_1.z.array(zod_1.z.object({ name: zod_1.z.string(), wordCount: zod_1.z.number() })).optional().describe("An array of speakers and their total word count."),
});
// --- ExtractTasksFromMessageFlow Schemas ---
exports.ExtractTasksFromMessageInputSchema = zod_1.z.object({
    message: zod_1.z.string().describe('The chat message to extract tasks from.'),
    isFirstMessage: zod_1.z.boolean().optional().describe('Set to true if this is the first message of a new session, to trigger title generation.'),
    requestedDetailLevel: zod_1.z.enum(['light', 'medium', 'detailed']).default('medium'),
    existingTasks: zod_1.z.array(exports.TaskSchema).optional().describe('An optional list of existing tasks. If provided, the AI should modify this list based on the user\'s message.'),
});
exports.ExtractTasksFromMessageOutputSchema = zod_1.z.object({
    chatResponseText: zod_1.z.string().describe('A concise textual response for the chat interface.'),
    sessionTitle: zod_1.z.string().optional().describe('A short, descriptive title for the session (only if `isFirstMessage` was true).'),
    tasks: zod_1.z.array(exports.TaskSchema),
    allTaskLevels: zod_1.z.object({
        light: zod_1.z.array(exports.TaskSchema),
        medium: zod_1.z.array(exports.TaskSchema),
        detailed: zod_1.z.array(exports.TaskSchema),
    }).optional(),
});
// --- Orchestrator Schemas (extract-tasks.ts) ---
exports.OrchestratorInputSchema = zod_1.z.object({
    message: zod_1.z.string().describe('The user\'s chat message or command.'),
    isFirstMessage: zod_1.z.boolean().optional().describe('Set to true for the first message of a new session.'),
    requestedDetailLevel: zod_1.z.enum(['light', 'medium', 'detailed']).default('medium').describe("The desired level of task breakdown detail."),
    contextTaskTitle: zod_1.z.string().optional().describe('The title of an existing task to break down further.'),
    contextTaskDescription: zod_1.z.string().optional().describe('The description of an existing task to break down further.'),
    existingTasks: zod_1.z.array(exports.TaskSchema).optional().describe('The full, current list of tasks in the session.'),
    sourceMeetingTranscript: zod_1.z.string().optional().describe('The full transcript of a source meeting.'),
    selectedTasks: zod_1.z.array(exports.TaskSchema).optional().describe('A specific subset of tasks the user has selected for an operation.'),
});
exports.OrchestratorOutputSchema = zod_1.z.object({
    chatResponseText: zod_1.z.string().describe('A concise textual response for the chat interface.'),
    sessionTitle: zod_1.z.string().optional().describe('A short, descriptive title for the session.'),
    tasks: zod_1.z.array(exports.TaskSchema).describe("The complete, final, and updated list of tasks for the session."),
    people: zod_1.z.array(exports.PersonSchema).optional().describe("Array of unique people identified from a transcript."),
    meetingSummary: zod_1.z.string().optional().describe("A concise summary of a meeting."),
    keyMoments: zod_1.z.array(zod_1.z.object({ timestamp: zod_1.z.string(), description: zod_1.z.string() })).optional(),
    overallSentiment: zod_1.z.number().optional(),
    speakerActivity: zod_1.z.array(zod_1.z.object({ name: zod_1.z.string(), wordCount: zod_1.z.number() })).optional(),
    allTaskLevels: zod_1.z.object({
        light: zod_1.z.array(exports.TaskSchema),
        medium: zod_1.z.array(exports.TaskSchema),
        detailed: zod_1.z.array(exports.TaskSchema),
    }).optional(),
    qaAnswer: zod_1.z.object({
        answerText: zod_1.z.string(),
        sources: zod_1.z.array(zod_1.z.object({ timestamp: zod_1.z.string(), snippet: zod_1.z.string() })).optional(),
    }).optional(),
});
// --- RefineTasksFlow Schemas ---
exports.RefineTasksInputSchema = zod_1.z.object({
    instruction: zod_1.z.string().describe("The user's instruction, e.g., 'Break this down' or 'Merge these'."),
    fullTaskList: zod_1.z.array(exports.TaskSchema).describe("The entire current list of tasks for context."),
    contextTask: exports.TaskSchema.optional().describe("A single task to be refined or broken down."),
    tasksToRefine: zod_1.z.array(exports.TaskSchema).optional().describe("A specific subset of tasks to be modified (e.g., merged, reworded)."),
});
exports.RefineTasksOutputSchema = zod_1.z.object({
    chatResponseText: zod_1.z.string().describe('A concise textual response for the chat interface.'),
    updatedTasks: zod_1.z.array(exports.TaskSchema).describe('The complete, final, and updated list of tasks after applying the refinement.'),
});
// --- TranscriptQAFlow Schemas ---
exports.TranscriptQAInputSchema = zod_1.z.object({
    question: zod_1.z.string().describe("The user's question about the transcript."),
    transcript: zod_1.z.string().describe("The full meeting transcript to be queried."),
    tasks: zod_1.z.array(exports.TaskSchema).optional().describe("The current list of tasks for additional context."),
});
exports.TranscriptQAOutputSchema = zod_1.z.object({
    answerText: zod_1.z.string().describe("A direct, synthesized answer to the user's question."),
    sources: zod_1.z.array(zod_1.z.object({
        timestamp: zod_1.z.string().describe("The timestamp from the transcript that supports the answer."),
        snippet: zod_1.z.string().describe("The exact text snippet from the transcript."),
    })).optional().describe("A list of transcript excerpts that ground the answer."),
});
// --- ProcessPastedContentFlow Schemas ---
exports.ProcessPastedContentInputSchema = zod_1.z.object({
    pastedText: zod_1.z.string().describe('The text content pasted by the user.'),
    requestedDetailLevel: zod_1.z.enum(['light', 'medium', 'detailed']).default('medium').describe("The user's desired level of task breakdown detail."),
});
exports.ProcessPastedContentOutputSchema = zod_1.z.object({
    isMeeting: zod_1.z.boolean().describe('Indicates if the content was processed as a meeting transcript.'),
    tasks: zod_1.z.array(exports.TaskSchema).optional().describe('The tasks extracted from general text.'),
    people: zod_1.z.array(exports.PersonSchema).optional().describe("An array of unique people identified from the content."),
    titleSuggestion: zod_1.z.string().describe('A suggested title for the new session/plan based on the content.'),
    meeting: zod_1.z.object({
        originalTranscript: zod_1.z.string(),
        summary: zod_1.z.string().describe("A concise summary of the meeting's key points, decisions, and outcomes."),
        attendees: zod_1.z.array(exports.PersonSchema),
        extractedTasks: zod_1.z.array(exports.TaskSchema),
        title: zod_1.z.string(),
        allTaskLevels: zod_1.z.object({
            light: zod_1.z.array(exports.TaskSchema),
            medium: zod_1.z.array(exports.TaskSchema),
            detailed: zod_1.z.array(exports.TaskSchema),
        }).optional(),
    }).optional().describe('A structured meeting object, returned ONLY if the content is identified as a meeting transcript.'),
    allTaskLevels: zod_1.z.object({
        light: zod_1.z.array(exports.TaskSchema),
        medium: zod_1.z.array(exports.TaskSchema),
        detailed: zod_1.z.array(exports.TaskSchema),
    }).optional(),
});
//# sourceMappingURL=schemas.js.map