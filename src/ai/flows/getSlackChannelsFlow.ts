
'use server';
/**
 * @fileOverview AI flow for fetching a user's Slack channels.
 */

import { ai } from '@/ai/genkit';
import { z } from 'zod';
import { getSlackInstallation } from '@/lib/firebase/firestore';
import { getUserProfile } from '@/lib/firebase/auth';

const SlackChannelSchema = z.object({
  id: z.string(),
  name: z.string(),
  is_private: z.boolean(),
  is_member: z.boolean().optional(),
});

const GetSlackChannelsOutputSchema = z.object({
  channels: z.array(SlackChannelSchema),
});
export type GetSlackChannelsOutput = z.infer<typeof GetSlackChannelsOutputSchema>;

const getSlackChannelsFlow = ai.defineFlow(
  {
    name: 'getSlackChannelsFlow',
    inputSchema: z.void(), // No input needed
    outputSchema: GetSlackChannelsOutputSchema,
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
      throw new Error('User not found.');
    }

    const userProfile = await getUserProfile(userId);
    if (!userProfile?.slackTeamId) {
      throw new Error('Slack is not connected for this user.');
    }

    const installation = await getSlackInstallation(userProfile.slackTeamId);
    if (!installation?.accessToken) {
      throw new Error('Could not find valid Slack credentials.');
    }

    try {
      const response = await fetch('https://slack.com/api/conversations.list?types=public_channel', {
        method: 'GET',
        headers: {
          'Authorization': `Bearer ${installation.accessToken}`,
        },
      });

      const result = await response.json() as any;

      if (!result.ok) {
        throw new Error(`Slack API error: ${result.error}`);
      }
      
      const channels = result.channels
        .filter((c: any) => c.is_channel && !c.is_archived)
        .map((c: any) => ({
          id: c.id,
          name: c.name,
          is_private: c.is_private,
          is_member: c.is_member,
        }));

      return { channels };

    } catch (error: any) {
      console.error('Error fetching Slack channels:', error);
      throw new Error('An unexpected error occurred while fetching Slack channels.');
    }
  }
);

export async function getSlackChannels(): Promise<GetSlackChannelsOutput> {
  return getSlackChannelsFlow();
}
