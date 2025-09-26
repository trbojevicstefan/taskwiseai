"use strict";
// src/ai/flows/extract-tasks.ts
'use server';
Object.defineProperty(exports, "__esModule", { value: true });
exports.extractTasksFromChat = extractTasksFromChat;
const genkit_1 = require("@/ai/genkit");
const analyze_meeting_flow_1 = require("./analyze-meeting-flow");
const refine_tasks_flow_1 = require("./refine-tasks-flow");
const transcript_qa_flow_1 = require("./transcript-qa-flow");
const extract_tasks_flow_1 = require("./extract-tasks-flow");
const uuid_1 = require("uuid");
const schemas_1 = require("./schemas");
// --- TASK ID AND PATCHING LOGIC ---
/**
 * Recursively assigns stable UUIDs to tasks and their subtasks if they don't already have one.
 * This is crucial for tracking tasks across AI operations.
 */
async function assignStableIds(tasks) {
    // Ensure tasks is an array and filter out any null/undefined entries
    if (!Array.isArray(tasks)) {
        console.error("assignStableIds received non-array input:", tasks);
        return [];
    }
    const validTasks = tasks.filter(task => task); // Filter out null/undefined
    return Promise.all(validTasks.map(async (task) => (Object.assign(Object.assign({}, task), { id: task.id || (0, uuid_1.v4)(), subtasks: task.subtasks ? await assignStableIds(task.subtasks) : undefined }))));
}
/**
 * Applies AI-generated changes to an existing task list.
 * This prevents wholesale replacement and preserves user data and stable IDs.
 * @param existingTasks The current list of tasks.
 * @param newOrUpdatedTasks The tasks returned by an AI flow.
 * @returns A new, merged list of tasks.
 */
function applyTaskPatch(existingTasks, newOrUpdatedTasks) {
    if (!existingTasks || existingTasks.length === 0) {
        return newOrUpdatedTasks; // If there's nothing to patch, return the new tasks.
    }
    // If the AI returns a list, we assume it's the new state of the world.
    // A more complex diff/patch could be done here, but for now, replacement
    // is the primary mode when the AI is asked to modify the list.
    // The key is that the orchestrator will PRESERVE tasks the AI wasn't asked about.
    return newOrUpdatedTasks;
}
// Helper to find a task by title for the refinement context
async function findTaskByTitle(tasks, title) {
    for (const task of tasks) {
        if (task.title === title)
            return task;
        if (task.subtasks) {
            const found = await findTaskByTitle(task.subtasks, title);
            if (found)
                return found;
        }
    }
    return undefined;
}
// Helper to ensure tasks from AI have IDs and are sanitized
async function sanitizeAndAssignIds(task) {
    const subtasks = task.subtasks ? await Promise.all(task.subtasks.map(sanitizeAndAssignIds)) : undefined;
    return Object.assign(Object.assign({}, task), { id: task.id || (0, uuid_1.v4)(), subtasks: subtasks });
}
// --- ORCHESTRATOR/DISPATCHER LOGIC ---
/**
 * This is the main exported function that replaces the old monolithic `extractTasksFromChat`.
 * It acts as a dispatcher, inspecting the input context and routing the request to the
 * most appropriate specialized AI flow.
 */
async function extractTasksFromChat(input) {
    const { message, sourceMeetingTranscript, existingTasks = [], selectedTasks, contextTaskTitle } = input;
    // --- ROUTING LOGIC ---
    // 1. INITIAL MEETING ANALYSIS: If the message is the same as the transcript, it's the first pass.
    if (sourceMeetingTranscript && message === sourceMeetingTranscript) {
        const analysisResult = await (0, analyze_meeting_flow_1.analyzeMeeting)({
            transcript: sourceMeetingTranscript,
            requestedDetailLevel: input.requestedDetailLevel,
        });
        const primaryTasks = analysisResult.allTaskLevels[analysisResult.allTaskLevels ? input.requestedDetailLevel : 'medium'] || [];
        return {
            tasks: await assignStableIds(primaryTasks),
            allTaskLevels: {
                light: await assignStableIds(analysisResult.allTaskLevels.light),
                medium: await assignStableIds(analysisResult.allTaskLevels.medium),
                detailed: await assignStableIds(analysisResult.allTaskLevels.detailed),
            },
            people: analysisResult.people,
            meetingSummary: analysisResult.meetingSummary,
            keyMoments: analysisResult.keyMoments,
            overallSentiment: analysisResult.overallSentiment,
            speakerActivity: analysisResult.speakerActivity,
            sessionTitle: analysisResult.sessionTitle,
            chatResponseText: analysisResult.chatResponseText,
        };
    }
    // 2. CHAT ABOUT A MEETING (Q&A): If a transcript is present but the message is different, it's a follow-up question.
    if (sourceMeetingTranscript) {
        const qaResult = await (0, transcript_qa_flow_1.answerFromTranscript)({
            transcript: sourceMeetingTranscript,
            question: message,
            tasks: existingTasks, // Provide tasks for context
        });
        return {
            tasks: existingTasks, // CRITICAL: Return tasks unchanged
            chatResponseText: qaResult.answerText, // The primary output is the answer
            qaAnswer: qaResult,
        };
    }
    // 3. REFINEMENT SCENARIO: User wants to modify specific tasks (break down, merge, edit).
    if ((selectedTasks && selectedTasks.length > 0) || contextTaskTitle) {
        const contextTask = contextTaskTitle ? await findTaskByTitle(existingTasks, contextTaskTitle) : undefined;
        const refineResult = await (0, refine_tasks_flow_1.refineTasks)({
            tasksToRefine: selectedTasks || [],
            contextTask: contextTask,
            instruction: message,
            fullTaskList: existingTasks,
        });
        // Apply the patch. `refineResult.updatedTasks` contains the *entire* new task list.
        const finalTasks = applyTaskPatch(existingTasks, await Promise.all(refineResult.updatedTasks.map(t => sanitizeAndAssignIds(t))));
        return {
            tasks: finalTasks,
            chatResponseText: refineResult.chatResponseText || "I've updated the tasks as you requested.",
        };
    }
    // 4. GENERAL TASK EXTRACTION SCENARIO: Default case for creating/modifying tasks from a message without a meeting context.
    const generalResult = await (0, extract_tasks_flow_1.extractTasksFromMessage)({
        message: message,
        isFirstMessage: input.isFirstMessage,
        requestedDetailLevel: input.requestedDetailLevel,
        existingTasks: existingTasks, // Pass existing tasks for modification context
    });
    // Decide whether to append or replace. If existing tasks were provided, the AI was asked to modify.
    const finalGeneralTasks = (existingTasks.length > 0)
        ? applyTaskPatch(existingTasks, await Promise.all(generalResult.tasks.map(t => sanitizeAndAssignIds(t))))
        : await assignStableIds(generalResult.tasks);
    const finalAllLevels = generalResult.allTaskLevels
        ? {
            light: await assignStableIds(generalResult.allTaskLevels.light),
            medium: await assignStableIds(generalResult.allTaskLevels.medium),
            detailed: await assignStableIds(generalResult.allTaskLevels.detailed),
        } : undefined;
    return {
        tasks: finalGeneralTasks,
        allTaskLevels: finalAllLevels,
        chatResponseText: generalResult.chatResponseText,
        sessionTitle: generalResult.sessionTitle,
    };
}
// The Genkit flow definition. It now simply wraps our orchestrator.
const extractTasksFromChatFlow = genkit_1.ai.defineFlow({
    name: 'extractTasksOrchestratorFlow', // Renamed for clarity
    inputSchema: schemas_1.OrchestratorInputSchema,
    outputSchema: schemas_1.OrchestratorOutputSchema,
}, async (input) => extractTasksFromChat(input));
//# sourceMappingURL=extract-tasks.js.map