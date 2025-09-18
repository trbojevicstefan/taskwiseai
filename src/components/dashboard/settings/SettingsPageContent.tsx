
// src/components/dashboard/settings/SettingsPageContent.tsx
"use client";

import React, { useState, useEffect, useMemo, useRef } from 'react';
import { Card, CardContent, CardHeader, CardTitle, CardDescription, CardFooter } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Button } from '@/components/ui/button';
import { useAuth } from '@/contexts/AuthContext';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { Loader2, Power, PowerOff, RefreshCw, Copy, Check, Save, Video, Users, Building, Send, Image as ImageIcon, Link as LinkIcon, Settings as SettingsIcon, ZoomIn, Bot, Slack, FileText, MessageSquare, User } from 'lucide-react';
import { useIntegrations } from '@/contexts/IntegrationsContext';
import { useToast } from '@/hooks/use-toast';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter, DialogClose } from '@/components/ui/dialog';
import { getFunctions, httpsCallable } from 'firebase/functions';
import { getFirebaseServices } from '@/lib/firebase/config';
import { useUIState, type UIScale } from '@/contexts/UIStateContext';
import { Slider } from '@/components/ui/slider';
import { cn } from '@/lib/utils';


const AVATAR_STYLES = [
  'adventurer', 'adventurer-neutral', 'avataaars', 'big-ears', 'big-smile', 
  'bottts', 'croodles', 'fun-emoji', 'icons', 'identicon', 'initials', 
  'lorelei', 'micah', 'miniavs', 'open-peeps', 'personas', 'pixel-art', 
  'shapes', 'thumbs'
];

const scaleLabels: { [key in UIScale]: string } = {
  small: 'Small',
  medium: 'Medium',
  large: 'Large',
  'very-large': 'Very Large',
};
const scaleValues: UIScale[] = ['small', 'medium', 'large', 'very-large'];


export default function SettingsPageContent() {
  const { user, firebaseUser, loading: authLoading, updateUserProfile } = useAuth();
  const { uiScale, setUiScale } = useUIState();
  const {
    isGoogleTasksConnected,
    isLoadingGoogleConnection,
    connectGoogleTasks,
    disconnectGoogleTasks,
    isTrelloConnected,
    isLoadingTrelloConnection,
    connectTrello,
    disconnectTrello,
  } = useIntegrations();
  const { toast } = useToast();

  const [displayName, setDisplayName] = useState('');
  const [workspaceName, setWorkspaceName] = useState('');
  const [isSaving, setIsSaving] = useState(false);
  const [isSavingWorkspace, setIsSavingWorkspace] = useState(false);
  const [firefliesToken, setFirefliesToken] = useState<string | null>(null);
  const [isGeneratingToken, setIsGeneratingToken] = useState(false);
  const [hasCopied, setHasCopied] = useState(false);
  
  const [isAvatarDialogOpen, setIsAvatarDialogOpen] = useState(false);
  const [selectedAvatarUrl, setSelectedAvatarUrl] = useState('');
  const [customAvatarUrl, setCustomAvatarUrl] = useState('');
  const randomSeed = useMemo(() => user?.uid || Math.random().toString(36).substring(7), [user]);
  const webhookUrlInputRef = useRef<HTMLInputElement>(null);

  // New state for integration IDs
  const [slackId, setSlackId] = useState('');
  const [firefliesId, setFirefliesId] = useState('');
  const [phantomBusterId, setPhantomBusterId] = useState('');
  const [aliases, setAliases] = useState('');


  useEffect(() => {
    if (user) {
      setDisplayName(user.displayName || '');
      setWorkspaceName(user.workspace?.name || `${user.displayName}'s Workspace`);
      setFirefliesToken(user.firefliesWebhookToken || null);
      setSelectedAvatarUrl(user.photoURL || '');
      // Set new ID states
      setSlackId(user.slackId || '');
      setFirefliesId(user.firefliesId || '');
      setPhantomBusterId(user.phantomBusterId || '');
      setAliases((user.aliases || []).join(', '));
    }
  }, [user]);

  const handleProfileSave = async () => {
    if (!displayName.trim()) {
      toast({ title: 'Invalid Name', description: 'Display name cannot be empty.', variant: 'destructive' });
      return;
    }
    
    setIsSaving(true);
    try {
      const aliasesArray = aliases.split(',').map(a => a.trim()).filter(Boolean);
      await updateUserProfile({ 
        displayName: displayName.trim(),
        slackId: slackId.trim(),
        firefliesId: firefliesId.trim(),
        phantomBusterId: phantomBusterId.trim(),
        aliases: aliasesArray
      });
      toast({ title: 'Profile Updated', description: 'Your personal information and integration IDs have been saved.' });
    } catch (error) {
      console.error("Failed to save profile:", error);
      toast({ title: 'Error', description: 'Could not save your profile changes.', variant: 'destructive' });
    } finally {
      setIsSaving(false);
    }
  };
  
  const handleWorkspaceSave = async () => {
    if (!workspaceName.trim()) {
        toast({ title: 'Invalid Workspace Name', description: 'Workspace name cannot be empty.', variant: 'destructive' });
        return;
    }
    if (workspaceName === user?.workspace?.name) {
        toast({ title: 'No Changes', description: 'The workspace name is already up to date.'});
        return;
    }
    setIsSavingWorkspace(true);
    try {
        await updateUserProfile({ workspace: { name: workspaceName.trim() } });
        toast({ title: 'Workspace Updated', description: 'Your workspace name has been saved.' });
    } catch (error) {
        console.error("Failed to save workspace:", error);
        toast({ title: 'Error', description: 'Could not save your workspace changes.', variant: 'destructive' });
    } finally {
        setIsSavingWorkspace(false);
    }
  };

  const handleGenerateWebhook = async () => {
    setIsGeneratingToken(true);
    if (!firebaseUser) {
        toast({ title: "Not Authenticated", description: "You must be logged in to generate a token.", variant: "destructive" });
        setIsGeneratingToken(false);
        return;
    }
    try {
        const { app } = getFirebaseServices();
        if (!app) throw new Error("Firebase not initialized");
        
        const functions = getFunctions(app, 'us-central1');
        const generateTokenFunction = httpsCallable(functions, 'generateWebhookToken');
        
        const result = await generateTokenFunction();
        
        const { token } = result.data as { token: string };

        if (!token) {
            throw new Error("Function response did not include a token.");
        }
        
        setFirefliesToken(token);
        await updateUserProfile({ firefliesWebhookToken: token });

        toast({ title: "Webhook Token Generated", description: "Your new webhook URL is ready to be used." });
    } catch (error: any) {
        console.error("Error calling generateWebhookToken function:", error);
        const errorMessage = error.details?.message || error.message || "Could not generate a new webhook URL.";
        toast({ title: "Error", description: errorMessage, variant: "destructive" });
    } finally {
        setIsGeneratingToken(false);
    }
};


  const handleSelectAndCopy = () => {
      if (!webhookUrlInputRef.current) return;
      webhookUrlInputRef.current.select();
      
      try {
        navigator.clipboard.writeText(webhookUrlInputRef.current.value).then(() => {
          setHasCopied(true);
          setTimeout(() => setHasCopied(false), 2500);
          toast({ title: "Copied!", description: "Webhook URL copied to clipboard." });
        }).catch(() => {
          document.execCommand('copy');
          setHasCopied(true);
          setTimeout(() => setHasCopied(false), 2500);
          toast({ title: "Selected!", description: "URL selected. Press Ctrl+C to copy." });
        });
      } catch (err) {
        document.execCommand('copy');
        setHasCopied(true);
        setTimeout(() => setHasCopied(false), 2500);
        toast({ title: "Selected!", description: "URL selected. Press Ctrl+C to copy." });
      }
  };

  const getInitials = (name: string | null | undefined) => {
    if (!name) return 'U';
    return name.split(' ').map(n => n[0]).join('').toUpperCase().substring(0, 2);
  };
  
  const webhookUrl = firefliesToken
    ? `https://us-central1-taskwiseai-v0.cloudfunctions.net/generalWebhook?token=${firefliesToken}`
    : "";


  const handleSaveAvatar = async () => {
    if (!selectedAvatarUrl) {
        toast({ title: "No Avatar Selected", variant: "destructive"});
        return;
    }
    setIsSaving(true);
    try {
        await updateUserProfile({ photoURL: selectedAvatarUrl });
        toast({ title: "Avatar Updated!"});
        setIsAvatarDialogOpen(false);
    } catch (error) {
        console.error("Failed to save avatar:", error);
        toast({ title: 'Error', description: 'Could not save your new avatar.', variant: 'destructive' });
    } finally {
        setIsSaving(false);
    }
  };

  return (
    <>
      <div className="space-y-8 max-w-4xl mx-auto">
        <h1 className="text-3xl font-bold font-headline text-foreground">Settings</h1>
        
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-8 items-start">
          <div className="lg:col-span-2 space-y-8">
              {/* Profile Card */}
              <Card className="shadow-lg rounded-xl">
                 <CardHeader>
                    <div className="flex items-center gap-3">
                      <User className="h-6 w-6 text-foreground drop-shadow-[0_2px_4px_rgba(59,130,246,0.5)]" />
                      <CardTitle className="font-headline text-xl">My Profile</CardTitle>
                    </div>
                    <CardDescription>Update your personal information and integration IDs to improve AI accuracy.</CardDescription>
                  </CardHeader>
                  <CardContent className="space-y-6">
                     <div className="flex items-center space-x-4">
                        <Avatar className="h-16 w-16">
                          <AvatarImage src={user?.photoURL || `https://api.dicebear.com/8.x/initials/svg?seed=${user?.displayName || user?.email}`} alt={user?.displayName || "User Avatar"} data-ai-hint="profile user"/>
                          <AvatarFallback className="text-xl">{getInitials(user?.displayName)}</AvatarFallback>
                        </Avatar>
                        <Button variant="outline" size="sm" onClick={() => setIsAvatarDialogOpen(true)}>Change Avatar</Button>
                      </div>
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                        <div>
                          <Label htmlFor="displayName">Display Name</Label>
                          <Input id="displayName" value={displayName} onChange={(e) => setDisplayName(e.target.value)} className="mt-1" disabled={isSaving || authLoading} />
                        </div>
                        <div>
                          <Label htmlFor="email">Email Address</Label>
                          <Input id="email" type="email" defaultValue={user?.email || ''} disabled className="mt-1 bg-muted/50 cursor-not-allowed border-input" />
                        </div>
                      </div>
                      <div className="space-y-4 pt-4 border-t">
                        <h4 className="font-medium">Integration IDs</h4>
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                            <div className="space-y-1">
                                <Label htmlFor="slackId" className="flex items-center gap-2 text-muted-foreground"><Slack size={14}/> Slack Member ID</Label>
                                <Input id="slackId" value={slackId} onChange={(e) => setSlackId(e.target.value)} placeholder="e.g. U02ABC123" disabled={isSaving} />
                            </div>
                             <div className="space-y-1">
                                <Label htmlFor="firefliesId" className="flex items-center gap-2 text-muted-foreground"><Bot size={14}/> Fireflies.ai Nickname</Label>
                                <Input id="firefliesId" value={firefliesId} onChange={(e) => setFirefliesId(e.target.value)} placeholder="e.g. 'Stefan'" disabled={isSaving} />
                            </div>
                             <div className="space-y-1">
                                <Label htmlFor="phantomBusterId" className="flex items-center gap-2 text-muted-foreground"><FileText size={14}/> PhantomBuster ID</Label>
                                <Input id="phantomBusterId" value={phantomBusterId} onChange={(e) => setPhantomBusterId(e.target.value)} placeholder="e.g. 123456789" disabled={isSaving} />
                            </div>
                             <div className="space-y-1">
                                <Label htmlFor="aliases" className="flex items-center gap-2 text-muted-foreground"><MessageSquare size={14}/> Other Aliases</Label>
                                <Input id="aliases" value={aliases} onChange={(e) => setAliases(e.target.value)} placeholder="e.g. Stef, Steve (comma-separated)" disabled={isSaving} />
                            </div>
                        </div>
                      </div>
                  </CardContent>
                  <CardFooter>
                      <Button onClick={handleProfileSave} disabled={isSaving || authLoading} className="bg-primary text-primary-foreground hover:bg-primary/90">
                        {isSaving ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Save className="mr-2 h-4 w-4"/>}
                        Save Profile
                      </Button>
                  </CardFooter>
              </Card>

              {/* Appearance Settings */}
              <Card className="shadow-lg rounded-xl">
                  <CardHeader>
                      <div className="flex items-center gap-3">
                          <SettingsIcon className="h-6 w-6 text-foreground drop-shadow-[0_2px_4px_rgba(234,179,8,0.5)]" />
                          <CardTitle className="font-headline text-xl">Appearance</CardTitle>
                      </div>
                    <CardDescription>Customize the look and feel of the application.</CardDescription>
                  </CardHeader>
                  <CardContent className="space-y-6 pt-2">
                      <div>
                          <Label htmlFor="ui-scale-slider" className="font-medium">UI Scale: <span className="text-primary font-semibold">{scaleLabels[uiScale]}</span></Label>
                          <div className="flex items-center gap-4 mt-2">
                            <ZoomIn size={16} className="text-muted-foreground" />
                            <Slider
                                id="ui-scale-slider"
                                min={0}
                                max={scaleValues.length - 1}
                                step={1}
                                value={[scaleValues.indexOf(uiScale)]}
                                onValueChange={(value) => setUiScale(scaleValues[value[0]])}
                                className="w-full"
                            />
                            <ZoomIn size={24} className="text-muted-foreground" />
                          </div>
                      </div>
                  </CardContent>
              </Card>
          </div>

          <div className="lg:col-span-1 space-y-8">
              {/* Workspace Settings */}
              <Card className="shadow-lg rounded-xl">
                  <CardHeader>
                      <div className="flex items-center gap-3">
                          <Building className="h-6 w-6 text-foreground drop-shadow-[0_2px_4px_rgba(168,85,247,0.5)]" />
                          <CardTitle className="font-headline text-xl">Workspace</CardTitle>
                      </div>
                    <CardDescription>Manage your workspace settings.</CardDescription>
                  </CardHeader>
                  <CardContent className="space-y-4">
                      <div>
                          <Label htmlFor="workspaceName">Workspace Name</Label>
                          <Input 
                              id="workspaceName" 
                              value={workspaceName}
                              onChange={(e) => setWorkspaceName(e.target.value)}
                              className="mt-1" 
                              disabled={isSavingWorkspace}
                          />
                      </div>
                       <Button onClick={handleWorkspaceSave} disabled={isSavingWorkspace || workspaceName === user?.workspace?.name} className="w-full">
                          {isSavingWorkspace ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Save className="mr-2 h-4 w-4"/>}
                          Save Workspace
                      </Button>
                  </CardContent>
              </Card>
              
               {/* Team Settings */}
               <Card className="shadow-lg rounded-xl">
                  <CardHeader>
                      <div className="flex items-center gap-3">
                          <Users className="h-6 w-6 text-foreground drop-shadow-[0_2px_4px_rgba(34,197,94,0.5)]" />
                          <CardTitle className="font-headline text-xl">Team Members</CardTitle>
                      </div>
                    <CardDescription>Invite and manage your team.</CardDescription>
                  </CardHeader>
                  <CardContent className="space-y-6">
                      <div className="space-y-4">
                          <h4 className="font-medium">Invite a new member</h4>
                          <div className="flex items-center gap-2">
                              <Input type="email" placeholder="teammate@example.com" />
                               <Button>
                                  <Send className="mr-2 h-4 w-4" />
                                  Send Invite
                              </Button>
                          </div>
                      </div>
                      <div className="space-y-3">
                          <h4 className="font-medium">Current Members</h4>
                          <div className="flex items-center justify-between p-3 rounded-md border bg-input-bg">
                              <div className="flex items-center gap-3">
                                 <Avatar className="h-8 w-8">
                                   <AvatarImage src={user?.photoURL || ''} alt={user?.displayName || "User"} data-ai-hint="profile user"/>
                                   <AvatarFallback>{getInitials(user?.displayName)}</AvatarFallback>
                                 </Avatar>
                                 <div>
                                     <p className="font-semibold text-sm">{user?.displayName}</p>
                                     <p className="text-xs text-muted-foreground">{user?.email}</p>
                                 </div>
                              </div>
                              <span className="text-xs font-medium text-muted-foreground bg-secondary px-2 py-1 rounded-md">Owner</span>
                          </div>
                      </div>
                  </CardContent>
              </Card>
          </div>
        </div>


        {/* Integrations Settings */}
         <Card className="shadow-lg rounded-xl">
          <CardHeader>
             <div className="flex items-center gap-3">
                <LinkIcon className="h-6 w-6 text-muted-foreground" />
                <CardTitle className="font-headline text-xl">Incoming Webhook & Integrations</CardTitle>
            </div>
            <CardDescription>Connect TaskWiseAI with other services.</CardDescription>
          </CardHeader>
          <CardContent className="space-y-6">
            {/* Generic Webhook */}
             <div className="space-y-3 p-4 border rounded-md">
              <h3 className="font-semibold text-md">General Purpose Webhook</h3>
              <p className="text-sm text-muted-foreground">
                  Use this URL in any service that supports webhooks (like Zapier, IFTTT, or custom scripts) to send text to TaskWiseAI. The request must be a POST with a JSON body containing a "text" field.
              </p>
              {firefliesToken ? (
                  <div className='space-y-3'>
                      <div className="flex items-center gap-2">
                          <Input ref={webhookUrlInputRef} id="webhookUrl" value={webhookUrl} readOnly className="bg-input-bg" />
                          <Button variant="outline" size="icon" onClick={handleSelectAndCopy}>
                             {hasCopied ? <Check className="h-4 w-4 text-green-500"/> : <Copy className="h-4 w-4" />}
                          </Button>
                      </div>
                       <Button onClick={handleGenerateWebhook} variant="secondary" size="sm" disabled={isGeneratingToken}>
                          {isGeneratingToken ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <RefreshCw className="mr-2 h-4 w-4" />}
                          Regenerate URL
                      </Button>
                  </div>
              ) : (
                  <Button onClick={handleGenerateWebhook} disabled={isGeneratingToken}>
                      {isGeneratingToken ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Power className="mr-2 h-4 w-4" />}
                      Generate Webhook URL
                  </Button>
              )}
             </div>
            
            {/* Google Tasks Integration */}
            <div className="space-y-3 p-4 border rounded-md">
              <h3 className="font-semibold text-md">Google Tasks</h3>
              {isLoadingGoogleConnection ? (
                <div className="flex items-center text-muted-foreground">
                  <Loader2 className="mr-2 h-5 w-5 animate-spin" />
                  <span>Checking Google Tasks connection...</span>
                </div>
              ) : isGoogleTasksConnected ? (
                <div className="space-y-2">
                  <p className="text-sm text-green-600 font-medium">Successfully connected to Google Tasks.</p>
                  <Button onClick={disconnectGoogleTasks} variant="outline" disabled={isLoadingGoogleConnection}>
                     {isLoadingGoogleConnection ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <PowerOff className="mr-2 h-4 w-4" />}
                    Disconnect Google Tasks
                  </Button>
                </div>
              ) : (
                <div className="space-y-2">
                  <p className="text-sm text-muted-foreground">
                    Connect your Google Account to allow TaskWiseAI to create and manage tasks in your Google Tasks.
                  </p>
                  <Button onClick={connectGoogleTasks} disabled={isLoadingGoogleConnection}>
                    {isLoadingGoogleConnection ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Power className="mr-2 h-4 w-4" />}
                    Connect with Google
                  </Button>
                </div>
              )}
            </div>
            {/* Trello Integration */}
            <div className="space-y-3 p-4 border rounded-md">
              <h3 className="font-semibold text-md">Trello</h3>
               {isLoadingTrelloConnection ? (
                <div className="flex items-center text-muted-foreground">
                  <Loader2 className="mr-2 h-5 w-5 animate-spin" />
                  <span>Checking Trello connection...</span>
                </div>
              ) : isTrelloConnected ? (
                <div className="space-y-2">
                  <p className="text-sm text-green-600 font-medium">Successfully connected to Trello.</p>
                   <Button onClick={disconnectTrello} variant="outline" disabled={isLoadingTrelloConnection}>
                     {isLoadingTrelloConnection ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <PowerOff className="mr-2 h-4 w-4" />}
                     Disconnect Trello
                   </Button>
                </div>
              ) : (
                 <div className="space-y-2">
                   <p className="text-sm text-muted-foreground">
                     Connect your Trello Account to allow TaskWiseAI to create cards on your boards.
                   </p>
                   <Button onClick={connectTrello} disabled={isLoadingTrelloConnection}>
                     {isLoadingTrelloConnection ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Power className="mr-2 h-4 w-4" />}
                     Connect with Trello
                   </Button>
                 </div>
              )}
            </div>
          </CardContent>
           <CardFooter className="p-6 pt-0">
               <p className="text-xs text-muted-foreground">
                  By connecting, you allow TaskWiseAI to access and modify your connected services according to the permissions granted during the OAuth flow.
                  Connection tokens are stored securely in your user profile in our database.
               </p>
          </CardFooter>
        </Card>
        
        {/* Account Settings */}
        <Card className="shadow-lg rounded-xl border-destructive">
          <CardHeader>
            <CardTitle className="font-headline text-xl text-destructive">Account</CardTitle>
            <CardDescription>Manage your account settings.</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
              <Button variant="outline">Change Password</Button>
              <Button variant="destructive" className="w-full sm:w-auto">Delete Account</Button>
              <p className="text-xs text-muted-foreground">
                  Deleting your account is permanent and cannot be undone. All your data will be removed.
              </p>
          </CardContent>
        </Card>
      </div>

      <Dialog open={isAvatarDialogOpen} onOpenChange={setIsAvatarDialogOpen}>
        <DialogContent className="sm:max-w-[625px]">
            <DialogHeader>
                <DialogTitle>Change Avatar</DialogTitle>
                <DialogDescription>
                    Select a generated avatar or provide your own image URL.
                </DialogDescription>
            </DialogHeader>
            <div className="grid gap-6 py-4">
                <div className="flex items-center gap-4">
                    <Avatar className="h-20 w-20">
                      <AvatarImage src={selectedAvatarUrl} alt="Selected Avatar" />
                      <AvatarFallback className="text-3xl">{getInitials(displayName)}</AvatarFallback>
                    </Avatar>
                    <div className="grid gap-2 flex-1">
                        <Label htmlFor="custom-url">Custom Image URL</Label>
                        <Input
                            id="custom-url"
                            placeholder="https://example.com/avatar.png"
                            value={customAvatarUrl}
                            onChange={(e) => {
                                setCustomAvatarUrl(e.target.value);
                                setSelectedAvatarUrl(e.target.value);
                            }}
                        />
                    </div>
                </div>

                <div className="space-y-2">
                    <Label>Or choose a style</Label>
                    <ScrollArea className="h-64">
                      <div className="grid grid-cols-4 sm:grid-cols-5 md:grid-cols-6 gap-4 pr-4">
                          {AVATAR_STYLES.map(style => {
                            const avatarUrl = `https://api.dicebear.com/8.x/${style}/svg?seed=${randomSeed}`;
                            return (
                                <button
                                    key={style}
                                    className="p-2 rounded-lg border-2 data-[state=checked]:border-primary hover:border-primary/50 focus:outline-none focus:ring-2 focus:ring-primary focus:ring-offset-2"
                                    data-state={selectedAvatarUrl === avatarUrl ? 'checked' : 'unchecked'}
                                    onClick={() => {
                                        setSelectedAvatarUrl(avatarUrl);
                                        setCustomAvatarUrl('');
                                    }}
                                >
                                    <img src={avatarUrl} alt={`${style} avatar`} className="w-full h-full rounded-md bg-muted" />
                                </button>
                            );
                          })}
                      </div>
                    </ScrollArea>
                </div>
            </div>
            <DialogFooter>
                <DialogClose asChild>
                    <Button type="button" variant="outline">
                        Cancel
                    </Button>
                </DialogClose>
                <Button type="submit" onClick={handleSaveAvatar} disabled={isSaving}>
                  {isSaving && <Loader2 className="mr-2 h-4 w-4 animate-spin"/>}
                  Save Avatar
                </Button>
            </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}
