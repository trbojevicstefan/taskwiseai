// src/lib/ai-utils.ts
import type { ExtractedTaskSchema } from '@/types/chat';

/**
 * Validates if a task title is meaningful and not just a placeholder.
 * @param title The title string to validate.
 * @returns boolean
 */
export function isValidTitle(title: string | undefined): boolean {
  if (!title || title.trim() === "") {
    return false;
  }
  // This is a basic check; the prompt is the primary defense.
  const hasLetterPattern = /[a-zA-Z]/;
  if (!hasLetterPattern.test(title.trim())) {
     return false;
  }
  const purelyNumericOrAlpha = /^(?:[0-9]+|[a-zA-Z])$/;
  const simpleListMarker = /^[0-9a-zA-Z]{1,2}[\\.\\)]?$/;

  if (purelyNumericOrAlpha.test(title.trim()) || (title.trim().length <=3 && simpleListMarker.test(title.trim())) ) {
      return false;
  }
  return true;
}

/**
 * Recursively filters a task and its subtasks to remove any nodes with invalid titles.
 * @param task The task object to filter.
 * @returns The filtered task object or null if the root task itself is invalid.
 */
export function filterTaskRecursive(task: ExtractedTaskSchema): ExtractedTaskSchema | null {
    if (!isValidTitle(task.title)) {
        console.warn(`Filtering out task with invalid title: "${task.title}"`);
        return null;
    }
    if (task.subtasks && task.subtasks.length > 0) {
        task.subtasks = task.subtasks.map(filterTaskRecursive).filter(t => t !== null) as ExtractedTaskSchema[];
    }
    return task;
}
