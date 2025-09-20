// src/components/dashboard/DashboardHeader.tsx
"use client";

import { SidebarTrigger } from "@/components/ui/sidebar";
import HeaderNav from "./HeaderNav";

interface DashboardHeaderProps {
  pageIcon: React.ElementType;
  pageTitle: React.ReactNode;
  children?: React.ReactNode;
}

export default function DashboardHeader({ pageIcon: Icon, pageTitle, children }: DashboardHeaderProps) {
  return (
    <div className="p-4 border-b border-border flex-shrink-0 bg-background">
      <div className="flex flex-row justify-between items-center gap-3">
        <div className="flex items-center gap-2 flex-grow min-w-0">
          <SidebarTrigger />
          <div className="flex-grow min-w-0 flex items-center gap-2">
             <Icon className="mr-0 h-6 w-6 text-primary flex-shrink-0 hidden sm:block" />
             <div className="flex-grow min-w-0">{pageTitle}</div>
          </div>
        </div>
        <div className="flex items-center gap-2 flex-shrink-0 self-center">
          {children}
          <HeaderNav />
        </div>
      </div>
    </div>
  );
}
