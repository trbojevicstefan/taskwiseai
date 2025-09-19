
// src/app/explore/page.tsx
import DashboardPageLayout from '@/components/layouts/DashboardPageLayout';
import ExplorePageContent from '@/components/dashboard/explore/ExplorePageContent';
import type { Metadata } from 'next';

export const metadata: Metadata = {
  title: 'Explore | TaskWiseAI',
  description: 'Visually explore and interact with AI-generated task breakdowns.',
};

export default function ExplorePage() {
  return (
    <DashboardPageLayout>
        <div className="p-4 sm:p-6 lg:p-8 h-full">
            <ExplorePageContent />
      </div>
    </DashboardPageLayout>
  );
}
