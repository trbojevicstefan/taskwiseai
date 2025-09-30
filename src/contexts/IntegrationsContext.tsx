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
  getSlackInstallation,
  deleteSlackInstallation,
  type SlackInstallation,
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
  slackInstallation: SlackInstallation | null;
  connectSlack: () => void;
  disconnectSlack: () => Promise<void>;
}

const IntegrationsContext = createContext<IntegrationsContextType | undefined>(undefined);

export const IntegrationsProvider = ({ children }: { children: ReactNode }) => {
  const { user, refreshUserProfile } = useAuth();
  const { toast } = useToast();
  // Google State
  const [googleTokenInfo, setGoogleTokenInfo] = useState<ClientSideGoogleTokenInfo | null>(null);
  const [isLoadingGoogleConnection, setIsLoadingGoogleConnection] = useState(true);
  // Trello State
  const [trelloToken, setTrelloToken] = useState<TrelloTokenInfo | null>(null);
  const [isLoadingTrelloConnection, setIsLoadingTrelloConnection] = useState(true);
  // Slack State
  const [slackInstallation, setSlackInstallation] = useState<SlackInstallation | null>(null);
  const [isLoadingSlackConnection, setIsLoadingSlackConnection] = useState(true);

  const isGoogleTasksConnected = !!googleTokenInfo?.accessToken;
  const isTrelloConnected = !!trelloToken;
  const isSlackConnected = !!slackInstallation;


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

  const fetchSlackInstallation = useCallback(async () => {
    if (user?.slackTeamId) {
      setIsLoadingSlackConnection(true);
      try {
        const installation = await getSlackInstallation(user.slackTeamId);
        setSlackInstallation(installation);
      } catch (error) {
        console.error(`Error fetching Slack installation for team ${user.slackTeamId}:`, error);
        setSlackInstallation(null);
      } finally {
        setIsLoadingSlackConnection(false);
      }
    } else {
        setSlackInstallation(null);
        setIsLoadingSlackConnection(false);
    }
}, [user]);


  useEffect(() => {
    fetchGoogleTokens();
    fetchTrelloToken();
    fetchSlackInstallation();
  }, [fetchGoogleTokens, fetchTrelloToken, fetchSlackInstallation]);

  const triggerTokenFetch = useCallback(async () => {
    await fetchGoogleTokens();
    await fetchTrelloToken();
    await fetchSlackInstallation();
  }, [fetchGoogleTokens, fetchTrelloToken, fetchSlackInstallation]);

  const connectGoogleTasks = async () => {
    if (!user?.uid) {
      toast({ title: "Authentication Error", description: "You must be logged in.", variant: "destructive" });
      return;
    }

    const redirectUri = process.env.NEXT_PUBLIC_GOOGLE_REDIRECT_URI;
    if (!redirectUri) {
        toast({ title: "Configuration Error", description: "Google redirect URI is not configured in the application.", variant: "destructive" });
        return;
    }

    try {
        const { app } = getFirebaseServices();
        if (!app) throw new Error("Firebase not initialized");
        const functions = getFunctions(app, 'us-central1');
        const getGoogleAuthUrlFn = httpsCallable(functions, 'getGoogleAuthUrl');
        
        const result = await getGoogleAuthUrlFn({ redirectUri: redirectUri, origin: window.location.origin });
        const { authUrl } = result.data as { authUrl: string };

        if (!authUrl) {
            throw new Error("Could not get Google authentication URL from server.");
        }
        
        const popup = window.open(authUrl, 'googleAuth', 'width=600,height=700');

        const messageListener = async (event: MessageEvent) => {
            if (event.origin !== window.location.origin || event.source !== popup) return;

            if (event.data.type === 'googleAuthSuccess' && event.data.code) {
                const exchangeCodeFn = httpsCallable(functions, 'googleAuthCallback');
                try {
                    await exchangeCodeFn({ code: event.data.code, redirectUri: redirectUri });
                    toast({ title: "Google Tasks Connected!", description: "Successfully linked your account." });
                    await triggerTokenFetch();
                } catch(e: any) {
                    console.error("Error exchanging google code", e);
                    toast({ title: "Google Connection Failed", description: e.message || "Could not finalize connection.", variant: "destructive"});
                } finally {
                    window.removeEventListener('message', messageListener);
                    if (popup) popup.close();
                }

            } else if (event.data.type === 'googleAuthError') {
                toast({ title: "Google Connection Failed", description: event.data.message || "An unknown error occurred.", variant: "destructive" });
                window.removeEventListener('message', messageListener);
                if (popup) popup.close();
            }
        };
        window.addEventListener('message', messageListener);

    } catch (error: any) {
        console.error("Error initiating Google Tasks connection:", error);
        const errorMessage = error.details?.message || error.message || "Could not connect to Google Tasks.";
        toast({ title: "Connection Error", description: errorMessage, variant: "destructive" });
    }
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
      const functions = getFunctions(app, 'us-central1');
      const revokeGoogleTokensFn = httpsCallable(functions, 'revokeGoogleUserTokens'); 
      await revokeGoogleTokensFn();
      await triggerTokenFetch(); 
      toast({ title: "Google Tasks Disconnected", description: "Successfully disconnected from Google Tasks." });
    } catch (error: any) {
      console.error("Error disconnecting Google Tasks:", error);
      toast({ title: "Disconnection Error", description: error.message || "Could not disconnect Google Tasks.", variant: "destructive" });
    } finally {
      setIsLoadingGoogleConnection(false);
    }
  };

  const getValidGoogleAccessToken = useCallback(async (): Promise<string | null> => {
    if (!user || !googleTokenInfo || !googleTokenInfo.accessToken) {
      return null;
    }

    if (new Date() >= new Date(googleTokenInfo.expiryDate)) {
      toast({ title: "Google Token Expired", description: "Attempting to refresh...", variant: "default" });
      try {
        const { app } = getFirebaseServices();
        if (!app) throw new Error("Firebase not initialized");
        const functions = getFunctions(app, 'us-central1');
        const refreshGoogleAccessTokenFn = httpsCallable(functions, 'refreshGoogleAccessToken');
        await refreshGoogleAccessTokenFn();
        
        const updatedTokens = await getGoogleUserTokens(user.uid); 
        if (updatedTokens) {
          setGoogleTokenInfo(updatedTokens); 
          return updatedTokens.accessToken;
        }
        return null;
      } catch (error: any) {
        console.error("Error refreshing Google token via Cloud Function:", error);
        toast({ title: "Token Refresh Failed", description: error.message || "Please try reconnecting Google Tasks in settings.", variant: "destructive" });
        await deleteGoogleUserTokens(user.uid);
        setGoogleTokenInfo(null); 
        return null;
      }
    }
    return googleTokenInfo.accessToken;
  }, [user, googleTokenInfo, toast]);

  const connectTrello = useCallback(async () => {
    if (!user) {
        toast({ title: "Authentication Error", description: "You must be logged in to connect Trello.", variant: "destructive" });
        return;
    }
    
    try {
        const { app } = getFirebaseServices();
        if (!app) throw new Error("Firebase not initialized.");
        
        const functions = getFunctions(app, 'us-central1');
        const trelloGetRequestTokenFn = httpsCallable(functions, 'trelloGetRequestToken');

        const result: HttpsCallableResult = await trelloGetRequestTokenFn({ origin: window.location.origin });
        
        const { authUrl } = result.data as { authUrl: string };

        if (!authUrl) {
            throw new Error("Could not get Trello authentication URL from server.");
        }

        const popup = window.open(authUrl, 'trelloAuth', 'width=600,height=700');
        
        const messageListener = async (event: MessageEvent) => {
            if (event.origin !== window.location.origin || event.source !== popup) return;

            if (event.data.type === 'trelloAuthSuccess') {
                toast({ title: "Trello Connected!", description: "Your Trello account has been successfully linked." });
                await triggerTokenFetch();
                window.removeEventListener('message', messageListener);
                if(popup) popup.close();
            } else if (event.data.type === 'trelloAuthError') {
                toast({ title: "Trello Connection Failed", description: event.data.message || "An unknown error occurred.", variant: "destructive" });
                window.removeEventListener('message', messageListener);
                if(popup) popup.close();
            }
        };

        window.addEventListener('message', messageListener);

    } catch (error: any) {
        console.error("Error initiating Trello connection:", error);
        const errorMessage = error.details?.message || error.message || "Could not connect to Trello.";
        toast({ title: "Connection Error", description: errorMessage, variant: "destructive" });
    }
  }, [user, toast, triggerTokenFetch]);


  const disconnectTrello = async () => {
      if (!user) return;
      setIsLoadingTrelloConnection(true);
      try {
          const { app } = getFirebaseServices();
          if (!app) throw new Error("Firebase not initialized");
          const functions = getFunctions(app, 'us-central1');
          const trelloRevokeTokenFn = httpsCallable(functions, 'trelloRevokeToken');
          await trelloRevokeTokenFn();
          await triggerTokenFetch();
          toast({ title: "Trello Disconnected", description: "Successfully disconnected from Trello." });
      } catch (error: any) {
          console.error("Error disconnecting Trello", error);
          toast({ title: "Disconnection Error", description: error.message || "Could not disconnect Trello.", variant: "destructive" });
      } finally {
          setIsLoadingTrelloConnection(false);
      }
  };
  
  const connectSlack = useCallback(async () => {
    if (!user) {
      toast({ title: "Not Authenticated", variant: "destructive" });
      return;
    }
    try {
      const { app } = getFirebaseServices();
      if (!app) throw new Error("Firebase not initialized");
      const functions = getFunctions(app, 'us-central1');
      const getSlackAuthUrlFn = httpsCallable(functions, 'getSlackAuthUrl');

      const result: HttpsCallableResult = await getSlackAuthUrlFn({
        origin: window.location.origin,
      });

      const { authUrl } = result.data as { authUrl: string };
      
      if (!authUrl) {
          throw new Error("Auth URL not found in server response.");
      }

      const popup = window.open(authUrl, 'slackAuth', 'width=600,height=700');
        
      const messageListener = async (event: MessageEvent) => {
          if (event.origin !== window.location.origin || event.source !== popup) return;

          if (event.data.type === 'slackAuthSuccess') {
              toast({ title: "Slack Connected!", description: "Your Slack workspace is now linked." });
              await refreshUserProfile(); // Critical: Refresh user profile to get new slackTeamId
              await triggerTokenFetch(); // Then fetch new integration data
              window.removeEventListener('message', messageListener);
              if(popup) popup.close();
          } else if (event.data.type === 'slackAuthError') {
              toast({ title: "Slack Connection Failed", description: event.data.message || "An unknown error occurred.", variant: "destructive" });
              window.removeEventListener('message', messageListener);
              if(popup) popup.close();
          }
      };

      window.addEventListener('message', messageListener);

    } catch (error: any) {
      console.error("Error getting Slack auth URL", error);
      const errorMessage = error.details?.message || "Could not initiate connection with Slack.";
      toast({ title: "Slack Connection Error", description: errorMessage, variant: "destructive" });
    }
  }, [user, toast, refreshUserProfile, triggerTokenFetch]);
  
  const disconnectSlack = useCallback(async () => {
    if (!user || !slackInstallation) return;
    setIsLoadingSlackConnection(true);
    try {
      const { app } = getFirebaseServices();
      const functions = getFunctions(app, 'us-central1');
      const revokeSlackTokensFn = httpsCallable(functions, 'slackRevokeTokens');
      await revokeSlackTokensFn({ teamId: slackInstallation.teamId });
      
      await refreshUserProfile();
      await triggerTokenFetch();
      toast({ title: "Slack Disconnected", description: "Successfully disconnected from Slack." });
    } catch (error: any) {
      console.error("Error disconnecting Slack:", error);
      toast({ title: "Disconnection Failed", description: error.message || "Could not disconnect.", variant: "destructive" });
    } finally {
      setIsLoadingSlackConnection(false);
    }
  }, [user, slackInstallation, toast, triggerTokenFetch, refreshUserProfile]);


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
      slackInstallation,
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
