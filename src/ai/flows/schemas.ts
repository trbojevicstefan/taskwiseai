// src/ai/flows/schemas.ts
import { z } from 'zod';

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
