// src/components/layouts/DashboardPageLayout.tsx
"use client";

import type { ReactNode } from 'react';
import { useAuth } from '@/contexts/AuthContext';
import { useRouter } from 'next/navigation';
import React, { useEffect } from 'react';
import SidebarNav from '@/components/dashboard/SidebarNav';
import HeaderNav from '@/components/dashboard/HeaderNav';
import { Logo } from '@/components/ui/logo';
import {
  SidebarProvider,
  Sidebar,
  SidebarHeader,
  SidebarContent,
  SidebarFooter,
  SidebarTrigger,
  SidebarInset,
} from '@/components/ui/sidebar'; 
import AnimatedTaskHero from '@/components/landing/AnimatedTaskHero';
import OnboardingWizard from '@/components/auth/OnboardingWizard';

const DashboardContentWrapper = ({ children }: { children: ReactNode }) => {
  const { user, loading } = useAuth();
  const router = useRouter();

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

  return (
    <>
      {!user.onboardingCompleted && <OnboardingWizard />}
      {children}
    </>
  );
};

export default function DashboardPageLayout({ children }: { children: ReactNode }) {
  return (
    <DashboardContentWrapper>
      <SidebarProvider defaultOpen={true}>
        <Sidebar variant="inset" collapsible="icon" side="left">
          <SidebarHeader className="p-4">
            <div className="flex items-center justify-between">
               <Logo size="md" />
               <div className="md:hidden">
                  <SidebarTrigger/>
               </div>
            </div>
          </SidebarHeader>
          <SidebarContent>
            <SidebarNav />
          </SidebarContent>
          <SidebarFooter className="p-2 border-t border-sidebar-border">
          </SidebarFooter>
        </Sidebar>
        
        <SidebarInset>
          <div className="flex flex-col h-screen z-0">
            <HeaderNav />
            <main className="flex-1 px-4 sm:px-6 lg:px-8 py-6 overflow-y-auto"> 
              {children}
            </main>
          </div>
        </SidebarInset>
      </SidebarProvider>
    </DashboardContentWrapper>
  );
}
