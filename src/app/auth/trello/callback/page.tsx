// src/app/auth/trello/callback/page.tsx
"use client";

import { useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { Loader2 } from 'lucide-react';
import { useToast } from '@/hooks/use-toast';

// This page is a fallback. The actual callback is handled by the cloud function,
// which then redirects to /settings?trello_success=true.
// This page exists in case the user lands here directly or something goes wrong.

export default function TrelloCallbackPage() {
  const router = useRouter();
  const { toast } = useToast();

  useEffect(() => {
    toast({
      title: "Processing Trello Connection...",
      description: "You will be redirected to settings shortly.",
    });
    // In a real scenario, you might get tokens here if the function wasn't used.
    // But since our function handles it, we just redirect.
    router.replace('/settings');
  }, [router, toast]);

  return (
    <div className="flex flex-col items-center justify-center min-h-screen bg-background p-4">
      <Loader2 className="h-12 w-12 animate-spin text-primary mb-4" />
      <p className="text-lg text-muted-foreground">Finalizing Trello connection...</p>
      <p className="text-sm text-muted-foreground">Please wait, redirecting to your settings.</p>
    </div>
  );
}
