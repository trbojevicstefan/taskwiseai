// src/ai/flows/shareToSlackFlow.ts
'use server';
/**
 * @fileOverview AI flow for sharing a formatted list of tasks to a Slack channel.
 */

import { ai } from '@/ai/genkit';
import { getSlackInstallation } from '@/lib/firebase/firestore';
import { getUserProfile } from '@/lib/firebase/auth';
import { 
  ShareToSlackInputSchema,
  type ShareToSlackInput,
  ShareToSlackOutputSchema,
  type ShareToSlackOutput
} from './schemas';

// Helper function to format tasks into Slack's Block Kit format
const formatTasksToSlackBlocks = (tasks: ShareToSlackInput['tasks'], sourceTitle: string, customMessage?: string): any[] => {
    const blocks: any[] = [];

    // Add the user's custom message first, if it exists
    if (customMessage) {
        blocks.push({
            type: 'section',
            text: {
                type: 'mrkdwn',
                text: customMessage,
            },
        });
    }

    blocks.push({
        type: 'header',
        text: {
            type: 'plain_text',
            text: `Action Items from: ${sourceTitle}`,
            emoji: true,
        },
    });

    blocks.push({ type: 'divider' });

    const generateTaskBlocks = (taskList: ShareToSlackInput['tasks'], level = 0) => {
        taskList.forEach(task => {
            const indent = '    '.repeat(level);
            let taskText = `${indent}• *${task.title}*`;
            
            const details: string[] = [];
            if (task.priority && task.priority !== 'medium') {
                details.push(`_Priority: ${task.priority}_`);
            }
            if (task.assignee?.name) {
                details.push(`_Assignee: ${task.assignee.name}_`);
            }
            if (task.dueAt) {
                const date = new Date(task.dueAt);
                if (!isNaN(date.getTime())) {
                   details.push(`_Due: ${date.toLocaleDateString()}_`);
                }
            }

            if (details.length > 0) {
                taskText += `\n>${details.join(' | ')}`;
            }

            blocks.push({
                type: 'section',
                text: {
                    type: 'mrkdwn',
                    text: taskText,
                },
            });

            if (task.subtasks) {
                generateTaskBlocks(task.subtasks, level + 1);
            }
        });
    };

    generateTaskBlocks(tasks);

    blocks.push({ type: 'divider' });
    blocks.push({
        type: 'context',
        elements: [
            {
                type: 'mrkdwn',
                text: `Shared from *TaskWiseAI*`,
            },
        ],
    });

    // Slack has a limit of 50 blocks per message
    return blocks.slice(0, 50);
};

// Define the Genkit flow
const shareToSlackFlow = ai.defineFlow(
  {
    name: 'shareToSlackFlow',
    inputSchema: ShareToSlackInputSchema,
    outputSchema: ShareToSlackOutputSchema,
    auth: {
      required: true,
      policy(auth, input) {
        if (!auth) throw new Error('Authentication is required.');
      },
    },
  },
  async (input, context) => {
    const userId = context.auth?.uid;
    if (!userId) {
        return { success: false, message: 'Authentication failed.', error: 'User not found.' };
    }

    const userProfile = await getUserProfile(userId);
    if (!userProfile?.slackTeamId) {
        return { success: false, message: 'Slack is not connected for this user.', error: 'User is not associated with a Slack team.' };
    }

    const installation = await getSlackInstallation(userProfile.slackTeamId);
    if (!installation?.accessToken) {
        return { success: false, message: 'Slack connection details are missing or invalid.', error: 'Could not find valid Slack credentials for the workspace.' };
    }
    
    const blocks = formatTasksToSlackBlocks(input.tasks, input.sourceTitle, input.customMessage);

    try {
        const response = await fetch('https://slack.com/api/chat.postMessage', {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json; charset=utf-8',
                'Authorization': `Bearer ${installation.accessToken}`,
            },
            body: JSON.stringify({
                channel: input.channelId,
                blocks: blocks,
                text: `Action Items from: ${input.sourceTitle}`, // Fallback for notifications
            }),
        });

        const result = await response.json() as any;

        if (result.ok) {
            return { success: true, message: 'Tasks successfully posted to Slack.' };
        } else {
            console.error('Slack API Error:', result.error);
            return { success: false, message: `Failed to post to Slack: ${result.error}`, error: result.error };
        }
    } catch (error: any) {
        console.error('Network or other error posting to Slack:', error);
        return { success: false, message: 'An unexpected error occurred.', error: error.message };
    }
  }
);

export async function shareToSlack(input: ShareToSlackInput): Promise<ShareToSlackOutput> {
  return shareToSlackFlow(input);
}
