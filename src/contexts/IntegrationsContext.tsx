// src/contexts/IntegrationsContext.tsx
"use client";

import React, { createContext, useContext, useState, useEffect, ReactNode, useCallback } from 'react';
import { useAuth } from './AuthContext';
import { useToast } from "@/hooks/use-toast";
import {
  getGoogleUserTokens,
  deleteGoogleUserTokens,
  type ClientSideGoogleTokenInfo,
  getTrelloToken,
  deleteTrelloToken,
  type TrelloTokenInfo,
  getSlackToken,
  deleteSlackToken,
  type SlackTokenInfo,
} from '@/lib/firebase/firestore';
import { getFunctions, httpsCallable, type HttpsCallableResult }from 'firebase/functions';
import { getFirebaseServices } from '@/lib/firebase/config';

interface IntegrationsContextType {
  googleTokenInfo: ClientSideGoogleTokenInfo | null;
  isGoogleTasksConnected: boolean;
  isLoadingGoogleConnection: boolean;
  connectGoogleTasks: () => Promise<void>;
  disconnectGoogleTasks: () => Promise<void>;
  getValidGoogleAccessToken: () => Promise<string | null>;
  triggerTokenFetch: () => Promise<void>;
  isTrelloConnected: boolean;
  isLoadingTrelloConnection: boolean;
  trelloToken: TrelloTokenInfo | null;
  connectTrello: () => void;
  disconnectTrello: () => Promise<void>;
  isSlackConnected: boolean;
  isLoadingSlackConnection: boolean;
  slackToken: SlackTokenInfo | null;
  connectSlack: () => void;
  disconnectSlack: () => Promise<void>;
}

const IntegrationsContext = createContext<IntegrationsContextType | undefined>(undefined);

const GOOGLE_TASKS_SCOPE = "https://www.googleapis.com/auth/tasks";

export const IntegrationsProvider = ({ children }: { children: ReactNode }) => {
  const { user } = useAuth();
  const { toast } = useToast();
  // Google State
  const [googleTokenInfo, setGoogleTokenInfo] = useState<ClientSideGoogleTokenInfo | null>(null);
  const [isLoadingGoogleConnection, setIsLoadingGoogleConnection] = useState(true);
  // Trello State
  const [trelloToken, setTrelloToken] = useState<TrelloTokenInfo | null>(null);
  const [isLoadingTrelloConnection, setIsLoadingTrelloConnection] = useState(true);
  // Slack State
  const [slackToken, setSlackToken] = useState<SlackTokenInfo | null>(null);
  const [isLoadingSlackConnection, setIsLoadingSlackConnection] = useState(true);

  const isGoogleTasksConnected = !!googleTokenInfo && !!googleTokenInfo.accessToken && googleTokenInfo.expiryDate > new Date();
  const isTrelloConnected = !!trelloToken;
  const isSlackConnected = !!slackToken;

  const fetchGoogleTokens = useCallback(async () => {
    if (user?.uid) {
      setIsLoadingGoogleConnection(true);
      try {
        const tokens = await getGoogleUserTokens(user.uid);
        setGoogleTokenInfo(tokens);
      } catch (error) {
        console.error("Error fetching Google tokens:", error);
        setGoogleTokenInfo(null);
      } finally {
        setIsLoadingGoogleConnection(false);
      }
    } else {
      setGoogleTokenInfo(null);
      setIsLoadingGoogleConnection(false);
    }
  }, [user]);

  const fetchTrelloToken = useCallback(async () => {
    if (user?.uid) {
      setIsLoadingTrelloConnection(true);
      try {
        const token = await getTrelloToken(user.uid);
        setTrelloToken(token);
      } catch (error) {
        console.error("Error fetching Trello token:", error);
        setTrelloToken(null);
      } finally {
        setIsLoadingTrelloConnection(false);
      }
    } else {
      setTrelloToken(null);
      setIsLoadingTrelloConnection(false);
    }
  }, [user]);

  const fetchSlackToken = useCallback(async () => {
    if (user?.uid) {
      setIsLoadingSlackConnection(true);
      try {
        const token = await getSlackToken(user.uid);
        setSlackToken(token);
      } catch (error) {
        console.error("Error fetching Slack token:", error);
        setSlackToken(null);
      } finally {
        setIsLoadingSlackConnection(false);
      }
    } else {
      setSlackToken(null);
      setIsLoadingSlackConnection(false);
    }
  }, [user]);


  useEffect(() => {
    fetchGoogleTokens();
    fetchTrelloToken();
    fetchSlackToken();
  }, [fetchGoogleTokens, fetchTrelloToken, fetchSlackToken]);

  const triggerTokenFetch = useCallback(async () => {
    await fetchGoogleTokens();
    await fetchTrelloToken();
    await fetchSlackToken();
  }, [fetchGoogleTokens, fetchTrelloToken, fetchSlackToken]);

  const connectGoogleTasks = async () => {
    if (!user?.uid) {
      toast({ title: "Authentication Error", description: "You must be logged in.", variant: "destructive" });
      return;
    }
    const googleClientId = process.env.NEXT_PUBLIC_GOOGLE_CLIENT_ID;

    if (!googleClientId) {
      console.error("Google Client ID is not configured in .env. Ensure NEXT_PUBLIC_GOOGLE_CLIENT_ID is set.");
      toast({ title: "Configuration Error", description: "Google integration is not properly configured.", variant: "destructive" });
      return;
    }
    
    // This will now use the correct origin, whether it's localhost, the deployment URL, or a custom domain.
    const redirectUri = `${window.location.origin}/auth/google/callback`;

    const oauth2Endpoint = 'https://accounts.google.com/o/oauth2/v2/auth';
    const params = {
      client_id: googleClientId,
      redirect_uri: redirectUri,
      response_type: 'code',
      scope: GOOGLE_TASKS_SCOPE,
      access_type: 'offline', 
      prompt: 'consent', 
    };
    const queryString = new URLSearchParams(params).toString();
    window.location.href = `${oauth2Endpoint}?${queryString}`;
  };


  const disconnectGoogleTasks = async () => {
    if (!user?.uid) {
      toast({ title: "Authentication Error", description: "User not logged in.", variant: "destructive" });
      return;
    }
    
    setIsLoadingGoogleConnection(true);
    try {
      const { app } = getFirebaseServices();
      if (!app) throw new Error("Firebase not initialized");
      const functions = getFunctions(app);
      const revokeGoogleTokensFn = httpsCallable(functions, 'revokeGoogleUserTokens'); 
      await revokeGoogleTokensFn();
      await deleteGoogleUserTokens(user.uid);
      setGoogleTokenInfo(null); 
      toast({ title: "Google Tasks Disconnected", description: "Successfully disconnected from Google Tasks." });
    } catch (error: any) {
      console.error("Error disconnecting Google Tasks:", error);
      toast({ title: "Disconnection Error", description: "Could not disconnect Google Tasks.", variant: "destructive" });
    } finally {
      setIsLoadingGoogleConnection(false);
    }
  };

  const getValidGoogleAccessToken = useCallback(async (): Promise<string | null> => {
    if (!user || !googleTokenInfo || !googleTokenInfo.accessToken) {
      return null;
    }

    if (new Date() >= googleTokenInfo.expiryDate) {
      toast({ title: "Google Token Expired", description: "Attempting to refresh...", variant: "default" });
      try {
        const { app } = getFirebaseServices();
        if (!app) throw new Error("Firebase not initialized");
        const functions = getFunctions(app);
        const refreshGoogleAccessTokenFn = httpsCallable(functions, 'refreshGoogleAccessToken');
        await refreshGoogleAccessTokenFn();
        await fetchGoogleTokens(); 
        const updatedTokens = await getGoogleUserTokens(user.uid); 
        setGoogleTokenInfo(updatedTokens); 
        return updatedTokens?.accessToken || null;
      } catch (error: any) {
        console.error("Error refreshing Google token via Cloud Function:", error);
        toast({ title: "Token Refresh Failed", description: "Please try reconnecting Google Tasks in settings.", variant: "destructive" });
        setGoogleTokenInfo(null); 
        return null;
      }
    }
    return googleTokenInfo.accessToken;
  }, [user, googleTokenInfo, toast, fetchGoogleTokens]);

  // Trello Methods
  const connectTrello = async () => {
    if (!user) return;
    try {
        const { app } = getFirebaseServices();
        if (!app) throw new Error("Firebase not initialized");
        const functions = getFunctions(app);
        const getTrelloAuthUrl = httpsCallable(functions, 'trello-getRequestToken');
        const result = await getTrelloAuthUrl();
        const { authUrl } = result.data as { authUrl: string };
        window.location.href = authUrl;
    } catch (error) {
        console.error("Error getting Trello auth URL", error);
        toast({ title: "Trello Connection Error", description: "Could not initiate connection with Trello.", variant: "destructive" });
    }
  };

  const disconnectTrello = async () => {
      if (!user) return;
      setIsLoadingTrelloConnection(true);
      try {
          await deleteTrelloToken(user.uid);
          setTrelloToken(null);
          toast({ title: "Trello Disconnected", description: "Successfully disconnected from Trello." });
      } catch (error) {
          console.error("Error disconnecting Trello", error);
          toast({ title: "Disconnection Error", description: "Could not disconnect Trello.", variant: "destructive" });
      } finally {
          setIsLoadingTrelloConnection(false);
      }
  };

  // Slack Methods
  const connectSlack = async () => {
    if (!user) return;
    try {
        const { app } = getFirebaseServices();
        if (!app) throw new Error("Firebase not initialized");
        const functions = getFunctions(app);
        const getSlackAuthUrl = httpsCallable(functions, 'slack-getRequestToken');
        const result = await getSlackAuthUrl();
        const { authUrl } = result.data as { authUrl: string };
        window.location.href = authUrl;
    } catch (error) {
        console.error("Error getting Slack auth URL", error);
        toast({ title: "Slack Connection Error", description: "Could not initiate connection with Slack.", variant: "destructive" });
    }
  };

  const disconnectSlack = async () => {
      if (!user) return;
      setIsLoadingSlackConnection(true);
      try {
          await deleteSlackToken(user.uid);
          setSlackToken(null);
          toast({ title: "Slack Disconnected", description: "Successfully disconnected from Slack." });
      } catch (error) {
          console.error("Error disconnecting Slack", error);
          toast({ title: "Disconnection Error", description: "Could not disconnect Slack.", variant: "destructive" });
      } finally {
          setIsLoadingSlackConnection(false);
      }
  };


  return (
    <IntegrationsContext.Provider value={{
      googleTokenInfo,
      isGoogleTasksConnected,
      isLoadingGoogleConnection,
      connectGoogleTasks,
      disconnectGoogleTasks,
      getValidGoogleAccessToken,
      triggerTokenFetch,
      isTrelloConnected,
      isLoadingTrelloConnection,
      trelloToken,
      connectTrello,
      disconnectTrello,
      isSlackConnected,
      isLoadingSlackConnection,
      slackToken,
      connectSlack,
      disconnectSlack,
    }}>
      {children}
    </IntegrationsContext.Provider>
  );
};

export const useIntegrations = () => {
  const context = useContext(IntegrationsContext);
  if (context === undefined) {
    throw new Error('useIntegrations must be used within an IntegrationsProvider');
  }
  return context;
};
