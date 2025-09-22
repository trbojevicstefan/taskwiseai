// src/components/layouts/DashboardPageLayout.tsx
"use client";

import type { ReactNode } from 'react';
import { useAuth } from '@/contexts/AuthContext';
import { useRouter } from 'next/navigation';
import React, { useEffect, useState } from 'react';
import SidebarNav from '@/components/dashboard/SidebarNav';
import { Logo } from '@/components/ui/logo';
import {
  SidebarProvider,
  Sidebar,
  SidebarHeader,
  SidebarContent,
} from '@/components/ui/sidebar'; 
import AnimatedTaskHero from '@/components/landing/AnimatedTaskHero';
import OnboardingWizard from '@/components/auth/OnboardingWizard';

const DashboardContentWrapper = ({ children }: { children: ReactNode }) => {
  const { user, loading } = useAuth();
  const router = useRouter();
  const [showWizard, setShowWizard] = useState(false);

  useEffect(() => {
    if (!loading && !user) {
      router.replace('/login');
    }
    if (!loading && user) {
        setShowWizard(!user.onboardingCompleted);
    }
  }, [user, loading, router]);
  
  if (loading || (!user && typeof window !== 'undefined' && window.location.pathname !== '/login')) {
      return (
          <div className="flex flex-col items-center justify-center min-h-screen bg-background p-4 overflow-hidden">
              <Logo size="lg" className="mb-6" />
              <div className="relative w-full max-w-2xl h-96 flex items-center justify-center">
                  <AnimatedTaskHero />
              </div>
              <p className="mt-8 text-muted-foreground font-body text-lg">
                  Loading your workspace...
              </p>
          </div>
      );
  }

  // Render children immediately, and overlay the wizard if needed.
  // This prevents re-mounting children when the wizard closes.
  return (
    <>
      {showWizard && <OnboardingWizard />}
      {children}
    </>
  );
};

export default function DashboardPageLayout({ children }: { children: ReactNode }) {
  return (
    <DashboardContentWrapper>
      <SidebarProvider defaultOpen={true}>
        <div className="flex h-screen bg-muted/30">
          <Sidebar collapsible="icon" side="left">
            <SidebarHeader className="p-4 flex items-center group-data-[collapsible=icon]:justify-center">
              <Logo size="md" />
            </SidebarHeader>
            <SidebarContent>
              <SidebarNav />
            </SidebarContent>
          </Sidebar>
          <main className="flex-1 flex flex-col h-screen overflow-hidden">
            {children}
          </main>
        </div>
      </SidebarProvider>
    </DashboardContentWrapper>
  );
}
