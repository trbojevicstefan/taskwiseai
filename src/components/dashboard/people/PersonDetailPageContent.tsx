// src/components/dashboard/people/PersonDetailPageContent.tsx
"use client";

import React from 'react';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { User, Info, Mail, Phone } from 'lucide-react';

// This is a placeholder component for the person detail page.
// In the future, it will fetch and display detailed information and tasks for a specific person.

interface PersonDetailPageContentProps {
  personId: string;
}

export default function PersonDetailPageContent({ personId }: PersonDetailPageContentProps) {
  // Placeholder data - in a real app, you'd fetch this based on personId
  const person = {
    name: "Jane Doe (Placeholder)",
    email: "jane.doe@example.com",
    title: "Project Manager",
    tasksCount: 12,
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center gap-4">
        <div className="w-16 h-16 bg-primary/20 text-primary rounded-full flex items-center justify-center">
            <User className="h-8 w-8" />
        </div>
        <div>
            <h1 className="text-3xl font-bold font-headline">{person.name}</h1>
            <p className="text-muted-foreground flex items-center gap-2 mt-1">
                <Mail className="h-4 w-4" />
                <span>{person.email}</span>
            </p>
        </div>
      </div>
      
       <Alert>
        <Info className="h-4 w-4" />
        <AlertTitle>Coming Soon!</AlertTitle>
        <AlertDescription>
          This page will soon show a complete history of all tasks assigned to this person from any Chat, Plan, or other source. You'll be able to filter, sort, and share these tasks directly from here.
        </AlertDescription>
      </Alert>


      <Card>
        <CardHeader>
          <CardTitle>Assigned Tasks</CardTitle>
          <CardDescription>A list of all tasks assigned to {person.name}.</CardDescription>
        </CardHeader>
        <CardContent>
          <div className="text-center py-12 text-muted-foreground">
            <p>Task aggregation is under development.</p>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
