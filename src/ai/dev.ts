
import { config } from 'dotenv';
config();

import '@/ai/flows/extract-tasks.ts';
import '@/ai/flows/summarize-chat-session.ts';
import '@/ai/flows/merge-tasks-flow.ts'; 
import '@/ai/flows/generate-research-brief-flow.ts'; 
import '@/ai/flows/simplify-task-branch-flow.ts';
import '@/ai/flows/generate-task-assistance-flow.ts';
import '@/ai/flows/process-pasted-content.ts';
import '@/ai/flows/generate-mind-map-flow.ts';
import '@/ai/flows/summarize-and-extract-from-transcript.ts'; // New

