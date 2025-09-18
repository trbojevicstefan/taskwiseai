// src/components/dashboard/people/PersonDetailPageContent.tsx
"use client";

import React, { useState, useEffect, useMemo } from 'react';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { Button } from '@/components/ui/button';
import { User, Info, Mail, Phone, Loader2, Briefcase, Save, MessageSquare, Bot, FileText, Slack } from 'lucide-react';
import { useAuth } from '@/contexts/AuthContext';
import { getPersonDetails, getTasksForPerson, onTasksForPersonSnapshot, updatePersonInFirestore } from '@/lib/firebase/firestore';
import type { Person, PersonWithTaskCount } from '@/types/person';
import type { Task } from '@/types/project';
import Link from 'next/link';
import { format } from 'date-fns';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { useToast } from '@/hooks/use-toast';
import { Badge } from '@/components/ui/badge';

interface PersonDetailPageContentProps {
  personId: string;
}

const getInitials = (name: string | null | undefined) => {
    if (!name) return 'U';
    return name.split(' ').map(n => n[0]).join('').toUpperCase().substring(0, 2);
};

export default function PersonDetailPageContent({ personId }: PersonDetailPageContentProps) {
  const { user } = useAuth();
  const { toast } = useToast();
  const [person, setPerson] = useState<PersonWithTaskCount | null>(null);
  const [editablePerson, setEditablePerson] = useState<Partial<Person>>({});
  const [tasks, setTasks] = useState<Task[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);
  
  const hasChanges = useMemo(() => {
    if (!person || Object.keys(editablePerson).length === 0) return false;
    for (const key in editablePerson) {
      if (editablePerson[key as keyof Person] !== person[key as keyof Person]) {
        return true;
      }
    }
    return false;
  }, [person, editablePerson]);

  useEffect(() => {
    if (user?.uid && personId) {
      const fetchDetails = async () => {
        setIsLoading(true);
        try {
          const personDetails = await getPersonDetails(user.uid, personId);
          setPerson(personDetails);
          setEditablePerson(personDetails || {});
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

  const handleInputChange = (field: keyof Person, value: string | string[]) => {
      setEditablePerson(prev => ({ ...prev, [field]: value }));
  }

  const handleAliasChange = (e: React.ChangeEvent<HTMLInputElement>) => {
      const aliases = e.target.value.split(',').map(alias => alias.trim());
      handleInputChange('aliases', aliases);
  }

  const handleSaveChanges = async () => {
    if (!user || !person || !hasChanges) return;
    setIsSaving(true);
    try {
        await updatePersonInFirestore(user.uid, person.id, editablePerson);
        // Refetch the person to update the main state
        const updatedPersonDetails = await getPersonDetails(user.uid, person.id);
        setPerson(updatedPersonDetails);
        setEditablePerson(updatedPersonDetails || {});
        toast({ title: "Profile Updated", description: `${person.name}'s profile has been saved.`});
    } catch (error) {
        console.error("Error updating person profile:", error);
        toast({ title: "Save Failed", description: "Could not save the changes.", variant: "destructive"});
    } finally {
        setIsSaving(false);
    }
  }
  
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
      <Card>
        <CardContent className="p-6">
            <div className="flex flex-col sm:flex-row items-center gap-6">
                <Avatar className="w-24 h-24 border-4 border-primary/20">
                    <AvatarImage src={editablePerson.avatarUrl || `https://api.dicebear.com/8.x/initials/svg?seed=${editablePerson.name}`} alt={editablePerson.name} />
                    <AvatarFallback className="text-4xl">{getInitials(editablePerson.name)}</AvatarFallback>
                </Avatar>
                <div className="space-y-3 flex-1 w-full">
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                        <div>
                            <Label htmlFor="person-name">Name</Label>
                            <Input id="person-name" value={editablePerson.name || ''} onChange={(e) => handleInputChange('name', e.target.value)} />
                        </div>
                        <div>
                            <Label htmlFor="person-title">Title</Label>
                            <Input id="person-title" value={editablePerson.title || ''} onChange={(e) => handleInputChange('title', e.target.value)} placeholder="e.g. Project Manager" />
                        </div>
                         <div>
                            <Label htmlFor="person-email">Email</Label>
                            <Input id="person-email" type="email" value={editablePerson.email || ''} onChange={(e) => handleInputChange('email', e.target.value)} placeholder="person@example.com" />
                        </div>
                         <div>
                            <Label htmlFor="person-avatar">Avatar URL</Label>
                            <Input id="person-avatar" value={editablePerson.avatarUrl || ''} onChange={(e) => handleInputChange('avatarUrl', e.target.value)} placeholder="https://..." />
                        </div>
                    </div>
                </div>
            </div>
             {hasChanges && (
                <div className="flex justify-end mt-4">
                    <Button onClick={handleSaveChanges} disabled={isSaving}>
                        {isSaving && <Loader2 className="mr-2 h-4 w-4 animate-spin"/>}
                        Save Profile Changes
                    </Button>
                </div>
            )}
        </CardContent>
      </Card>

       <Card>
            <CardHeader>
                <CardTitle>Integration Aliases</CardTitle>
                <CardDescription>Add nicknames or IDs from other platforms to improve future fuzzy matching when extracting people from transcripts.</CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
                 <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div>
                        <Label htmlFor="slack-id" className="flex items-center"><Slack className="mr-2 h-4 w-4" /> Slack Member ID</Label>
                        <Input id="slack-id" value={editablePerson.slackId || ''} onChange={(e) => handleInputChange('slackId', e.target.value)} placeholder="e.g. U02ABC123" />
                    </div>
                     <div>
                        <Label htmlFor="fireflies-id" className="flex items-center"><Bot className="mr-2 h-4 w-4" /> Fireflies.ai Nickname</Label>
                        <Input id="fireflies-id" value={editablePerson.firefliesId || ''} onChange={(e) => handleInputChange('firefliesId', e.target.value)} placeholder="e.g. 'Stefan'" />
                    </div>
                     <div>
                        <Label htmlFor="phantombuster-id" className="flex items-center"><FileText className="mr-2 h-4 w-4" /> PhantomBuster ID</Label>
                        <Input id="phantombuster-id" value={editablePerson.phantomBusterId || ''} onChange={(e) => handleInputChange('phantomBusterId', e.target.value)} />
                    </div>
                    <div>
                        <Label htmlFor="aliases" className="flex items-center"><MessageSquare className="mr-2 h-4 w-4" /> Other Aliases (comma-separated)</Label>
                        <Input id="aliases" value={(editablePerson.aliases || []).join(', ')} onChange={handleAliasChange} placeholder="e.g. Stef, Steve, The Boss" />
                    </div>
                </div>
                 {hasChanges && (
                    <div className="flex justify-end pt-4 border-t">
                        <Button onClick={handleSaveChanges} disabled={isSaving}>
                            {isSaving && <Loader2 className="mr-2 h-4 w-4 animate-spin"/>}
                            Save Aliases
                        </Button>
                    </div>
                )}
            </CardContent>
        </Card>
      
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
                      <Badge variant={
                          task.status === 'done' ? 'default' : 
                          task.status === 'inprogress' ? 'secondary' : 'outline'
                      } className="capitalize">{task.status}</Badge>
                      <p className="text-xs text-muted-foreground mt-1">{task.dueAt ? format(new Date(task.dueAt as string), 'MMM d, yyyy') : 'No due date'}</p>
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
