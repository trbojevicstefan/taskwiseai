// src/types/task-board.ts
import type { Task } from './project';

export interface NestedTask extends Task {
  children?: NestedTask[];
}
