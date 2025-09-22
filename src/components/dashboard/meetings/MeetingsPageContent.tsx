// src/components/dashboard/meetings/MeetingsPageContent.tsx
"use client";

import React, { useState } from 'react';
import Link from 'next/link';
import { Video, Loader2, Info, Users, ListChecks, Calendar, Trash2, MoreVertical, Search, CheckCircle } from 'lucide-react';
import DashboardHeader from '../DashboardHeader';
import { useMeetingHistory } from '@/contexts/MeetingHistoryContext';
import { Alert, AlertTitle, AlertDescription } from '@/components/ui/alert';
import { Card, CardHeader, CardTitle, CardDescription, CardContent, CardFooter } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { formatDistanceToNow } from 'date-fns';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from '@/components/ui/dropdown-menu';
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from "@/components/ui/alert-dialog";
import { useToast } from '@/hooks/use-toast';
import { Input } from '@/components/ui/input';
import { motion, AnimatePresence } from 'framer-motion';

export default function MeetingsPageContent() {
  const { meetings, isLoadingMeetingHistory, deleteMeeting } = useMeetingHistory();
  const [selectedMeetings, setSelectedMeetings] = useState<Set<string>>(new Set());
  const [isDeleteDialogOpen, setIsDeleteDialogOpen] = useState(false);
  const [meetingToDelete, setMeetingToDelete] = useState<string | null>(null);
  const { toast } = useToast();

  const handleSelectMeeting = (meetingId: string, isSelected: boolean) => {
    setSelectedMeetings(prev => {
      const newSet = new Set(prev);
      if (isSelected) {
        newSet.add(meetingId);
      } else {
        newSet.delete(meetingId);
      }
      return newSet;
    });
  };

  const handleSelectAll = () => {
    if (selectedMeetings.size === meetings.length) {
      setSelectedMeetings(new Set());
    } else {
      setSelectedMeetings(new Set(meetings.map(m => m.id)));
    }
  };

  const handleDeleteRequest = (meetingId: string | 'bulk') => {
    setMeetingToDelete(meetingId);
    setIsDeleteDialogOpen(true);
  };
  
  const confirmDelete = async () => {
    if (!meetingToDelete) return;
    
    let meetingsToRemove: string[];
    let toastTitle: string;
    let toastDescription: string;

    if (meetingToDelete === 'bulk') {
        meetingsToRemove = Array.from(selectedMeetings);
        toastTitle = "Meetings Deleted";
        toastDescription = `${meetingsToRemove.length} meetings have been successfully removed.`;
    } else {
        meetingsToRemove = [meetingToDelete];
        const meetingInfo = meetings.find(m => m.id === meetingToDelete);
        toastTitle = "Meeting Deleted";
        toastDescription = `Meeting "${meetingInfo?.title || 'Unknown'}" has been removed.`;
    }

    try {
        await Promise.all(meetingsToRemove.map(id => deleteMeeting(id)));
        toast({ title: toastTitle, description: toastDescription });
        setSelectedMeetings(new Set());
    } catch(e) {
        toast({ title: "Error", description: "Failed to delete meetings.", variant: "destructive"});
    }

    setIsDeleteDialogOpen(false);
    setMeetingToDelete(null);
  };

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
        <Card className="mt-6 border-dashed">
            <CardContent>
              <div className="text-center py-12 text-muted-foreground">
                <Video className="h-12 w-12 mx-auto mb-4 opacity-50" />
                <p className="font-semibold text-lg">Your Meeting History is Empty</p>
                <p className="text-sm mt-1 max-w-md mx-auto">
                  To get started, paste a meeting transcript anywhere in the app and select the "Meeting Transcript" style. Your processed meetings will appear here.
                </p>
              </div>
            </CardContent>
          </Card>
      );
    }

    return (
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
        {meetings.map(meeting => (
          <Card key={meeting.id} className="hover:border-primary hover:shadow-lg transition-all flex flex-col group relative">
             <div className="absolute top-3 left-3 z-10">
                <Checkbox
                    checked={selectedMeetings.has(meeting.id)}
                    onCheckedChange={(checked) => handleSelectMeeting(meeting.id, !!checked)}
                    className="h-5 w-5 bg-background"
                />
             </div>
             <div className="absolute top-2 right-2 z-10">
                 <DropdownMenu>
                    <DropdownMenuTrigger asChild>
                        <Button variant="ghost" size="icon" className="h-8 w-8 opacity-0 group-hover:opacity-100 transition-opacity">
                            <MoreVertical size={16} />
                        </Button>
                    </DropdownMenuTrigger>
                    <DropdownMenuContent>
                        <DropdownMenuItem onClick={() => handleDeleteRequest(meeting.id)} className="text-destructive focus:text-destructive">
                            <Trash2 className="mr-2 h-4 w-4" /> Delete
                        </DropdownMenuItem>
                    </DropdownMenuContent>
                 </DropdownMenu>
             </div>
            <Link href={`/meetings/${meeting.id}`} passHref className="flex flex-col h-full">
              <CardHeader className="pt-8">
                <CardTitle className="truncate pr-8">{meeting.title}</CardTitle>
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
              <CardFooter className="flex justify-between items-center text-xs text-muted-foreground bg-muted/50 p-3 border-t">
                  <div className="flex items-center gap-1.5"><Users size={14}/> <span>{meeting.attendees.length} Attendee{meeting.attendees.length !== 1 && 's'}</span></div>
                  <Badge variant="secondary" className="flex items-center gap-1.5"><ListChecks size={12}/> {meeting.extractedTasks.length} Action{meeting.extractedTasks.length !== 1 && 's'}</Badge>
              </CardFooter>
            </Link>
          </Card>
        ))}
      </div>
    );
  };


  return (
    <div className="flex flex-col h-full">
      <DashboardHeader pageIcon={Users} pageTitle={<h1 className="text-2xl font-bold font-headline">Meetings</h1>}>
         <div className="hidden md:flex items-center gap-2">
            <div className="relative w-64">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                <Input placeholder="Search meetings..." className="pl-9" />
            </div>
             <Button variant="outline"><Calendar className="mr-2 h-4 w-4"/> Filter by date</Button>
         </div>
      </DashboardHeader>
      <div className="flex-grow p-4 sm:p-6 lg:p-8 overflow-auto">
        <Alert className="mb-6">
          <Info className="h-4 w-4" />
          <AlertTitle>Your Meeting Command Center</AlertTitle>
          <AlertDescription>
            This is the home for your meeting history. Every meeting you process will appear here, ready for review or to be turned into a chat or plan.
          </AlertDescription>
        </Alert>

        {renderContent()}

         <AnimatePresence>
            {selectedMeetings.size > 0 && (
                <motion.div
                    initial={{ y: 100, opacity: 0 }}
                    animate={{ y: 0, opacity: 1 }}
                    exit={{ y: 100, opacity: 0 }}
                    transition={{ type: 'spring', stiffness: 300, damping: 30 }}
                    className="fixed bottom-6 left-1/2 -translate-x-1/2 z-50"
                >
                    <div className="flex items-center gap-4 bg-background border shadow-2xl rounded-full p-2">
                        <div className="flex items-center gap-3 pl-3">
                            <CheckCircle className="h-5 w-5 text-primary"/>
                            <span className="font-medium text-sm">{selectedMeetings.size} meeting{selectedMeetings.size > 1 && 's'} selected</span>
                        </div>
                        <Button variant="destructive" onClick={() => handleDeleteRequest('bulk')}>
                            <Trash2 className="mr-2 h-4 w-4"/> Delete Selected
                        </Button>
                         <Button variant="ghost" size="icon" onClick={() => setSelectedMeetings(new Set())} className="rounded-full">
                            <MoreVertical className="h-4 w-4" />
                        </Button>
                    </div>
                </motion.div>
            )}
        </AnimatePresence>
      </div>

       <AlertDialog open={isDeleteDialogOpen} onOpenChange={setIsDeleteDialogOpen}>
            <AlertDialogContent>
                <AlertDialogHeader>
                    <AlertDialogTitle>Are you sure?</AlertDialogTitle>
                    <AlertDialogDescription>
                       This action will permanently delete {meetingToDelete === 'bulk' ? `${selectedMeetings.size} meetings` : 'this meeting'}. This cannot be undone.
                    </AlertDialogDescription>
                </AlertDialogHeader>
                <AlertDialogFooter>
                    <AlertDialogCancel onClick={() => setIsDeleteDialogOpen(false)}>Cancel</AlertDialogCancel>
                    <AlertDialogAction onClick={confirmDelete} className="bg-destructive hover:bg-destructive/90 text-destructive-foreground">Delete</AlertDialogAction>
                </AlertDialogFooter>
            </AlertDialogContent>
        </AlertDialog>
    </div>
  );
}
