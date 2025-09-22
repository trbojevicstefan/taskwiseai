// src/components/dashboard/meetings/MeetingsPageContent.tsx
"use client";

import React from 'react';
import { Video } from 'lucide-react';
import DashboardHeader from '../DashboardHeader';
import { Alert, AlertTitle, AlertDescription } from '@/components/ui/alert';

export default function MeetingsPageContent() {
  return (
    <div className="flex flex-col h-full">
      <DashboardHeader
        pageIcon={Video}
        pageTitle={<h1 className="text-2xl font-bold font-headline">Meetings</h1>}
      />
      <div className="flex-grow p-4 sm:p-6 lg:p-8">
        <Alert>
          <AlertTitle>Under Construction</AlertTitle>
          <AlertDescription>
            This is the new home for your meeting history. Soon you'll be able to view, search, and process all your imported meetings right here.
          </AlertDescription>
        </Alert>
      </div>
    </div>
  );
}
