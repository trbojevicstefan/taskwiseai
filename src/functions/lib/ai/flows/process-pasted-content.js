"use strict";
'use server';
Object.defineProperty(exports, "__esModule", { value: true });
exports.processPastedContent = processPastedContent;
/**
 * @fileOverview This file defines a Genkit flow for processing pasted text content.
 * It intelligently determines if the content is a meeting transcript or general text
 * and routes it to the appropriate AI flow for processing.
 */
const genkit_1 = require("@/ai/genkit");
const zod_1 = require("zod");
const schemas_1 = require("./schemas");
const extract_tasks_1 = require("./extract-tasks");
const firestore_1 = require("@/lib/firebase/firestore");
const contentClassifierPrompt = genkit_1.ai.definePrompt({
    name: 'contentClassifierPrompt',
    models: [{ model: 'googleai/gemini-1.5-flash-latest' }],
    input: { schema: zod_1.z.object({ pastedText: zod_1.z.string() }) },
    output: { schema: zod_1.z.object({ contentType: zod_1.z.enum(['meeting_transcript', 'general_text']) }) },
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
async function processPastedContent(input) {
    const result = await processPastedContentFlow(input);
    if (result.isMeeting && result.meeting) {
        // The main 'tasks' are already set by the flow based on granularity.
        // We just need to sanitize them.
        const meetingTasks = (result.meeting.extractedTasks || []).map((t) => (0, firestore_1.sanitizeTaskForFirestore)(t));
        return {
            tasks: meetingTasks,
            people: result.meeting.attendees,
            titleSuggestion: result.meeting.title,
            isMeeting: true,
            allTaskLevels: result.allTaskLevels,
            meeting: Object.assign(Object.assign({}, result.meeting), { extractedTasks: meetingTasks, allTaskLevels: result.allTaskLevels }),
        };
    }
    // Fallback for non-meeting styles
    const generalTasks = (result.tasks || []).map((t) => (0, firestore_1.sanitizeTaskForFirestore)(t));
    return {
        tasks: generalTasks,
        people: result.people || [],
        titleSuggestion: result.titleSuggestion,
        isMeeting: false,
        allTaskLevels: result.allTaskLevels,
    };
}
const processPastedContentFlow = genkit_1.ai.defineFlow({
    name: 'processPastedContentFlow',
    inputSchema: schemas_1.ProcessPastedContentInputSchema,
    outputSchema: schemas_1.ProcessPastedContentOutputSchema,
}, async (input) => {
    const { output: classification } = await contentClassifierPrompt({ pastedText: input.pastedText });
    const isMeeting = (classification === null || classification === void 0 ? void 0 : classification.contentType) === 'meeting_transcript';
    // This is the unified entry point. It's safe to always provide a sourceMeetingTranscript
    // because the orchestrator inside extractTasksFromChat will correctly route the request
    // based on this context.
    const orchestratorInput = {
        message: input.pastedText,
        isFirstMessage: true,
        sourceMeetingTranscript: input.pastedText, // Always provide the text as potential transcript
        requestedDetailLevel: input.requestedDetailLevel,
    };
    const taskResult = await (0, extract_tasks_1.extractTasksFromChat)(orchestratorInput);
    if (!taskResult) {
        throw new Error("AI failed to process the pasted content.");
    }
    if (isMeeting) {
        const meetingTitle = taskResult.sessionTitle || `Meeting: ${input.pastedText.substring(0, 50)}...`;
        return {
            isMeeting: true,
            titleSuggestion: meetingTitle,
            people: taskResult.people || [],
            tasks: taskResult.tasks || [],
            allTaskLevels: taskResult.allTaskLevels || { light: [], medium: [], detailed: [] }, // Ensure this is always an object
            meeting: {
                originalTranscript: input.pastedText,
                summary: taskResult.meetingSummary || taskResult.chatResponseText || '',
                attendees: taskResult.people || [],
                extractedTasks: taskResult.tasks || [],
                title: meetingTitle,
                allTaskLevels: taskResult.allTaskLevels || { light: [], medium: [], detailed: [] }, // Ensure this is always an object
            }
        };
    }
    // For general text, the orchestrator would have taken the non-meeting path.
    return {
        isMeeting: false,
        tasks: taskResult.tasks,
        people: taskResult.people || [],
        titleSuggestion: taskResult.sessionTitle || 'New Plan from Paste',
        allTaskLevels: taskResult.allTaskLevels || { light: [], medium: [], detailed: [] }, // Ensure this is always an object
    };
});
//# sourceMappingURL=process-pasted-content.js.map