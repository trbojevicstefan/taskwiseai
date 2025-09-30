
// src/app/auth/slack/callback/page.tsx
"use client";

import { useEffect, Suspense } from 'react';
import { useSearchParams } from 'next/navigation';
import { Loader2 } from 'lucide-react';
import { getFunctions, httpsCallable } from 'firebase/functions';
import { getFirebaseServices } from '@/lib/firebase/config';
import { useAuth } from '@/contexts/AuthContext';


function SlackCallbackContent() {
  const searchParams = useSearchParams();
  const { user } = useAuth(); // Use auth hook to ensure user is loaded

  useEffect(() => {
    // This effect runs inside the popup window.
    const code = searchParams.get('code');
    const error = searchParams.get('error');
    
    if (!window.opener) {
        window.close();
        return;
    }

    if (user === null) {
        // User context isn't loaded yet, wait.
        return;
    }

    if (error) {
        window.opener.postMessage({ type: 'slackAuthError', message: error }, window.location.origin);
        window.close();
        return;
    }
    
    if (code) {
        const exchangeCode = async () => {
            try {
                const { app } = getFirebaseServices();
                const functions = getFunctions(app, 'us-central1');
                const slackOauthCallbackFn = httpsCallable(functions, 'slackOauthCallback');
                
                await slackOauthCallbackFn({ 
                    code: code,
                    origin: window.location.origin
                });

                // Send success message to parent window and close self
                window.opener.postMessage({ type: 'slackAuthSuccess' }, window.location.origin);

            } catch (error: any) {
                console.error("Error exchanging Slack code:", error);
                const errorMessage = error.details?.message || "Could not connect your Slack account.";
                // Send error message to parent window
                window.opener.postMessage({ type: 'slackAuthError', message: errorMessage }, window.location.origin);
            } finally {
                // Always close the popup
                window.close();
            }
        };

        exchangeCode();
    } else {
        window.opener.postMessage({ type: 'slackAuthError', message: 'Slack authorization was incomplete.' }, window.location.origin);
        window.close();
    }

  }, [searchParams, user]);

  return (
    <div className="flex flex-col items-center justify-center min-h-screen bg-background p-4">
      <Loader2 className="h-12 w-12 animate-spin text-primary mb-4" />
      <p className="text-lg text-muted-foreground">Finalizing Slack Connection...</p>
      <p className="text-sm text-muted-foreground">Please wait, this window will close automatically.</p>
    </div>
  );
}


export default function SlackCallbackPage() {
    return (
        <Suspense fallback={
            <div className="flex flex-col items-center justify-center min-h-screen bg-background p-4">
                <Loader2 className="h-12 w-12 animate-spin text-primary mb-4" />
                <p className="text-lg text-muted-foreground">Loading...</p>
            </div>
        }>
            <SlackCallbackContent />
        </Suspense>
    );
}
