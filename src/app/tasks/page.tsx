// src/app/tasks/page.tsx
import DashboardPageLayout from '@/components/layouts/DashboardPageLayout';
import TaskBoardPageContent from '@/components/dashboard/tasks/TaskBoardPageContent';
import type { Metadata } from 'next';

export const metadata: Metadata = {
  title: 'Tasks | TaskWiseAI',
  description: 'Manage your tasks with a Kanban board.',
};

export default function TasksPage() {
  return (
    <DashboardPageLayout>
       <div className="p-4 sm:p-6 lg:p-8 h-full">
            <TaskBoardPageContent />
       </div>
    </DashboardPageLayout>
  );
}
