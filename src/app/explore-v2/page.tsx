// src/app/explore-v2/page.tsx
import DashboardPageLayout from '@/components/layouts/DashboardPageLayout';
import ExploreV2PageContent from '@/components/dashboard/explore-v2/ExploreV2PageContent';
import type { Metadata } from 'next';

export const metadata: Metadata = {
  title: 'Canvas | TaskWiseAI',
  description: 'Visually organize and connect AI-generated concepts on an interactive canvas.',
};

export default function ExploreV2Page() {
  return (
    <DashboardPageLayout>
      <div className="p-4 sm:p-6 lg:p-8 h-full">
        <ExploreV2PageContent />
      </div>
    </DashboardPageLayout>
  );
}
