// src/components/dashboard/people/PeoplePageContent.tsx
"use client";

import React from 'react';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Users, UserPlus, Info } from 'lucide-react';
import { Alert, AlertTitle, AlertDescription } from '@/components/ui/alert';

// This is a placeholder component.
// In the future, it will fetch and display a list of people from Firestore.

export default function PeoplePageContent() {
  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-3">
          <Users className="h-8 w-8 text-primary" />
          <div>
            <h1 className="text-3xl font-bold font-headline">People</h1>
            <p className="text-muted-foreground">
              A central directory of all collaborators identified by the AI.
            </p>
          </div>
        </div>
        <button className="px-4 py-2 bg-primary text-primary-foreground rounded-md flex items-center gap-2 hover:bg-primary/90">
          <UserPlus className="h-4 w-4" />
          <span>Add Person Manually</span>
        </button>
      </div>

      <Alert>
        <Info className="h-4 w-4" />
        <AlertTitle>Coming Soon!</AlertTitle>
        <AlertDescription>
          This view will soon be populated automatically when you process a meeting transcript. The AI will extract attendees and list them here. Clicking on a person will show you all tasks assigned to them across all your sessions.
        </AlertDescription>
      </Alert>

      <Card>
        <CardHeader>
          <CardTitle>Directory</CardTitle>
          <CardDescription>
            No people have been extracted yet. Process a meeting transcript in the "Chat" or "Planning" page to get started.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <div className="text-center py-12 text-muted-foreground">
            <Users className="h-12 w-12 mx-auto mb-4" />
            <p>People directory is empty.</p>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
