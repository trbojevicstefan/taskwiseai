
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
import { MeetingHistoryProvider } from '@/contexts/MeetingHistoryContext'; // New

export function Providers({ children }: { children: React.ReactNode }) {
    return (
      <ThemeProvider
        attribute="class"
        defaultTheme="system"
        enableSystem
        disableTransitionOnChange
      >
        <UIStateProvider>
            <AuthProvider>
              <FolderProvider>
                <TaskProvider>
                  <IntegrationsProvider>
                    <MeetingHistoryProvider>
                      <ChatHistoryProvider>
                        <PlanningHistoryProvider>
                          <ExploreHistoryProvider>
                            <CanvasHistoryProvider>
                              <PasteActionProvider>
                                <GlobalPasteHandler />
                                {children}
                              </PasteActionProvider>
                            </CanvasHistoryProvider>
                          </ExploreHistoryProvider>
                        </PlanningHistoryProvider>
                      </ChatHistoryProvider>
                    </MeetingHistoryProvider>
                  </IntegrationsProvider>
                </TaskProvider>
              </FolderProvider>
            </AuthProvider>
        </UIStateProvider>
      </ThemeProvider>
    )
}
