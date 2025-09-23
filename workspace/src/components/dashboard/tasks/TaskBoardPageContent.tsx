// src/components/dashboard/tasks/TaskBoardPageContent.tsx
"use client";

import React, { useState, useEffect, useMemo } from 'react';
import { DndContext, closestCenter, type DragEndEvent, useSensor, useSensors, PointerSensor } from '@dnd-kit/core';
import { arrayMove, SortableContext, verticalListSortingStrategy } from '@dnd-kit/sortable';
import { SquareKanban, Loader2 } from 'lucide-react';

import TaskColumn from './TaskColumn';
import type { Task } from '@/types/project';
import { useTasks } from '@/contexts/TaskContext';
import { useAuth } from '@/contexts/AuthContext';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { toast } from '@/hooks/use-toast';
import DashboardHeader from '../DashboardHeader';
import type { NestedTask } from '@/types/task-board';

export default function TaskBoardPageContent() {
  const { user } = useAuth();
  const { tasks: allTasks, updateTask, isLoadingTasks, projects, isLoadingProjects } = useTasks();
  const [activeProjectId, setActiveProjectId] = useState<string | null>(null);

  // Set the first project as active by default
  useEffect(() => {
    if (!activeProjectId && projects.length > 0) {
      setActiveProjectId(projects[0].id);
    }
  }, [projects, activeProjectId]);

  const tasksForProject = useMemo(() => {
    if (!activeProjectId) return [];
    return allTasks.filter(task => task.projectId === activeProjectId);
  }, [allTasks, activeProjectId]);

  const nestedTasks = useMemo(() => {
    const taskMap = new Map<string, NestedTask>();
    const rootTasks: NestedTask[] = [];

    tasksForProject.forEach(task => {
        taskMap.set(task.id, { ...task, children: [] });
    });

    tasksForProject.forEach(task => {
        const nestedTask = taskMap.get(task.id)!;
        if (task.parentId && taskMap.has(task.parentId)) {
            const parent = taskMap.get(task.parentId)!;
            // Ensure children property exists
            if (!parent.children) {
                parent.children = [];
            }
            parent.children.push(nestedTask);
        } else {
            rootTasks.push(nestedTask);
        }
    });

    // Sort children by order
    taskMap.forEach(task => {
        if (task.children) {
            task.children.sort((a, b) => (a.order || 0) - (b.order || 0));
        }
    });

    // Sort root tasks by order
    rootTasks.sort((a, b) => (a.order || 0) - (b.order || 0));

    return rootTasks;
  }, [tasksForProject]);


  const columns = useMemo(() => ({
    todo: nestedTasks.filter(task => task.status === 'todo'),
    inprogress: nestedTasks.filter(task => task.status === 'inprogress'),
    done: nestedTasks.filter(task => task.status === 'done'),
    recurring: nestedTasks.filter(task => task.status === 'recurring'),
  }), [nestedTasks]);

  const sensors = useSensors(
    useSensor(PointerSensor, {
      activationConstraint: {
        distance: 8,
      },
    })
  );

  const handleDragEnd = async (event: DragEndEvent) => {
    const { active, over } = event;

    if (active.id !== over?.id && over) {
        const activeTask = allTasks.find(t => t.id === active.id);
        
        // Correctly find the "over" task from the nested structure, as that's what's rendered.
        const overTask = nestedTasks.find(t => t.id === over.id);

        if (!activeTask) return;

        // Determine the new status from the column the task was dropped into.
        const overColumnStatus = (over.data.current?.sortable.containerId || overTask?.status) as Task['status'];
        
        if (activeTask.status !== overColumnStatus) {
            await updateTask(active.id as string, { status: overColumnStatus });
            toast({ title: "Task Moved", description: `Task status updated to "${overColumnStatus}".`});
        }
    }
  };


  if (isLoadingTasks || isLoadingProjects) {
      return (
          <div className="flex items-center justify-center h-full">
              <Loader2 className="h-10 w-10 animate-spin text-primary" />
              <p className="ml-3 text-muted-foreground">Loading your task board...</p>
          </div>
      );
  }

  return (
    <div className="flex flex-col h-full">
      <DashboardHeader
        pageIcon={SquareKanban}
        pageTitle={<h1 className="text-2xl font-bold font-headline">Task Board</h1>}
      >
        <div className="w-full sm:w-64">
           <Select value={activeProjectId || ''} onValueChange={setActiveProjectId}>
            <SelectTrigger>
              <SelectValue placeholder="Select a project..." />
            </SelectTrigger>
            <SelectContent>
              {projects.length > 0 ? (
                projects.map(project => (
                  <SelectItem key={project.id} value={project.id}>
                    {project.name}
                  </SelectItem>
                ))
              ) : (
                <div className="p-2 text-center text-sm text-muted-foreground">No projects found.</div>
              )}
            </SelectContent>
          </Select>
        </div>
      </DashboardHeader>
      
      <div className="flex-grow p-4 sm:p-6 lg:p-8 overflow-auto">
        <DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={handleDragEnd}>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6 items-start">
              {Object.entries(columns).map(([status, tasks]) => (
                  <TaskColumn
                      key={status}
                      title={status.charAt(0).toUpperCase() + status.slice(1)}
                      status={status as 'todo' | 'inprogress' | 'done' | 'recurring'}
                      tasks={tasks}
                      onEditTask={() => {}} // Placeholder
                      onDeleteTask={() => {}} // Placeholder
                      onAddTask={() => {}} // Placeholder
                  />
              ))}
          </div>
        </DndContext>
      </div>
    </div>
  );
}
