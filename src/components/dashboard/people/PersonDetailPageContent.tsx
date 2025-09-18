// src/components/dashboard/people/PersonDetailPageContent.tsx
"use client";

import React, { useState, useEffect, useMemo } from 'react';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { Button } from '@/components/ui/button';
import { User, Info, Mail, Phone, Loader2, Briefcase, Save, MessageSquare, Bot, FileText, Slack, Edit3, CheckCircle2 } from 'lucide-react';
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
    onChange, 
    onSave, 
    isSaving, 
    isEditing, 
    onEditToggle,
    className,
    gradient = false
}: {
    icon: React.ElementType;
    label: string;
    value: string;
    placeholder: string;
    onChange: (e: React.ChangeEvent<HTMLInputElement>) => void;
    onSave: () => void;
    isSaving: boolean;
    isEditing: boolean;
    onEditToggle: () => void;
    className?: string;
    gradient?: boolean;
}) => (
    <div className={cn("p-4 rounded-lg bg-card/50 border border-border/30 relative group", className)}>
        <Label htmlFor={`person-${label.toLowerCase()}`} className="flex items-center text-sm font-medium text-muted-foreground mb-1">
            <Icon className="mr-2 h-4 w-4" />
            {label}
        </Label>
        
        {gradient && <div className="absolute inset-0 -z-10 bg-gradient-to-br from-purple-500/20 via-fuchsia-500/20 to-orange-500/20 rounded-lg opacity-60 group-hover:opacity-100 transition-opacity" />}

        {isEditing ? (
             <div className="flex items-center gap-2 mt-2">
                <Input id={`person-${label.toLowerCase()}`} value={value} onChange={onChange} placeholder={placeholder} disabled={isSaving} onKeyDown={(e) => e.key === 'Enter' && onSave()} autoFocus className="bg-background/70"/>
                <Button size="sm" onClick={onSave} disabled={isSaving} className="w-24 bg-primary text-primary-foreground hover:bg-primary/90">
                    {isSaving ? <Loader2 className="h-4 w-4 animate-spin" /> : 'Save'}
                </Button>
            </div>
        ) : (
             <div className="flex items-center justify-between min-h-[40px]">
                <p className="text-base font-medium text-foreground">{value || <span className="text-muted-foreground italic">{placeholder}</span>}</p>
                <Button variant="ghost" size="icon" className="h-7 w-7 opacity-0 group-hover:opacity-100 transition-opacity" onClick={onEditToggle}>
                    <Edit3 className="h-4 w-4 text-muted-foreground" />
                </Button>
             </div>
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
  const [editingField, setEditingField] = useState<string | null>(null);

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

  const handleSaveChanges = async (fieldToSave: keyof Person) => {
    if (!user || !person) return;
    const currentValue = person[fieldToSave as keyof Person];
    const newValue = editablePerson[fieldToSave];

    if (JSON.stringify(currentValue) === JSON.stringify(newValue)) {
        setEditingField(null);
        return;
    }
    
    setIsSaving(true);
    try {
        await updatePersonInFirestore(user.uid, person.id, { [fieldToSave]: editablePerson[fieldToSave] });
        const updatedPersonDetails = await getPersonDetails(user.uid, person.id);
        setPerson(updatedPersonDetails);
        setEditablePerson(updatedPersonDetails || {});
        
        toast({
          title: (
            <div className="flex items-center gap-2">
              <CheckCircle2 className="h-5 w-5 text-green-500" />
              <span className="font-semibold">Profile Updated</span>
            </div>
          ),
          description: `${person.name}'s profile has been successfully saved.`,
        });

        setEditingField(null);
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
        {/* Header Section */}
        <motion.div initial={{ opacity: 0, x: -20 }} animate={{ opacity: 1, x: 0 }} transition={{ duration: 0.5 }} className="flex items-center gap-4">
            <Avatar className="w-20 h-20 border-4 border-primary/20">
                <AvatarImage src={editablePerson.avatarUrl || `https://api.dicebear.com/8.x/initials/svg?seed=${editablePerson.name}`} alt={editablePerson.name} />
                <AvatarFallback className="text-3xl">{getInitials(editablePerson.name)}</AvatarFallback>
            </Avatar>
            <div>
                 <h1 className="text-4xl font-bold font-headline">{person.name}</h1>
                 <p className="text-muted-foreground text-lg">{person.title || "No title specified"}</p>
            </div>
        </motion.div>
    
        {/* Personal Details Grid */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            <DetailField
                gradient
                icon={User}
                label="Name"
                value={editablePerson.name || ''}
                placeholder="Enter name"
                onChange={(e) => handleInputChange('name', e.target.value)}
                onSave={() => handleSaveChanges('name')}
                isSaving={isSaving && editingField === 'name'}
                isEditing={editingField === 'name'}
                onEditToggle={() => setEditingField(editingField === 'name' ? null : 'name')}
            />
            <DetailField 
                icon={Mail}
                label="Email"
                value={editablePerson.email || ''}
                placeholder="Enter email"
                onChange={(e) => handleInputChange('email', e.target.value)}
                onSave={() => handleSaveChanges('email')}
                isSaving={isSaving && editingField === 'email'}
                isEditing={editingField === 'email'}
                onEditToggle={() => setEditingField(editingField === 'email' ? null : 'email')}
            />
            <DetailField 
                icon={Briefcase}
                label="Title"
                value={editablePerson.title || ''}
                placeholder="Enter title"
                onChange={(e) => handleInputChange('title', e.target.value)}
                onSave={() => handleSaveChanges('title')}
                isSaving={isSaving && editingField === 'title'}
                isEditing={editingField === 'title'}
                onEditToggle={() => setEditingField(editingField === 'title' ? null : 'title')}
            />
        </div>

        {/* Integration Aliases Card */}
        <Card className="bg-card/40 border border-border/30">
            <CardHeader>
                <CardTitle className="flex items-center gap-2"><Bot className="text-primary"/> Integration Aliases</CardTitle>
                <CardDescription>Add nicknames or IDs from other platforms to improve future fuzzy matching when extracting people from transcripts.</CardDescription>
            </CardHeader>
            <CardContent className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <DetailField 
                    icon={Slack}
                    label="Slack Member ID"
                    value={editablePerson.slackId || ''}
                    placeholder="e.g. U02ABC123"
                    onChange={(e) => handleInputChange('slackId', e.target.value)}
                    onSave={() => handleSaveChanges('slackId')}
                    isSaving={isSaving && editingField === 'slackId'}
                    isEditing={editingField === 'slackId'}
                    onEditToggle={() => setEditingField(editingField === 'slackId' ? null : 'slackId')}
                />
                 <DetailField 
                    icon={Bot}
                    label="Fireflies.ai Nickname"
                    value={editablePerson.firefliesId || ''}
                    placeholder="e.g. 'Stefan'"
                    onChange={(e) => handleInputChange('firefliesId', e.target.value)}
                    onSave={() => handleSaveChanges('firefliesId')}
                    isSaving={isSaving && editingField === 'firefliesId'}
                    isEditing={editingField === 'firefliesId'}
                    onEditToggle={() => setEditingField(editingField === 'firefliesId' ? null : 'firefliesId')}
                />
                 <DetailField 
                    icon={FileText}
                    label="PhantomBuster ID"
                    value={editablePerson.phantomBusterId || ''}
                    placeholder="e.g. 123456789"
                    onChange={(e) => handleInputChange('phantomBusterId', e.target.value)}
                    onSave={() => handleSaveChanges('phantomBusterId')}
                    isSaving={isSaving && editingField === 'phantomBusterId'}
                    isEditing={editingField === 'phantomBusterId'}
                    onEditToggle={() => setEditingField(editingField === 'phantomBusterId' ? null : 'phantomBusterId')}
                />
                <DetailField 
                    icon={MessageSquare}
                    label="Other Aliases"
                    value={(editablePerson.aliases || []).join(', ')}
                    placeholder="e.g. Stef, Steve, The Boss"
                    onChange={handleAliasChange}
                    onSave={() => handleSaveChanges('aliases')}
                    isSaving={isSaving && editingField === 'aliases'}
                    isEditing={editingField === 'aliases'}
                    onEditToggle={() => setEditingField(editingField === 'aliases' ? null : 'aliases')}
                />
            </CardContent>
        </Card>
      
        {/* Assigned Tasks Card */}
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
    </div>
  );
}
