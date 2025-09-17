
"use client";

import { AuthProvider } from '@/contexts/AuthContext';
import { ChatHistoryProvider } from '@/contexts/ChatHistoryContext';
import { PlanningHistoryProvider } from '@/contexts/PlanningHistoryContext';
import { IntegrationsProvider } from '@/contexts/IntegrationsContext';
import { ThemeProvider } from "next-themes";
import { PasteActionProvider } from '@/contexts/PasteActionContext';
import GlobalPasteHandler from '@/components/common/GlobalPasteHandler';
import { ExploreHistoryProvider } from '@/contexts/ExploreHistoryContext';
import { FolderProvider } from '@/contexts/FolderContext';
import { TaskProvider } from '@/contexts/TaskContext';
import { UIStateProvider } from '@/contexts/UIStateContext';

export function Providers({ children }: { children: React.ReactNode }) {
    return (
      <ThemeProvider
        attribute="class"
        defaultTheme="system"
        enableSystem
        disableTransitionOnChange
      >
        <UIStateProvider>
            <FolderProvider>
              <TaskProvider>
                <PlanningHistoryProvider>
                  <ExploreHistoryProvider>
                    <ChatHistoryProvider>
                      <IntegrationsProvider>
                          <PasteActionProvider>
                              <AuthProvider>
                                <GlobalPasteHandler />
                                {children}
                              </AuthProvider>
                          </PasteActionProvider>
                      </IntegrationsProvider>
                    </ChatHistoryProvider>
                  </ExploreHistoryProvider>
                </PlanningHistoryProvider>
              </TaskProvider>
            </FolderProvider>
        </UIStateProvider>
      </ThemeProvider>
    )
}
