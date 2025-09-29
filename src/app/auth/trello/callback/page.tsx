// src/app/auth/trello/callback/page.tsx
"use client";

import { useEffect, Suspense } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { useIntegrations } from '@/contexts/IntegrationsContext';
import { Loader2 } from 'lucide-react';
import { useToast } from '@/hooks/use-toast';
import { getFunctions, httpsCallable } from 'firebase/functions';
import { getFirebaseServices } from '@/lib/firebase/config';
import { useAuth } from '@/contexts/AuthContext';


function TrelloCallbackContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { triggerTokenFetch } = useIntegrations();
  const { user } = useAuth();
  const { toast } = useToast();

  useEffect(() => {
    const oauthToken = searchParams.get('oauth_token');
    const oauthVerifier = searchParams.get('oauth_verifier');

    if (oauthToken && oauthVerifier && user) {
        const exchangeTokens = async () => {
            toast({ title: 'Finalizing Trello Connection...', description: 'Please wait while we verify your account.' });
            try {
                const { app } = getFirebaseServices();
                const functions = getFunctions(app, 'us-central1');
                const trelloGetAccessTokenFn = httpsCallable(functions, 'trelloGetAccessToken');

                await trelloGetAccessTokenFn({ oauth_token: oauthToken, oauth_verifier: oauthVerifier });

                toast({ title: 'Trello Connected!', description: 'Your Trello account has been successfully linked.' });
                await triggerTokenFetch(); // Refresh integrations context
                router.replace('/settings');

            } catch (error: any) {
                console.error("Error exchanging Trello tokens:", error);
                const errorMessage = error.details?.message || "Could not connect your Trello account. Please try again from Settings.";
                toast({
                    title: 'Trello Connection Failed',
                    description: errorMessage,
                    variant: 'destructive'
                });
                 router.replace('/settings');
            }
        };

        exchangeTokens();

    } else if (!user) {
        // This case handles when the component loads before the user object is available.
        // We don't want to show an error immediately, just wait for the user object.
        // The parent useEffect in AuthProvider will handle redirects if the user is truly not logged in.
    }

  }, [router, searchParams, toast, user, triggerTokenFetch]);

  return (
    <div className="flex flex-col items-center justify-center min-h-screen bg-background p-4">
      <Loader2 className="h-12 w-12 animate-spin text-primary mb-4" />
      <p className="text-lg text-muted-foreground">Connecting to Trello...</p>
      <p className="text-sm text-muted-foreground">Please wait, you will be redirected shortly.</p>
    </div>
  );
}


export default function TrelloCallbackPage() {
    return (
        <Suspense fallback={
            <div className="flex flex-col items-center justify-center min-h-screen bg-background p-4">
                <Loader2 className="h-12 w-12 animate-spin text-primary mb-4" />
                <p className="text-lg text-muted-foreground">Loading...</p>
            </div>
        }>
            <TrelloCallbackContent />
        </Suspense>
    );
}
