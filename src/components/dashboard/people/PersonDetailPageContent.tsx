
// src/components/dashboard/people/PersonDetailPageContent.tsx
"use client";

import React, { useState, useEffect } from 'react';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { Button } from '@/components/ui/button';
import { User, Info, Mail, Phone, Loader2, Briefcase } from 'lucide-react';
import { useAuth } from '@/contexts/AuthContext';
import { getPersonDetails, getTasksForPerson, onTasksForPersonSnapshot, type PersonWithTaskCount } from '@/lib/firebase/firestore';
import type { Task } from '@/types/project';
import Link from 'next/link';
import { format } from 'date-fns';

interface PersonDetailPageContentProps {
  personId: string;
}

const getInitials = (name: string | null | undefined) => {
    if (!name) return 'U';
    return name.split(' ').map(n => n[0]).join('').toUpperCase().substring(0, 2);
};

export default function PersonDetailPageContent({ personId }: PersonDetailPageContentProps) {
  const { user } = useAuth();
  const [person, setPerson] = useState<PersonWithTaskCount | null>(null);
  const [tasks, setTasks] = useState<Task[]>([]);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    if (user?.uid && personId) {
      const fetchDetails = async () => {
        setIsLoading(true);
        try {
          const personDetails = await getPersonDetails(user.uid, personId);
          setPerson(personDetails);
        } catch (error) {
          console.error("Error fetching person details:", error);
        }
      };
      fetchDetails();

      const unsubscribe = onTasksForPersonSnapshot(user.uid, personId, (loadedTasks) => {
          setTasks(loadedTasks);
          setIsLoading(false);
      });
      return () => unsubscribe();
    }
  }, [user, personId]);
  
  if (isLoading) {
      return (
        <div className="flex items-center justify-center py-20">
            <Loader2 className="h-10 w-10 animate-spin text-primary" />
            <p className="ml-3 text-muted-foreground">Loading person details...</p>
        </div>
      );
  }

  if (!person) {
    return (
      <div className="text-center py-20">
        <h2 className="text-2xl font-bold">Person Not Found</h2>
        <p className="text-muted-foreground">The person you are looking for does not exist or could not be loaded.</p>
        <Link href="/people"><Button variant="link" className="mt-4">Back to People Directory</Button></Link>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center gap-4">
        <Avatar className="w-20 h-20 border-4 border-primary/20">
            <AvatarImage src={person.avatarUrl || `https://api.dicebear.com/8.x/initials/svg?seed=${person.name}`} alt={person.name} />
            <AvatarFallback className="text-3xl">{getInitials(person.name)}</AvatarFallback>
        </Avatar>
        <div>
            <h1 className="text-4xl font-bold font-headline">{person.name}</h1>
            <div className="text-muted-foreground flex items-center gap-4 mt-1">
                {person.email && <p className="flex items-center gap-2"><Mail className="h-4 w-4" /><span>{person.email}</span></p>}
                {person.title && <p className="flex items-center gap-2"><Briefcase className="h-4 w-4" /><span>{person.title}</span></p>}
            </div>
        </div>
      </div>
      
      <Card>
        <CardHeader>
          <CardTitle>Assigned Tasks ({tasks.length})</CardTitle>
          <CardDescription>A complete history of all tasks assigned to {person.name} from any source.</CardDescription>
        </CardHeader>
        <CardContent>
          {tasks.length > 0 ? (
            <div className="space-y-3">
              {tasks.map(task => (
                <div key={task.id} className="p-3 rounded-md border bg-card hover:bg-muted/50 transition-colors">
                  <div className="flex justify-between items-start">
                    <div>
                      <p className="font-semibold">{task.title}</p>
                      {task.description && <p className="text-sm text-muted-foreground mt-1">{task.description}</p>}
                    </div>
                    <div className="text-right text-sm">
                      <p className="capitalize">{task.status}</p>
                      <p className="text-xs text-muted-foreground">{task.dueAt ? format(new Date(task.dueAt as string), 'MMM d, yyyy') : 'No due date'}</p>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          ) : (
             <div className="text-center py-12 text-muted-foreground">
                <p>No tasks have been assigned to {person.name} yet.</p>
             </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
