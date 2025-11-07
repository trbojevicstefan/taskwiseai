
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
    const code = searchParams.get('code');
    const error = searchParams.get('error');
    const state = searchParams.get('state');

    const exchangeCode = async () => {
        if (!user) {
            // This might happen on a race condition. Let's wait.
            setTimeout(exchangeCode, 200);
            return;
        }

        if (error) {
            // Handle error case
            console.error("Slack OAuth Error:", error);
            window.location.replace(`/settings?error=slack_oauth_failed&message=${error}`);
            return;
        }

        if (code && state) {
            try {
                const { app } = getFirebaseServices();
                const functions = getFunctions(app, 'us-central1');
                const slackOauthCallbackFn = httpsCallable(functions, 'slackOauthCallback');
                
                await slackOauthCallbackFn({ 
                    code: code,
                    state: state,
                });

                // Redirect to settings page with success param
                window.location.replace('/settings?slack_success=true');
                
            } catch (functionError: any) {
                console.error("Error calling slackOauthCallback function:", functionError);
                const errorMessage = functionError.details?.message || "Could not connect your Slack account.";
                 window.location.replace(`/settings?error=slack_callback_failed&message=${encodeURIComponent(errorMessage)}`);
            }
        }
    };

    exchangeCode();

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
