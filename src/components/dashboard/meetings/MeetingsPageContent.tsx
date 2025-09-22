// src/components/dashboard/meetings/MeetingsPageContent.tsx
"use client";

import React from 'react';
import Link from 'next/link';
import { Video, Loader2, Info } from 'lucide-react';
import DashboardHeader from '../DashboardHeader';
import { useMeetingHistory } from '@/contexts/MeetingHistoryContext';
import { Alert, AlertTitle, AlertDescription } from '@/components/ui/alert';
import { Card, CardHeader, CardTitle, CardDescription, CardContent, CardFooter } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { formatDistanceToNow } from 'date-fns';

export default function MeetingsPageContent() {
  const { meetings, isLoadingMeetingHistory } = useMeetingHistory();

  const renderContent = () => {
    if (isLoadingMeetingHistory) {
      return (
        <div className="flex items-center justify-center py-20">
          <Loader2 className="h-10 w-10 animate-spin text-primary" />
          <p className="ml-3 text-muted-foreground">Loading meeting history...</p>
        </div>
      );
    }

    if (meetings.length === 0) {
      return (
        <Card className="mt-6">
            <CardHeader>
              <CardTitle>No Meetings Found</CardTitle>
              <CardDescription>
                Your processed meetings will appear here.
              </CardDescription>
            </CardHeader>
            <CardContent>
              <div className="text-center py-12 text-muted-foreground">
                <Video className="h-12 w-12 mx-auto mb-4" />
                <p className="font-semibold">Your meeting history is empty.</p>
                <p className="text-sm mt-1">To get started, paste a meeting transcript anywhere in the app and select the "Meeting Transcript" style.</p>
              </div>
            </CardContent>
          </Card>
      );
    }

    return (
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6 mt-6">
        {meetings.map(meeting => (
          <Link href={`/meetings/${meeting.id}`} key={meeting.id} passHref>
            <Card className="hover:border-primary h-full hover:shadow-lg transition-all cursor-pointer flex flex-col">
              <CardHeader>
                <CardTitle className="truncate">{meeting.title}</CardTitle>
                <CardDescription>
                  {meeting.lastActivityAt?.toDate ? 
                    formatDistanceToNow(meeting.lastActivityAt.toDate(), { addSuffix: true }) : 
                    'Just now'
                  }
                </CardDescription>
              </CardHeader>
              <CardContent className="flex-grow">
                <p className="text-sm text-muted-foreground line-clamp-3">{meeting.summary}</p>
              </CardContent>
              <CardFooter className="flex justify-between items-center text-xs text-muted-foreground">
                  <span>{meeting.attendees.length} Attendee{meeting.attendees.length !== 1 && 's'}</span>
                  <Badge variant="secondary">{meeting.extractedTasks.length} Action Item{meeting.extractedTasks.length !== 1 && 's'}</Badge>
              </CardFooter>
            </Card>
          </Link>
        ))}
      </div>
    );
  };


  return (
    <div className="flex flex-col h-full">
      <DashboardHeader
        pageIcon={Video}
        pageTitle={<h1 className="text-2xl font-bold font-headline">Meetings</h1>}
      />
      <div className="flex-grow p-4 sm:p-6 lg:p-8 overflow-auto">
        <Alert>
          <Info className="h-4 w-4" />
          <AlertTitle>Your Meeting Command Center</AlertTitle>
          <AlertDescription>
            This is the new home for your meeting history. Every meeting you process will appear here, ready for review or to be turned into a chat or plan.
          </AlertDescription>
        </Alert>

        {renderContent()}
      </div>
    </div>
  );
}
