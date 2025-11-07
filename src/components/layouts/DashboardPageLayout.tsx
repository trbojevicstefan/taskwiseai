// src/components/layouts/DashboardPageLayout.tsx
"use client";

import type { ReactNode } from 'react';
import { useAuth } from '@/contexts/AuthContext';
import { useRouter } from 'next/navigation';
import React, { useEffect } from 'react';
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

  // This effect is now just for showing the loading screen or handling a logged-out user trying to access a protected route.
  // The primary redirection logic is in AuthContext.
  useEffect(() => {
    if (!loading && !user) {
      router.replace('/login');
    }
  }, [user, loading, router]);

  if (loading || !user) {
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

  // Once user is loaded, decide whether to show the app or the onboarding wizard.
  return (
    <>
      {!user.onboardingCompleted && <OnboardingWizard />}
      {user.onboardingCompleted && children}
    </>
  );
};

export default function DashboardPageLayout({ children }: { children: ReactNode }) {
  return (
    <DashboardContentWrapper>
      <SidebarProvider defaultOpen={true}>
        <div className="flex h-screen bg-muted/30">
          <Sidebar variant="sidebar" collapsible="icon" side="left">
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
