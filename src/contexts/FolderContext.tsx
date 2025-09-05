
// src/contexts/FolderContext.tsx
"use client";

import React, { createContext, useContext, useState, useEffect, ReactNode, useCallback } from 'react';
import type { Folder } from '@/types/folder';
import { useAuth } from '@/contexts/AuthContext';
import { useToast } from "@/hooks/use-toast";
import {
  addFolder as addFolderToFirestore,
  onUserFoldersSnapshot,
  updateFolder as updateFolderInFirestore,
  deleteFolder as deleteFolderFromFirestore,
} from '@/lib/firebase/firestore';

interface FolderContextType {
  folders: Folder[];
  isLoadingFolders: boolean;
  addFolder: (folderData: Omit<Folder, 'id' | 'userId' | 'createdAt'>) => Promise<void>;
  updateFolder: (folderId: string, folderData: Partial<Omit<Folder, 'id' | 'userId' | 'createdAt'>>) => Promise<void>;
  deleteFolder: (folderId: string) => Promise<void>;
}

const FolderContext = createContext<FolderContextType | undefined>(undefined);

export const FolderProvider = ({ children }: { children: ReactNode }) => {
  const { user } = useAuth();
  const { toast } = useToast();
  const [folders, setFolders] = useState<Folder[]>([]);
  const [isLoadingFolders, setIsLoadingFolders] = useState(true);

  useEffect(() => {
    if (user?.uid) {
      setIsLoadingFolders(true);
      const unsubscribe = onUserFoldersSnapshot(user.uid, (loadedFolders) => {
        setFolders(loadedFolders);
        setIsLoadingFolders(false);
      });
      return () => unsubscribe();
    } else {
      setFolders([]);
      setIsLoadingFolders(false);
    }
  }, [user]);

  const addFolder = useCallback(async (folderData: Omit<Folder, 'id' | 'userId' | 'createdAt'>) => {
    if (!user?.uid) {
      toast({ title: "Error", description: "You must be logged in to create a folder.", variant: "destructive" });
      return;
    }
    try {
      await addFolderToFirestore(user.uid, folderData);
      toast({ title: "Folder Created", description: `Folder "${folderData.name}" has been created.` });
    } catch (error) {
      console.error("Error creating folder:", error);
      toast({ title: "Error", description: "Could not create folder.", variant: "destructive" });
    }
  }, [user, toast]);

  const updateFolder = useCallback(async (folderId: string, folderData: Partial<Omit<Folder, 'id' | 'userId' | 'createdAt'>>) => {
    if (!user?.uid) {
      toast({ title: "Error", description: "You must be logged in to update a folder.", variant: "destructive" });
      return;
    }
    try {
      await updateFolderInFirestore(user.uid, folderId, folderData);
      // No toast here for quieter successful updates (e.g., renaming)
    } catch (error) {
      console.error("Error updating folder:", error);
      toast({ title: "Error", description: "Could not update folder.", variant: "destructive" });
    }
  }, [user, toast]);

  const deleteFolder = useCallback(async (folderId: string) => {
    if (!user?.uid) {
      toast({ title: "Error", description: "You must be logged in to delete a folder.", variant: "destructive" });
      return;
    }
    try {
      await deleteFolderFromFirestore(user.uid, folderId);
      toast({ title: "Folder Deleted", description: "The folder and its contents have been removed." });
    } catch (error) {
      console.error("Error deleting folder:", error);
      toast({ title: "Error", description: "Could not delete folder.", variant: "destructive" });
    }
  }, [user, toast]);

  return (
    <FolderContext.Provider value={{ folders, isLoadingFolders, addFolder, updateFolder, deleteFolder }}>
      {children}
    </FolderContext.Provider>
  );
};

export const useFolders = () => {
  const context = useContext(FolderContext);
  if (context === undefined) {
    throw new Error('useFolders must be used within a FolderProvider');
  }
  return context;
};
