
// src/components/dashboard/people/PeopleDiscoveryDialog.tsx
"use client";

import React, { useState, useEffect, useMemo } from 'react';
import type { Person } from '@/types/person';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { Checkbox } from '@/components/ui/checkbox';
import { Label } from '@/components/ui/label';
import { Loader2, UserCheck, UserPlus, Info } from 'lucide-react';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import { cn } from '@/lib/utils';

interface PeopleDiscoveryDialogProps {
  isOpen: boolean;
  onClose: (peopleToCreate: any[]) => void;
  discoveredPeople: any[]; // People from AI
  existingPeople: Person[]; // People from Firestore
}

const getInitials = (name: string) => name ? name.split(' ').map(n => n[0]).join('').toUpperCase().substring(0, 2) : 'U';

export default function PeopleDiscoveryDialog({
  isOpen,
  onClose,
  discoveredPeople,
  existingPeople,
}: PeopleDiscoveryDialogProps) {
  const [peopleToCreate, setPeopleToCreate] = useState<Set<string>>(new Set());
  const [isAutoClosing, setIsAutoClosing] = useState(false);
  const [countdown, setCountdown] = useState(5);

  const matchedAndNewPeople = useMemo(() => {
    const existingNames = new Set(existingPeople.map(p => p.name.toLowerCase()));
    const existingEmails = new Set(existingPeople.map(p => p.email?.toLowerCase()).filter(Boolean));

    return discoveredPeople.map(dp => {
        const isExisting = existingNames.has(dp.name.toLowerCase()) || (dp.email && existingEmails.has(dp.email.toLowerCase()));
        return { ...dp, isExisting };
    });
  }, [discoveredPeople, existingPeople]);

  const newPeople = matchedAndNewPeople.filter(p => !p.isExisting);

  useEffect(() => {
    if (isOpen) {
      // Pre-select all new people by default
      setPeopleToCreate(new Set(newPeople.map(p => p.name)));
      
      // Handle auto-close logic
      if (newPeople.length === 0 && discoveredPeople.length > 0) {
        setIsAutoClosing(true);
        let count = 5;
        const interval = setInterval(() => {
          count--;
          setCountdown(count);
          if (count === 0) {
            clearInterval(interval);
            onClose([]);
          }
        }, 1000);
        return () => {
            clearInterval(interval);
            setCountdown(5);
            setIsAutoClosing(false);
        };
      }
    }
  }, [isOpen, newPeople.length, discoveredPeople.length]);

  const handleTogglePerson = (name: string) => {
    setPeopleToCreate(prev => {
      const newSet = new Set(prev);
      if (newSet.has(name)) {
        newSet.delete(name);
      } else {
        newSet.add(name);
      }
      return newSet;
    });
  };

  const handleConfirm = () => {
    const finalPeopleToCreate = newPeople.filter(p => peopleToCreate.has(p.name));
    onClose(finalPeopleToCreate);
  };
  
  if (!isOpen) return null;
  
  // This state is hit when the dialog auto-closes because everyone already exists.
  if (isAutoClosing) {
    return (
        <Dialog open={isOpen} onOpenChange={() => onClose([])}>
            <DialogContent className="sm:max-w-[425px]">
                <DialogHeader>
                    <DialogTitle>People Synced</DialogTitle>
                </DialogHeader>
                <Alert>
                    <UserCheck className="h-4 w-4" />
                    <AlertTitle>No New People Found</AlertTitle>
                    <AlertDescription>
                        All people mentioned in the transcript already exist in your directory.
                    </AlertDescription>
                </Alert>
                <DialogFooter className="text-sm text-muted-foreground">
                    Closing in {countdown} seconds...
                </DialogFooter>
            </DialogContent>
        </Dialog>
    );
  }
  
  // This state handles if the dialog was opened but there are no people.
  if (discoveredPeople.length === 0) return null;


  return (
    <Dialog open={isOpen} onOpenChange={() => onClose([])}>
      <DialogContent className="sm:max-w-[425px]">
        <DialogHeader>
          <DialogTitle>People Discovered</DialogTitle>
          <DialogDescription>
            The AI found these people in your transcript. Uncheck any you don't want to add to your People directory.
          </DialogDescription>
        </DialogHeader>
        <ScrollArea className="h-72 my-4">
          <div className="pr-4 space-y-2">
            {matchedAndNewPeople.map((person, index) => (
                <div
                    key={index}
                    className={cn(
                        "w-full flex items-center gap-3 p-2 rounded-md text-left transition-colors",
                        person.isExisting ? "bg-muted/30 opacity-70" : "hover:bg-muted"
                    )}
                >
                    {!person.isExisting && (
                        <Checkbox 
                            id={`person-${index}`}
                            checked={peopleToCreate.has(person.name)}
                            onCheckedChange={() => handleTogglePerson(person.name)}
                        />
                    )}
                    {person.isExisting && <UserCheck className="h-5 w-5 text-green-500 ml-1.5" />}
                    <Avatar className="h-8 w-8">
                        <AvatarImage src={`https://api.dicebear.com/8.x/initials/svg?seed=${person.name}`} />
                        <AvatarFallback>{getInitials(person.name)}</AvatarFallback>
                    </Avatar>
                    <div className="flex-grow">
                        <Label htmlFor={`person-${index}`} className={cn("font-semibold text-sm", !person.isExisting && "cursor-pointer")}>{person.name}</Label>
                        {person.email && <p className="text-xs text-muted-foreground">{person.email}</p>}
                    </div>
                     {person.isExisting && (
                        <span className="text-xs text-muted-foreground font-medium">Exists</span>
                     )}
                </div>
            ))}
          </div>
        </ScrollArea>
        <DialogFooter>
          <Button variant="outline" onClick={() => onClose([])}>Cancel</Button>
          <Button onClick={handleConfirm} disabled={peopleToCreate.size === 0}>
            <UserPlus className="mr-2 h-4 w-4" />
            Add {peopleToCreate.size} New People
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
