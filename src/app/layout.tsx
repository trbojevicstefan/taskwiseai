
import type { Metadata } from 'next';
import Script from 'next/script'; // Added for GIS
import './globals.css';
import { AuthProvider } from '@/contexts/AuthContext';
import { ChatHistoryProvider } from '@/contexts/ChatHistoryContext';
import { PlanningHistoryProvider } from '@/contexts/PlanningHistoryContext';
import { IntegrationsProvider } from '@/contexts/IntegrationsContext';
import { Toaster } from "@/components/ui/toaster";
import { ThemeProvider } from "next-themes";
import { PasteActionProvider } from '@/contexts/PasteActionContext';
import GlobalPasteHandler from '@/components/common/GlobalPasteHandler';
import { ExploreHistoryProvider } from '@/contexts/ExploreHistoryContext';
import { FolderProvider } from '@/contexts/FolderContext';
import { TaskProvider } from '@/contexts/TaskContext';
import { UIStateProvider } from '@/contexts/UIStateContext'; // New import

export const metadata: Metadata = {
  title: 'TaskWiseAI',
  description: 'Chat-to-Task platform by Firebase Studio',
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" suppressHydrationWarning>
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
        <link href="https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700&display=swap" rel="stylesheet" />
      </head>
      <body className="font-body antialiased">
        <ThemeProvider
          attribute="class"
          defaultTheme="system"
          enableSystem
          disableTransitionOnChange
        >
          <UIStateProvider>
            <AuthProvider>
              <IntegrationsProvider>
                <TaskProvider>
                  <FolderProvider>
                    <PasteActionProvider>
                      <ChatHistoryProvider>
                        <PlanningHistoryProvider>
                          <ExploreHistoryProvider>
                                <GlobalPasteHandler />
                                {children}
                                <Toaster />
                          </ExploreHistoryProvider>
                        </PlanningHistoryProvider>
                      </ChatHistoryProvider>
                    </PasteActionProvider>
                  </FolderProvider>
                </TaskProvider>
              </IntegrationsProvider>
            </AuthProvider>
          </UIStateProvider>
        </ThemeProvider>
        <Script src="https://accounts.google.com/gsi/client" async defer />
      </body>
    </html>
  );
}
