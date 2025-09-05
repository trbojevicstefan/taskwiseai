// src/contexts/TaskContext.tsx
"use client";

import React, { createContext, useContext, useState, useEffect, ReactNode, useCallback } from 'react';
import type { Task } from '@/types/project'; // Changed to use Task from project
import { useAuth } from '@/contexts/AuthContext';
import { useToast } from "@/hooks/use-toast";
import {
  addTaskToFirestore,
  onUserTasksSnapshot,
  updateTaskInFirestore,
  deleteTaskRecursiveFromFirestore,
} from '@/lib/firebase/firestore';

interface TaskContextType {
  tasks: Task[]; // This will be a flat list from Firestore
  addTask: (taskData: Omit<Task, 'id' | 'assignee' | 'userId' | 'createdAt' | 'order' | 'parentId' | 'subtaskCount'> & { projectId: string }) => Promise<string | undefined>;
  updateTask: (taskId: string, taskData: Partial<Omit<Task, 'id' | 'userId'>>) => Promise<void>;
  deleteTask: (taskId: string) => Promise<void>;
  isLoadingTasks: boolean;
}

const TaskContext = createContext<TaskContextType | undefined>(undefined);

export const TaskProvider = ({ children }: { children: ReactNode }) => {
  const { user } = useAuth();
  const { toast } = useToast();
  const [tasks, setTasks] = useState<Task[]>([]);
  const [isLoadingTasks, setIsLoadingTasks] = useState(true);

  useEffect(() => {
    if (user) {
      setIsLoadingTasks(true);
      const unsubscribe = onUserTasksSnapshot(user.uid, (loadedTasks) => {
        setTasks(loadedTasks);
        setIsLoadingTasks(false);
      });
      return () => unsubscribe();
    } else {
      setTasks([]);
      setIsLoadingTasks(false);
    }
  }, [user]);

  const addTask = useCallback(async (
    taskData: Omit<Task, 'id' | 'assignee' | 'userId' | 'createdAt' | 'order' | 'parentId' | 'subtaskCount'> & { projectId: string }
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
      const taskId = await addTaskToFirestore(user.uid, fullTaskData as Omit<Task, 'id' | 'userId' | 'createdAt'>);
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
      // toast({ title: "Task Deleted", description: "The task and its subtasks have been removed." });
    } catch (error) {
      console.error("Error deleting task:", error);
      toast({ title: "Error", description: "Could not delete task.", variant: "destructive" });
      throw error; // Re-throw to allow calling component to handle UI updates on failure
    }
  }, [user, toast]);

  return (
    <TaskContext.Provider value={{ tasks, addTask, updateTask, deleteTask, isLoadingTasks }}>
      {children}
    </TaskContext.Provider>
  );
};

export const useTasks = () => {
  const context = useContext(TaskContext);
  if (context === undefined) {
    throw new Error('useTasks must be used within a TaskProvider');
  }
  return context;
};
