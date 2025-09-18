// src/contexts/TaskContext.tsx
"use client";

import React, { createContext, useContext, useState, useEffect, ReactNode, useCallback } from 'react';
import type { Task, Project } from '@/types/project'; // Use a single import
import { useAuth, type AppUser } from '@/contexts/AuthContext';
import { useToast } from "@/hooks/use-toast";
import {
  addTaskToFirestore,
  onUserTasksSnapshot,
  updateTaskInFirestore,
  deleteTaskRecursiveFromFirestore,
  addProject as addProjectToFirestoreUtil,
  onUserProjectsSnapshot,
  updateProject as updateProjectInFirestore,
  deleteProject as deleteProjectFromFirestore,
} from '@/lib/firebase/firestore';
import type { ExtractedTaskSchema as DisplayTask } from '@/types/chat';

interface TaskContextType {
  tasks: Task[];
  projects: Project[];
  addTask: (taskData: Omit<Task, 'id'| 'userId' | 'createdAt' | 'order'| 'parentId'| 'subtaskCount' >) => Promise<string | undefined>;
  updateTask: (taskId: string, taskData: Partial<Omit<Task, 'id' | 'userId'>>) => Promise<void>;
  deleteTask: (taskId: string) => Promise<void>;
  addProject: (projectName: string) => Promise<string | undefined>;
  updateProject: (projectId: string, projectData: Partial<Project>) => Promise<void>;
  deleteProject: (projectId: string) => Promise<void>;
  isLoadingTasks: boolean;
  isLoadingProjects: boolean;
  addHierarchicalTasksToBoard: (tasks: DisplayTask[], projectId: string, options: { assignee?: Partial<AppUser> | null, sourceSessionId?: string, sourceSessionName?: string }) => Promise<string[] | undefined>;
}

const TaskContext = createContext<TaskContextType | undefined>(undefined);

export const TaskProvider = ({ children }: { children: ReactNode }) => {
  const { user } = useAuth();
  const { toast } = useToast();
  const [tasks, setTasks] = useState<Task[]>([]);
  const [projects, setProjects] = useState<Project[]>([]);
  const [isLoadingTasks, setIsLoadingTasks] = useState(true);
  const [isLoadingProjects, setIsLoadingProjects] = useState(true);

  useEffect(() => {
    if (user) {
      setIsLoadingTasks(true);
      const unsubscribeTasks = onUserTasksSnapshot(user.uid, (loadedTasks) => {
        setTasks(loadedTasks);
        setIsLoadingTasks(false);
      });

      setIsLoadingProjects(true);
      const unsubscribeProjects = onUserProjectsSnapshot(user.uid, (loadedProjects) => {
        setProjects(loadedProjects);
        setIsLoadingProjects(false);
      });

      return () => {
        unsubscribeTasks();
        unsubscribeProjects();
      };
    } else {
      setTasks([]);
      setProjects([]);
      setIsLoadingTasks(false);
      setIsLoadingProjects(false);
    }
  }, [user]);

  const addTask = useCallback(async (
    taskData: Omit<Task, 'id' | 'userId' | 'createdAt' | 'order' | 'parentId'| 'subtaskCount'>
  ) => {
    if (!user) {
      toast({ title: "Authentication Error", description: "You must be logged in to add tasks.", variant: "destructive" });
      return;
    }
    try {
      const fullTaskData = {
        ...taskData,
        status: taskData.status || 'todo',
        priority: taskData.priority || 'medium',
        aiSuggested: taskData.aiSuggested || false,
        userId: user.uid,
        parentId: null,
        order: 0,
        subtaskCount: 0,
      };
      const taskId = await addTaskToFirestore(user.uid, fullTaskData as Omit<Task, 'id'>);
      toast({ title: "Task Added", description: `"${taskData.title}" has been added.` });
      return taskId;
    } catch (error) {
      console.error("Error adding task:", error);
      toast({ title: "Error", description: "Could not add task.", variant: "destructive" });
    }
  }, [user, toast]);

  const updateTask = useCallback(async (taskId: string, taskData: Partial<Omit<Task, 'id' | 'userId'>>) => {
    if (!user) {
      toast({ title: "Authentication Error", description: "You must be logged in to update tasks.", variant: "destructive" });
      return;
    }
    try {
      await updateTaskInFirestore(user.uid, taskId, taskData);
      toast({ title: "Task Updated", description: "Changes have been saved." });
    } catch (error) {
      console.error("Error updating task:", error);
      toast({ title: "Error", description: "Could not update task.", variant: "destructive" });
    }
  }, [user, toast]);

  const deleteTask = useCallback(async (taskId: string) => {
    if (!user) {
      toast({ title: "Authentication Error", description: "You must be logged in to delete tasks.", variant: "destructive" });
      return;
    }
    try {
      await deleteTaskRecursiveFromFirestore(user.uid, taskId);
      // Toast is now handled by the calling component for more context
    } catch (error) {
      console.error("Error deleting task:", error);
      toast({ title: "Error", description: "Could not delete task.", variant: "destructive" });
      throw error;
    }
  }, [user, toast]);

  const addProject = useCallback(async (projectName: string) => {
    if (!user) {
      toast({ title: "Authentication Error", description: "You must be logged in to add projects.", variant: "destructive" });
      return;
    }
    try {
      const projectId = await addProjectToFirestoreUtil(user.uid, { name: projectName });
      toast({ title: "Project Created", description: `Project "${projectName}" has been created.` });
      return projectId;
    } catch (error) {
      console.error("Error adding project:", error);
      toast({ title: "Error", description: "Could not add project.", variant: "destructive" });
    }
  }, [user, toast]);

  const updateProject = useCallback(async (projectId: string, projectData: Partial<Project>) => {
    if (!user) {
      toast({ title: "Authentication Error", description: "You must be logged in to update projects.", variant: "destructive" });
      return;
    }
    try {
      await updateProjectInFirestore(user.uid, projectId, projectData);
      toast({ title: "Project Updated" });
    } catch (error) {
      console.error("Error updating project:", error);
      toast({ title: "Error", description: "Could not update project.", variant: "destructive" });
    }
  }, [user, toast]);

  const deleteProject = useCallback(async (projectId: string) => {
    if (!user) {
      toast({ title: "Authentication Error", description: "You must be logged in to delete projects.", variant: "destructive" });
      return;
    }
    try {
      await deleteProjectFromFirestore(user.uid, projectId);
      toast({ title: "Project Deleted", description: "The project and all its tasks have been removed." });
    } catch (error) {
      console.error("Error deleting project:", error);
      toast({ title: "Error", description: "Could not delete project.", variant: "destructive" });
    }
  }, [user, toast]);

  const addHierarchicalTasksToBoard = useCallback(async (
    tasksToAdd: DisplayTask[],
    projectId: string,
    options: { assignee?: Partial<AppUser> | null, sourceSessionId?: string, sourceSessionName?: string }
  ): Promise<string[] | undefined> => {
    if (!user) {
        toast({ title: "Authentication Error", description: "You must be logged in.", variant: "destructive" });
        return;
    }

    const { assignee, sourceSessionId, sourceSessionName } = options;
    const addedTaskIds: string[] = [];

    const addTaskRecursive = async (task: DisplayTask, parentFirestoreId: string | null): Promise<string> => {
        const cleanAssignee = (rawAssignee: Partial<AppUser> | null | undefined): AppUser | undefined => {
            if (!rawAssignee) return undefined;
            return {
                uid: rawAssignee.uid || '',
                name: rawAssignee.name || rawAssignee.displayName || null,
                email: rawAssignee.email || null,
                photoURL: rawAssignee.photoURL || null,
            };
        };

        const finalAssignee = task.assignee || assignee;

        const newTask: Omit<Task, 'id' | 'createdAt'> = {
            title: task.title,
            description: task.description || '',
            status: 'todo',
            priority: task.priority || 'medium',
            dueAt: task.dueAt || null,
            aiSuggested: true,
            projectId: projectId,
            userId: user.uid,
            parentId: parentFirestoreId,
            order: 0, 
            subtaskCount: task.subtasks?.length || 0,
            assignee: cleanAssignee(finalAssignee),
            sourceSessionId: sourceSessionId || null,
            sourceSessionName: sourceSessionName || null,
        };
        const firestoreId = await addTaskToFirestore(user.uid, newTask);
        addedTaskIds.push(firestoreId);

        if (task.subtasks) {
            for (const subtask of task.subtasks) {
                await addTaskRecursive(subtask, firestoreId);
            }
        }
        return firestoreId;
    };

    try {
        for (const rootTask of tasksToAdd) {
            await addTaskRecursive(rootTask, null);
        }
        return addedTaskIds;
    } catch (error) {
        console.error("Error adding hierarchical tasks:", error);
        toast({ title: "Error", description: "Could not add all tasks to the board.", variant: "destructive" });
        return undefined;
    }
  }, [user, toast]);

  return (
    <TaskContext.Provider value={{
      tasks,
      projects,
      addTask,
      updateTask,
      deleteTask,
      addProject,
      updateProject,
      deleteProject,
      isLoadingTasks,
      isLoadingProjects,
      addHierarchicalTasksToBoard,
    }}>
      {children}
    </TaskContext.Provider>
  );
};

export const useTasks = (): TaskContextType => {
  const context = useContext(TaskContext);
  if (context === undefined) {
    throw new Error('useTasks must be used within a TaskProvider');
  }
  return context;
};
