// src/components/dashboard/meetings/MeetingsPageContent.tsx
"use client";

import React, { useState, useEffect, useMemo } from 'react';
import Link from 'next/link';
import { Video, Loader2, Info, Users, ListChecks, Calendar, Trash2, MoreVertical, Search, CheckCircle, X, Check, Tag, ListFilter } from 'lucide-react';
import DashboardHeader from '../DashboardHeader';
import { useMeetingHistory } from '@/contexts/MeetingHistoryContext';
import { Alert, AlertTitle, AlertDescription } from '@/components/ui/alert';
import { Card, CardHeader, CardTitle, CardDescription, CardContent, CardFooter } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { formatDistanceToNow } from 'date-fns';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger, DropdownMenuSeparator, DropdownMenuCheckboxItem } from '@/components/ui/dropdown-menu';
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from "@/components/ui/alert-dialog";
import { useToast } from '@/hooks/use-toast';
import { Input } from '@/components/ui/input';
import { motion, AnimatePresence } from 'framer-motion';
import { cn } from '@/lib/utils';

export default function MeetingsPageContent() {
  const { meetings, isLoadingMeetingHistory, deleteMeeting } = useMeetingHistory();
  const [selectedMeetings, setSelectedMeetings] = useState<Set<string>>(new Set());
  const [isDeleteDialogOpen, setIsDeleteDialogOpen] = useState(false);
  const [meetingToDelete, setMeetingToDelete] = useState<string | null>(null);
  const [isSelectionMode, setIsSelectionMode] = useState(false);
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedTags, setSelectedTags] = useState<Set<string>>(new Set());
  const { toast } = useToast();

  useEffect(() => {
    if (selectedMeetings.size === 0 && !isDeleteDialogOpen) {
      setIsSelectionMode(false);
    }
  }, [selectedMeetings, isDeleteDialogOpen]);

  const allTags = useMemo(() => {
    const tags = new Set<string>();
    meetings.forEach(meeting => {
      meeting.tags?.forEach(tag => tags.add(tag));
    });
    return Array.from(tags).sort();
  }, [meetings]);

  const filteredMeetings = useMemo(() => {
    return meetings.filter(meeting => {
      const matchesSearch = meeting.title.toLowerCase().includes(searchTerm.toLowerCase()) || meeting.summary.toLowerCase().includes(searchTerm.toLowerCase());
      const matchesTags = selectedTags.size === 0 || meeting.tags?.some(tag => selectedTags.has(tag));
      return matchesSearch && matchesTags;
    });
  }, [meetings, searchTerm, selectedTags]);

  const handleSelectMeeting = (meetingId: string) => {
    if (!isSelectionMode) {
      setIsSelectionMode(true);
    }
    setSelectedMeetings(prev => {
      const newSet = new Set(prev);
      if (newSet.has(meetingId)) {
        newSet.delete(meetingId);
      } else {
        newSet.add(meetingId);
      }
      return newSet;
    });
  };

  const handleSelectAll = () => {
    if (selectedMeetings.size === filteredMeetings.length) {
      setSelectedMeetings(new Set());
    } else {
      setSelectedMeetings(new Set(filteredMeetings.map(m => m.id)));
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

  const handleTagToggle = (tag: string) => {
    setSelectedTags(prev => {
      const newSet = new Set(prev);
      if (newSet.has(tag)) {
        newSet.delete(tag);
      } else {
        newSet.add(tag);
      }
      return newSet;
    });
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
    
    if (filteredMeetings.length === 0) {
        return (
            <Card className="mt-6 border-dashed">
                <CardContent>
                <div className="text-center py-12 text-muted-foreground">
                    <Search className="h-12 w-12 mx-auto mb-4 opacity-50" />
                    <p className="font-semibold text-lg">No Meetings Found</p>
                    <p className="text-sm mt-1 max-w-md mx-auto">
                        No meetings match your current search term or selected tags.
                    </p>
                    <Button variant="link" onClick={() => { setSearchTerm(''); setSelectedTags(new Set()); }}>Clear Filters</Button>
                </div>
                </CardContent>
            </Card>
        )
    }

    return (
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
        {filteredMeetings.map(meeting => {
          const isSelected = selectedMeetings.has(meeting.id);
          return (
            <div 
              key={meeting.id} 
              className={cn(
                "relative group rounded-xl transition-all duration-300", 
                isSelected && "ring-2 ring-primary ring-offset-2 ring-offset-background",
                isSelectionMode && "cursor-pointer"
              )}
              onClick={isSelectionMode ? () => handleSelectMeeting(meeting.id) : undefined}
            >
                <div 
                    className="absolute inset-0 bg-primary/10 rounded-xl transition-opacity opacity-0"
                    style={{ opacity: isSelected ? 1 : undefined }}
                />

                <Card 
                    className={cn(
                        "h-full flex flex-col transition-all w-full relative",
                        !isSelectionMode && "hover:border-primary/50",
                        isSelected ? "border-primary" : ""
                    )}
                >
                    <AnimatePresence>
                        {(isSelectionMode || isSelected) && (
                            <motion.div
                                initial={{ opacity: 0, scale: 0.8 }}
                                animate={{ opacity: 1, scale: 1 }}
                                exit={{ opacity: 0, scale: 0.8 }}
                                transition={{ duration: 0.2 }}
                                className="absolute top-3 left-3 z-10"
                            >
                                <Checkbox
                                    checked={isSelected}
                                    onCheckedChange={() => handleSelectMeeting(meeting.id)}
                                    className="h-5 w-5 bg-background border-primary"
                                />
                            </motion.div>
                        )}
                    </AnimatePresence>

                    <AnimatePresence>
                        {!isSelectionMode && (
                        <motion.div
                            initial={{opacity: 0}} animate={{opacity: 1}} exit={{opacity: 0}}
                            className="absolute top-3 left-3 z-10 opacity-0 group-hover:opacity-100 transition-opacity"
                        >
                            <Checkbox
                                onCheckedChange={() => handleSelectMeeting(meeting.id)}
                                className="h-5 w-5 bg-background border-primary"
                            />
                        </motion.div>
                        )}
                    </AnimatePresence>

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
                    
                    <Link href={`/meetings/${meeting.id}`} passHref className="flex flex-col h-full cursor-pointer">
                        <CardHeader className="pt-4 pl-12 pr-4">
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
                            {meeting.tags && meeting.tags.length > 0 && (
                                <div className="flex flex-wrap gap-1 mt-3">
                                    {meeting.tags.map(tag => (
                                        <Badge key={tag} variant="secondary" className="text-xs">{tag}</Badge>
                                    ))}
                                </div>
                            )}
                        </CardContent>
                        <CardFooter className="flex justify-between items-center text-xs text-muted-foreground bg-muted/50 p-3 border-t">
                            <div className="flex items-center gap-1.5"><Users size={14}/> <span>{meeting.attendees.length} Attendee{meeting.attendees.length !== 1 && 's'}</span></div>
                            <Badge variant="secondary" className="flex items-center gap-1.5"><ListChecks size={12}/> {meeting.extractedTasks.length} Action{meeting.extractedTasks.length !== 1 && 's'}</Badge>
                        </CardFooter>
                    </Link>
                </Card>
            </div>
          )
        })}
      </div>
    );
  };

  const HeaderActions = () => {
    if (isSelectionMode) {
      return (
        <div className="flex items-center gap-2">
            <Button variant="ghost" size="sm" onClick={() => setSelectedMeetings(new Set())}>
                <X className="mr-2 h-4 w-4"/> Clear ({selectedMeetings.size})
            </Button>
            <Button variant="outline" size="sm" onClick={handleSelectAll}>
                <Check className="mr-2 h-4 w-4"/>
                {selectedMeetings.size === filteredMeetings.length ? 'Deselect All' : 'Select All'}
            </Button>
        </div>
      );
    }
    return (
      <div className="hidden md:flex items-center gap-2">
        <div className="relative w-64">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
            <Input placeholder="Search meetings..." className="pl-9" value={searchTerm} onChange={e => setSearchTerm(e.target.value)} />
        </div>
        <DropdownMenu>
            <DropdownMenuTrigger asChild>
                <Button variant="outline">
                    <ListFilter className="mr-2 h-4 w-4"/>
                    Filter by Tag
                    {selectedTags.size > 0 && <Badge variant="secondary" className="ml-2">{selectedTags.size}</Badge>}
                </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent>
                {allTags.length > 0 ? allTags.map(tag => (
                     <DropdownMenuCheckboxItem
                        key={tag}
                        checked={selectedTags.has(tag)}
                        onCheckedChange={() => handleTagToggle(tag)}
                     >
                        {tag}
                     </DropdownMenuCheckboxItem>
                )) : (
                    <DropdownMenuItem disabled>No tags found</DropdownMenuItem>
                )}
                {selectedTags.size > 0 && (
                    <>
                        <DropdownMenuSeparator />
                        <DropdownMenuItem onClick={() => setSelectedTags(new Set())} className="text-destructive">
                           Clear Filters
                        </DropdownMenuItem>
                    </>
                )}
            </DropdownMenuContent>
        </DropdownMenu>
         <Button variant="outline" onClick={() => setIsSelectionMode(true)} disabled={meetings.length === 0}>
           <CheckCircle className="mr-2 h-4 w-4"/> Select
         </Button>
      </div>
    );
  };


  return (
    <div className="flex flex-col h-full">
      <DashboardHeader pageTitle={<h1 className="text-2xl font-bold font-headline">Meetings</h1>}>
         <HeaderActions />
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
            {isSelectionMode && selectedMeetings.size > 0 && (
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
                            <X className="h-4 w-4" />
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
