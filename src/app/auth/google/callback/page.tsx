// src/app/auth/google/callback/page.tsx
"use client";

import { useEffect, Suspense } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { useIntegrations } from '@/contexts/IntegrationsContext';
import { Loader2 } from 'lucide-react';
import { useToast } from '@/hooks/use-toast';
import { getFunctions, httpsCallable, type HttpsCallableResult } from 'firebase/functions';
import { getFirebaseServices } from '@/lib/firebase/config';

function GoogleCallbackContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { triggerTokenFetch } = useIntegrations(); // Get method to refresh context
  const { toast } = useToast();

  useEffect(() => {
    const code = searchParams.get('code');
    const error = searchParams.get('error');
    
    // Dynamically determine the redirect URI based on the current window location
    const redirectUri = window.location.origin + window.location.pathname;

    if (error) {
      console.error("Google OAuth Error on callback:", error);
      toast({
        title: "Google Authentication Failed",
        description: `Error: ${error}. Please try connecting again from settings.`,
        variant: "destructive",
      });
      router.replace('/settings');
      return;
    }

    if (code) {
      const exchangeAuthCode = async () => {
        const { app } = getFirebaseServices();
        if (!app) {
            toast({ title: "Firebase Error", description: "Firebase is not configured correctly. Please check setup.", variant: "destructive" });
            router.replace('/settings');
            return;
        }
        try {
          toast({ title: "Processing Google Authentication...", description: "Please wait." });
          const functions = getFunctions(app);
          const exchangeAuthCodeForGoogleTokensFn = httpsCallable(functions, 'exchangeAuthCodeForGoogleTokens');
          
          // Pass the dynamically determined redirectUri to the backend function.
          const result: HttpsCallableResult<any> = await exchangeAuthCodeForGoogleTokensFn({ 
              code: code, 
              redirectUri: redirectUri 
          });
          
          if (result.data && result.data.status === 'success') {
            toast({
              title: "Google Connection Successful!",
              description: result.data.message || "Your Google account is now linked.",
            });
            await triggerTokenFetch();
            router.replace('/settings');
          } else {
            throw new Error((result.data as any).message || 'Failed to connect Google Tasks. Unknown error.');
          }
        } catch (err: any) {
          console.error("Error calling exchangeAuthCodeForGoogleTokens Firebase Function:", err);
          let errorMessage = "Could not process Google authentication via backend.";
          if (err.message) {
            errorMessage = err.message;
          } else if (err.details && err.details.message) {
             errorMessage = err.details.message;
          } else if (typeof err === 'string') {
            errorMessage = err;
          }
          toast({
            title: "Google Connection Error",
            description: errorMessage,
            variant: "destructive",
          });
          router.replace('/settings');
        }
      };
      exchangeAuthCode();
    } else {
       const toastMessage = "This page is part of the Google authentication flow and should not be accessed directly without a code.";
      toast({
        title: "Invalid Google Callback",
        description: toastMessage,
        variant: "destructive",
      });
      router.replace('/settings');
    }
  }, [router, searchParams, toast, triggerTokenFetch]);

  return (
    <div className="flex flex-col items-center justify-center min-h-screen bg-background p-4">
      <Loader2 className="h-12 w-12 animate-spin text-primary mb-4" />
      <p className="text-lg text-muted-foreground">Processing Google authentication...</p>
      <p className="text-sm text-muted-foreground">Please wait, you will be redirected shortly.</p>
    </div>
  );
}

export default function GoogleCallbackPage() {
  return (
    <Suspense fallback={
      <div className="flex flex-col items-center justify-center min-h-screen bg-background p-4">
        <Loader2 className="h-12 w-12 animate-spin text-primary mb-4" />
        <p className="text-lg text-muted-foreground">Loading...</p>
      </div>
    }>
      <GoogleCallbackContent />
    </Suspense>
  );
}
