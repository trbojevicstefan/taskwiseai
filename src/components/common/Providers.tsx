// src/components/common/Providers.tsx
"use client";

import { AuthProvider } from '@/contexts/AuthContext';
import { ChatHistoryProvider } from '@/contexts/ChatHistoryContext';
import { PlanningHistoryProvider } from '@/contexts/PlanningHistoryContext';
import { IntegrationsProvider } from '@/contexts/IntegrationsContext';
import { ThemeProvider } from "next-themes";
import { PasteActionProvider } from '@/contexts/PasteActionContext';
import GlobalPasteHandler from '@/components/common/GlobalPasteHandler';
import { ExploreHistoryProvider } from '@/contexts/ExploreHistoryContext';
import { CanvasHistoryProvider } from '@/contexts/CanvasHistoryContext';
import { FolderProvider } from '@/contexts/FolderContext';
import { TaskProvider } from '@/contexts/TaskContext';
import { UIStateProvider } from '@/contexts/UIStateContext';
import { MeetingHistoryProvider } from '@/contexts/MeetingHistoryContext';

export function Providers({ children }: { children: React.ReactNode }) {
    // The OnboardingWizard, rendered inside AuthProvider, needs access to these contexts.
    // Therefore, they must wrap AuthProvider.
    const OnboardingDependencies = [
        FolderProvider,
        PlanningHistoryProvider,
        ChatHistoryProvider,
        ExploreHistoryProvider,
        MeetingHistoryProvider,
    ];

    return (
      <ThemeProvider
        attribute="class"
        defaultTheme="system"
        enableSystem
        disableTransitionOnChange
      >
        <UIStateProvider>
            <PasteActionProvider>
                <GlobalPasteHandler />
                
                {/* Nest the providers required by the Onboarding Wizard */}
                {OnboardingDependencies.reduceRight((acc, Provider) => <Provider>{acc}</Provider>,
                    <AuthProvider>
                      <TaskProvider>
                        <IntegrationsProvider>
                          <CanvasHistoryProvider>
                              {children}
                          </CanvasHistoryProvider>
                        </IntegrationsProvider>
                      </TaskProvider>
                    </AuthProvider>
                )}

            </PasteActionProvider>
        </UIStateProvider>
      </ThemeProvider>
    )
}
