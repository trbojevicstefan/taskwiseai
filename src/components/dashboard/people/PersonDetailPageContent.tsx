// src/components/dashboard/people/PersonDetailPageContent.tsx
"use client";

import React, { useState, useEffect, useMemo } from 'react';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { Button } from '@/components/ui/button';
import { User, Info, Mail, Phone, Loader2, Briefcase, Save, MessageSquare, Bot, FileText, Slack, Edit3, CheckCircle2, X } from 'lucide-react';
import { useAuth } from '@/contexts/AuthContext';
import { getPersonDetails, onTasksForPersonSnapshot, updatePersonInFirestore } from '@/lib/firebase/firestore';
import type { Person, PersonWithTaskCount } from '@/types/person';
import type { Task } from '@/types/project';
import Link from 'next/link';
import { format } from 'date-fns';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { useToast } from '@/hooks/use-toast';
import { Badge } from '@/components/ui/badge';
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from "@/components/ui/accordion";
import { cn } from '@/lib/utils';
import { motion } from 'framer-motion';


interface PersonDetailPageContentProps {
  personId: string;
}

const getInitials = (name: string | null | undefined) => {
    if (!name) return 'U';
    return name.split(' ').map(n => n[0]).join('').toUpperCase().substring(0, 2);
};

const DetailField = ({ 
    icon: Icon, 
    label, 
    value, 
    placeholder,
    isEditing,
    onChange,
    className,
    gradient = false
}: {
    icon: React.ElementType;
    label: string;
    value: string;
    placeholder: string;
    isEditing: boolean;
    onChange: (e: React.ChangeEvent<HTMLInputElement>) => void;
    className?: string;
    gradient?: boolean;
}) => (
    <div className={cn(
        "p-4 rounded-lg bg-card/50 border border-border/30 relative group", 
        "transition-all duration-300 hover:border-primary/50 hover:bg-card/70",
        className
    )}>
        <Label htmlFor={`person-${label.toLowerCase()}`} className="flex items-center text-sm font-medium text-muted-foreground mb-1">
            <Icon className="mr-2 h-4 w-4" />
            {label}
        </Label>
        
        {gradient && <div className="absolute inset-0 -z-10 bg-gradient-to-br from-purple-500/10 via-fuchsia-500/10 to-orange-500/10 rounded-lg opacity-60 group-hover:opacity-100 transition-opacity" />}

        {isEditing ? (
            <Input 
                id={`person-${label.toLowerCase()}`} 
                value={value} 
                onChange={onChange} 
                placeholder={placeholder} 
                autoFocus={label === 'Name'}
                className="bg-transparent border-0 border-b-2 border-primary/50 focus:border-primary focus-visible:ring-0 p-1 text-base h-auto"
            />
        ) : (
            <p className="text-base font-medium text-foreground min-h-[26px] pt-1">{value || <span className="text-muted-foreground italic">{placeholder}</span>}</p>
        )}
    </div>
);


export default function PersonDetailPageContent({ personId }: PersonDetailPageContentProps) {
  const { user } = useAuth();
  const { toast } = useToast();
  const [person, setPerson] = useState<PersonWithTaskCount | null>(null);
  const [editablePerson, setEditablePerson] = useState<Partial<Person>>({});
  const [tasks, setTasks] = useState<Task[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);
  const [isEditing, setIsEditing] = useState(false);

  const groupedTasks = useMemo(() => {
    if (tasks.length === 0) return {};
    return tasks.reduce((acc, task) => {
      const groupName = task.sourceSessionName || "General Tasks";
      if (!acc[groupName]) {
        acc[groupName] = [];
      }
      acc[groupName].push(task);
      return acc;
    }, {} as Record<string, Task[]>);
  }, [tasks]);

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
  
  const hasChanges = useMemo(() => {
    if (!person || !isEditing) return false;
    return JSON.stringify(person) !== JSON.stringify({ ...person, ...editablePerson });
  }, [person, editablePerson, isEditing]);


  const handleSaveChanges = async () => {
    if (!user || !person || !hasChanges) {
        setIsEditing(false);
        return;
    };
    
    setIsSaving(true);
    try {
        await updatePersonInFirestore(user.uid, person.id, editablePerson);
        const updatedPersonDetails = await getPersonDetails(user.uid, person.id);
        setPerson(updatedPersonDetails);
        setEditablePerson(updatedPersonDetails || {});
        
        toast({
          title: (
            <div className="flex items-center gap-2">
              <CheckCircle2 className="h-5 w-5 text-green-500 animate-pop-and-wiggle" />
              <span className="font-semibold">Profile Synced!</span>
            </div>
          ),
          description: `${person.name}'s profile has been successfully updated.`,
        });

        setIsEditing(false);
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
    <div className="space-y-8">
        <motion.div 
            initial={{ opacity: 0, y: -20 }} 
            animate={{ opacity: 1, y: 0 }} 
            transition={{ duration: 0.5, delay: 0.1 }} 
            className="flex justify-between items-center"
        >
            <div className="flex items-center gap-6">
                <div className="relative group flex-shrink-0">
                    <Avatar className="w-24 h-24 border-4 border-card shadow-lg">
                        <AvatarImage src={editablePerson.avatarUrl || `https://api.dicebear.com/8.x/initials/svg?seed=${editablePerson.name}`} alt={editablePerson.name} />
                        <AvatarFallback className="text-4xl">{getInitials(editablePerson.name)}</AvatarFallback>
                    </Avatar>
                     <div className="absolute -inset-1.5 rounded-full bg-gradient-to-r from-orange-400 via-red-500 to-yellow-400 -z-10 blur opacity-75 group-hover:opacity-100 transition duration-1000 group-hover:duration-200 animate-tilt"></div>
                </div>
                <div className="flex-grow">
                     {isEditing ? (
                        <div className="space-y-2">
                           <Input 
                                value={editablePerson.name || ''} 
                                onChange={(e) => handleInputChange('name', e.target.value)} 
                                placeholder="Person's Name" 
                                className="text-4xl font-bold font-headline h-auto p-0 border-0 bg-transparent focus-visible:ring-0"
                            />
                            <Input 
                                value={editablePerson.title || ''} 
                                onChange={(e) => handleInputChange('title', e.target.value)} 
                                placeholder="Job Title or Role"
                                className="text-lg bg-transparent border-0 p-0 h-auto focus-visible:ring-0 text-muted-foreground"
                             />
                        </div>
                     ) : (
                        <div>
                            <h1 className="text-4xl font-bold font-headline text-transparent bg-clip-text bg-gradient-to-r from-orange-400 via-red-500 to-yellow-400">{person.name}</h1>
                            <p className="text-muted-foreground text-lg">{person.title || "No title specified"}</p>
                        </div>
                     )}
                </div>
            </div>
            <div className="flex items-center gap-2 flex-shrink-0">
                {isEditing ? (
                    <>
                        <Button variant="outline" onClick={() => { setIsEditing(false); setEditablePerson(person);}}>
                            <X className="mr-2 h-4 w-4"/> Cancel
                        </Button>
                        <Button onClick={handleSaveChanges} disabled={isSaving || !hasChanges}>
                            {isSaving ? <Loader2 className="mr-2 h-4 w-4 animate-spin"/> : <Save className="mr-2 h-4 w-4"/>}
                            Save Changes
                        </Button>
                    </>
                ) : (
                    <Button onClick={() => setIsEditing(true)}>
                        <Edit3 className="mr-2 h-4 w-4"/> Edit Profile
                    </Button>
                )}
            </div>
        </motion.div>
    
        <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.5, delay: 0.2 }} className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
             <DetailField 
                icon={Mail}
                label="Email"
                value={editablePerson.email || ''}
                placeholder="Enter email"
                isEditing={isEditing}
                onChange={(e) => handleInputChange('email', e.target.value)}
            />
        </motion.div>
        
        <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.5, delay: 0.3 }}>
           <Accordion type="single" collapsible defaultValue="aliases" className="w-full">
              <AccordionItem value="aliases" className="border-none">
                  <Card className="bg-card/40 border border-border/30">
                      <AccordionTrigger className="p-0 hover:no-underline">
                          <CardHeader className="flex flex-row justify-between items-center w-full">
                               <div className="text-left">
                                  <CardTitle className="flex items-center gap-2"><Bot className="text-primary"/> Integration Aliases</CardTitle>
                                  <CardDescription>Improve future AI matching by adding nicknames or IDs from other platforms.</CardDescription>
                               </div>
                               {/* The trigger's chevron is here by default */}
                          </CardHeader>
                      </AccordionTrigger>
                      <AccordionContent>
                        <CardContent className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-0">
                            <DetailField 
                                icon={Slack}
                                label="Slack Member ID"
                                value={editablePerson.slackId || ''}
                                placeholder="e.g. U02ABC123"
                                isEditing={isEditing}
                                onChange={(e) => handleInputChange('slackId', e.target.value)}
                            />
                             <DetailField 
                                icon={Bot}
                                label="Fireflies.ai Nickname"
                                value={editablePerson.firefliesId || ''}
                                placeholder="e.g. 'Stefan'"
                                isEditing={isEditing}
                                onChange={(e) => handleInputChange('firefliesId', e.target.value)}
                            />
                             <DetailField 
                                icon={FileText}
                                label="PhantomBuster ID"
                                value={editablePerson.phantomBusterId || ''}
                                placeholder="e.g. 123456789"
                                isEditing={isEditing}
                                onChange={(e) => handleInputChange('phantomBusterId', e.target.value)}
                            />
                            <DetailField 
                                icon={MessageSquare}
                                label="Other Aliases"
                                value={(editablePerson.aliases || []).join(', ')}
                                placeholder="e.g. Stef, Steve, The Boss"
                                isEditing={isEditing}
                                onChange={handleAliasChange}
                            />
                        </CardContent>
                      </AccordionContent>
                  </Card>
              </AccordionItem>
           </Accordion>
        </motion.div>
      
        <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.5, delay: 0.4 }}>
            <Card className="bg-card/40 border border-border/30">
                <CardHeader>
                  <CardTitle className="flex items-center gap-2"><Briefcase className="text-primary"/> Assigned Tasks ({tasks.length})</CardTitle>
                  <CardDescription>A complete history of all tasks assigned to {person.name}, grouped by their source session.</CardDescription>
                </CardHeader>
                <CardContent>
                  {tasks.length > 0 ? (
                    <Accordion type="multiple" defaultValue={Object.keys(groupedTasks)} className="w-full">
                      {Object.entries(groupedTasks).map(([sessionName, sessionTasks]) => (
                        <AccordionItem value={sessionName} key={sessionName}>
                          <AccordionTrigger className="hover:no-underline">
                              <div className="flex items-center gap-3">
                                <MessageSquare className="h-5 w-5 text-muted-foreground"/>
                                <span className="font-semibold text-lg">{sessionName}</span>
                                <Badge variant="secondary">{sessionTasks.length}</Badge>
                              </div>
                          </AccordionTrigger>
                          <AccordionContent className="pl-6 border-l-2 border-primary/20 ml-2">
                             <div className="space-y-3">
                                {sessionTasks.map(task => (
                                   <div key={task.id} className="p-3 rounded-md border bg-background hover:bg-muted/50 transition-colors">
                                    <div className="flex justify-between items-start">
                                        <div>
                                        <p className="font-semibold">{task.title}</p>
                                        {task.description && <p className="text-sm text-muted-foreground mt-1">{task.description}</p>}
                                        </div>
                                        <div className="text-right text-sm flex-shrink-0 ml-4">
                                        <Badge variant={
                                            task.status === 'done' ? 'default' : 
                                            task.status === 'inprogress' ? 'secondary' : 'outline'
                                        } className={cn("capitalize", task.status === 'done' && 'bg-green-600')}>{task.status}</Badge>
                                        <p className="text-xs text-muted-foreground mt-1">{task.dueAt ? format(new Date(task.dueAt as string), 'MMM d, yyyy') : 'No due date'}</p>
                                        </div>
                                    </div>
                                    </div>
                                ))}
                            </div>
                          </AccordionContent>
                        </AccordionItem>
                      ))}
                    </Accordion>
                  ) : (
                     <div className="text-center py-12 text-muted-foreground">
                        <p>No tasks have been assigned to {person.name} yet.</p>
                     </div>
                  )}
                </CardContent>
            </Card>
        </motion.div>
    </div>
  );
}
