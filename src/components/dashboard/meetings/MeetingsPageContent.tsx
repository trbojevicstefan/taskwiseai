
// src/components/dashboard/meetings/MeetingsPageContent.tsx
"use client";

import React, { useMemo, useState, useCallback } from "react";
import { useRouter } from 'next/navigation';
import { motion } from "framer-motion";
import { useMeetingHistory } from "@/contexts/MeetingHistoryContext";
import { useChatHistory } from '@/contexts/ChatHistoryContext';
import { usePlanningHistory } from '@/contexts/PlanningHistoryContext';
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Separator } from "@/components/ui/separator";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { ScrollArea } from "@/components/ui/scroll-area";
import {
  Tabs,
  TabsList,
  TabsTrigger,
  TabsContent,
} from "@/components/ui/tabs";
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
  SheetDescription,
} from "@/components/ui/sheet";
import { Progress } from "@/components/ui/progress";
import { Textarea } from "@/components/ui/textarea";
import { Checkbox } from "@/components/ui/checkbox";
import {
  CalendarClock,
  Users,
  MessageSquareText,
  ListTodo,
  Brain,
  TrendingUp,
  Clock,
  ChevronDown,
  ClipboardCheck,
  Search,
  Filter,
  Tag,
  Sparkles,
  CheckCircle2,
  FileText,
  Download,
  Share2,
  Link2,
  MoreHorizontal,
  Mic2,
  FileDown,
  Loader2,
  ChevronLeft,
  ChevronRight,
} from "lucide-react";
import {
  AreaChart,
  Area,
  ResponsiveContainer,
  Tooltip as RechartsTooltip,
} from "recharts";
import { format, formatDistanceToNow, startOfWeek, endOfWeek } from 'date-fns';
import type { Meeting } from "@/types/meeting";
import DashboardHeader from "../DashboardHeader";

// ---------- Helpers ----------
const flavorMap: Record<
  string,
  { name: string; gradient: string; soft: string; icon: React.ReactNode }
> = {
  sales: { name: "Sales", gradient: "from-rose-500 via-orange-500 to-yellow-500", soft: "bg-rose-100/40 dark:bg-rose-950/30", icon: <TrendingUp className="h-4 w-4" /> },
  ai: { name: "AI", gradient: "from-indigo-500 via-violet-500 to-fuchsia-500", soft: "bg-fuchsia-100/40 dark:bg-fuchsia-950/30", icon: <Brain className="h-4 w-4" /> },
  ops: { name: "Ops", gradient: "from-cyan-500 via-teal-500 to-emerald-500", soft: "bg-emerald-100/40 dark:bg-emerald-950/30", icon: <ClipboardCheck className="h-4 w-4" /> },
  data: { name: "Data", gradient: "from-sky-500 via-blue-500 to-indigo-500", soft: "bg-sky-100/40 dark:bg-sky-950/30", icon: <FileText className="h-4 w-4" /> },
  product: { name: "Product", gradient: "from-amber-500 via-pink-500 to-purple-500", soft: "bg-amber-100/40 dark:bg-amber-950/30", icon: <Sparkles className="h-4 w-4" /> },
  marketing: { name: "Mktg", gradient: "from-lime-500 via-emerald-500 to-teal-500", soft: "bg-lime-100/40 dark:bg-lime-950/30", icon: <Tag className="h-4 w-4" /> },
  client: { name: "Client", gradient: "from-blue-500 via-cyan-500 to-sky-500", soft: "bg-blue-100/40 dark:bg-blue-950/30", icon: <Users className="h-4 w-4" /> },
  support: { name: "Support", gradient: "from-slate-500 via-zinc-500 to-neutral-500", soft: "bg-slate-100/40 dark:bg-slate-900/30", icon: <MessageSquareText className="h-4 w-4" /> },
  default: { name: "General", gradient: "from-gray-500 to-gray-600", soft: "bg-gray-100/40 dark:bg-gray-900/30", icon: <MessageSquareText className="h-4 w-4" /> },
};

const getFlavor = (tags: string[] = []): string => {
  const lowerCaseTags = tags.map(t => t.toLowerCase());
  if (lowerCaseTags.some(t => t.includes('sales'))) return 'sales';
  if (lowerCaseTags.some(t => t.includes('ai'))) return 'ai';
  if (lowerCaseTags.some(t => t.includes('ops'))) return 'ops';
  if (lowerCaseTags.some(t => t.includes('data'))) return 'data';
  if (lowerCaseTags.some(t => t.includes('product'))) return 'product';
  if (lowerCaseTags.some(t => t.includes('marketing'))) return 'marketing';
  if (lowerCaseTags.some(t => t.includes('client'))) return 'client';
  if (lowerCaseTags.some(t => t.includes('support'))) return 'support';
  return 'default';
};

const getInitials = (name: string = '') => name.split(' ').map(n => n[0]).join('').toUpperCase().substring(0, 2) || 'U';

function FlavorBadge({ flavorKey }: { flavorKey: string }) {
  const f = flavorMap[flavorKey] ?? flavorMap["default"];
  return (
    <div className={`inline-flex items-center gap-2 rounded-full px-2.5 py-1 text-xs font-medium shadow-sm border border-border/60 ${f.soft}`}>
      <div className={`h-3 w-3 rounded-full bg-gradient-to-r ${f.gradient}`} />
      <span className="flex items-center gap-1 text-muted-foreground">{f.icon}{f.name}</span>
    </div>
  );
}

function Stat({ icon, label, value }: { icon: React.ReactNode; label: string; value: React.ReactNode }) {
  return (
    <div className="flex items-center gap-2 text-sm text-muted-foreground">
      <div className="h-6 w-6 inline-flex items-center justify-center rounded-lg bg-muted/60 border border-border/50">
        {icon}
      </div>
      <span>
        <span className="font-medium text-foreground mr-1">{value}</span>
        {label}
      </span>
    </div>
  );
}

function Sparkline({ data }: { data: number[] }) {
  const mapped = data.map((y, i) => ({ x: i, y }));
  return (
    <div className="h-16 w-full">
      <ResponsiveContainer width="100%" height="100%">
        <AreaChart data={mapped} margin={{ left: 0, right: 0, top: 6, bottom: 0 }}>
          <RechartsTooltip cursor={{ stroke: "hsl(var(--foreground))", strokeOpacity: 0.05 }} contentStyle={{ display: "none" }} />
          <defs>
            <linearGradient id="spark" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="currentColor" stopOpacity={0.25} />
              <stop offset="100%" stopColor="currentColor" stopOpacity={0.02} />
            </linearGradient>
          </defs>
          <Area type="monotone" dataKey="y" stroke="currentColor" fill="url(#spark)" strokeWidth={2} />
        </AreaChart>
      </ResponsiveContainer>
    </div>
  );
}

function AvatarGroup({ attendees, size = 7 }: { attendees: { name: string }[]; size?: number }) {
  return (
    <div className="flex -space-x-2">
      {attendees.slice(0, 5).map((attendee, i) => (
        <Avatar key={i} className={`h-${size} w-${size} ring-2 ring-background border border-border`}>
          <AvatarImage src={`https://api.dicebear.com/8.x/initials/svg?seed=${attendee.name}`} alt={attendee.name} />
          <AvatarFallback className="text-xs">{getInitials(attendee.name)}</AvatarFallback>
        </Avatar>
      ))}
      {attendees.length > 5 && (
        <div className={`h-${size} w-${size} rounded-full bg-muted text-xs grid place-content-center ring-2 ring-background`}>+{attendees.length - 5}</div>
      )}
    </div>
  );
}

// ---------- Utilities ----------
export function buildTranscriptText(items: { speaker: string; ts: string; text: string }[]): string {
    return items.map((i) => `[${i.ts}] ${i.speaker}: ${i.text}`).join("\n");
}

function MeetingCard({ m, onOpen, onPlan, onChat }: { m: Meeting, onOpen: (id: string) => void; onPlan: () => void, onChat: () => void }) {
  const flavor = getFlavor(m.tags);
  const f = flavorMap[flavor] ?? flavorMap["default"];

  // Placeholder for sparkline
  const sparkData = useMemo(() => Array.from({ length: 8 }, () => Math.floor(Math.random() * 30)), []);

  return (
    <motion.button onClick={() => onOpen(m.id)} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.25 }} className="text-left h-full">
      <Card className="group relative overflow-hidden rounded-2xl border-border/60 shadow-sm hover:shadow-md transition-shadow h-full flex flex-col">
        <div className={`absolute inset-x-0 -top-16 h-36 bg-gradient-to-r ${f.gradient} opacity-20 blur-2xl`} />
        <CardHeader className="relative pb-3">
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              <CardTitle className="text-base font-semibold tracking-[-0.01em] line-clamp-2">{m.title}</CardTitle>
              <div className="mt-2 flex flex-wrap items-center gap-2">
                <FlavorBadge flavorKey={flavor} />
                {m.tags?.map((t, i) => (
                  <Badge key={i} variant="secondary" className="rounded-full px-2.5 py-1 text-[11px]">{t}</Badge>
                ))}
              </div>
            </div>
            <div className="text-right shrink-0">
              <p className="text-[11px] text-muted-foreground">{m.lastActivityAt ? formatDistanceToNow(m.lastActivityAt.toDate(), { addSuffix: true }) : 'Just now'}</p>
            </div>
          </div>
        </CardHeader>
        <CardContent className="relative flex-grow flex flex-col">
          <div className="grid grid-cols-5 gap-4 items-center">
            <div className="col-span-3">
              <div className="text-xs text-muted-foreground mb-1">Activity</div>
              <div className="text-foreground/70"><Sparkline data={sparkData} /></div>
            </div>
            <div className="col-span-2 flex flex-col gap-3">
              <Stat icon={<Users className="h-4 w-4" />} label="attendees" value={m.attendees?.length || 0} />
              <Stat icon={<ListTodo className="h-4 w-4" />} label="actions" value={m.extractedTasks?.length || 0} />
            </div>
          </div>
          <Separator className="my-4" />
          <div className="flex flex-wrap items-center justify-between gap-3 mt-auto">
            <div className="flex items-center gap-4">
              <div className="flex items-center gap-2">
                <AvatarGroup attendees={m.attendees || []} />
              </div>
            </div>
            <div className="flex items-center gap-2">
              <Button variant="ghost" size="sm" className="h-8 gap-1" onClick={(e) => { e.stopPropagation(); onChat(); }}><MessageSquareText className="h-4 w-4" />Chat</Button>
              <Button size="sm" className="h-8 gap-1" onClick={(e) => { e.stopPropagation(); onPlan(); }}><Brain className="h-4 w-4" />Plan</Button>
            </div>
          </div>
        </CardContent>
      </Card>
    </motion.button>
  );
}

function SummaryHeader({ meetings }: { meetings: Meeting[] }) {
  const total = meetings.length;
  const actions = meetings.reduce((s, m) => s + (m.extractedTasks?.length || 0), 0);
  const avgAttendees = total > 0 ? Math.round(meetings.reduce((s, m) => s + (m.attendees?.length || 0), 0) / total) : 0;
  
  return (
    <div className="grid gap-3 md:grid-cols-3">
      <Card className="rounded-2xl">
        <CardContent className="p-4 flex items-center justify-between">
          <div>
            <p className="text-xs text-muted-foreground mb-1">Meetings</p>
            <p className="text-2xl font-semibold tracking-tight">{total}</p>
          </div>
          <div className="h-10 w-10 rounded-xl grid place-content-center bg-primary/10 text-primary">
            <CalendarClock className="h-5 w-5" />
          </div>
        </CardContent>
      </Card>
      <Card className="rounded-2xl">
        <CardContent className="p-4 flex items-center justify-between">
          <div>
            <p className="text-xs text-muted-foreground mb-1">Total Actions</p>
            <p className="text-2xl font-semibold tracking-tight">{actions}</p>
          </div>
          <div className="h-10 w-10 rounded-xl grid place-content-center bg-emerald-500/10 text-emerald-600 dark:text-emerald-400">
            <ListTodo className="h-5 w-5" />
          </div>
        </CardContent>
      </Card>
       <Card className="rounded-2xl">
        <CardContent className="p-4 flex items-center justify-between">
          <div>
            <p className="text-xs text-muted-foreground mb-1">Avg. Attendees</p>
            <p className="text-2xl font-semibold tracking-tight">{avgAttendees}</p>
          </div>
          <div className="h-10 w-10 rounded-xl grid place-content-center bg-blue-500/10 text-blue-600 dark:text-blue-400">
            <Users className="h-5 w-5" />
          </div>
        </CardContent>
      </Card>
    </div>
  );
}

function TaskRow({ task }: { task: { id: string; title: string; owner: string; due: string; done: boolean; tag?: string } }) {
    return (
      <div className="flex items-center justify-between gap-3 rounded-xl border bg-card px-3 py-2">
        <div className="flex items-center gap-3">
          <Checkbox checked={task.done} readOnly />
          <div>
            <p className={`text-sm ${task.done ? "line-through text-muted-foreground" : ""}`}>{task.title}</p>
            <p className="text-xs text-muted-foreground">Owner <span className="text-foreground font-medium">{task.owner}</span> · Due {task.due}</p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          {task.tag && <Badge variant="secondary" className="rounded-full text-[11px]">{task.tag}</Badge>}
          <Button variant="ghost" size="icon" className="h-8 w-8"><MoreHorizontal className="h-4 w-4" /></Button>
        </div>
      </div>
    );
}
  
function PersonRow({ p }: { p: { name: string; role: string; email?: string; speakingPct?: number; sentiment?: number; avatar?: string } }) {
    return (
      <div className="flex items-center justify-between gap-3 rounded-xl border bg-card px-3 py-2">
        <div className="flex items-center gap-3 min-w-0">
          <Avatar className="h-8 w-8"><AvatarImage src={p.avatar} /><AvatarFallback>{p.name.slice(0, 2)}</AvatarFallback></Avatar>
          <div className="min-w-0">
            <p className="text-sm font-medium truncate">{p.name}</p>
            <p className="text-xs text-muted-foreground truncate">{p.role}{p.email ? ` · ${p.email}` : ""}</p>
          </div>
        </div>
        <div className="flex items-center gap-4">
          {typeof p.speakingPct === "number" && (
            <div className="hidden md:flex items-center gap-2 text-xs text-muted-foreground">
              <Mic2 className="h-4 w-4" />
              <span className="tabular-nums">{p.speakingPct}%</span>
            </div>
          )}
        </div>
      </div>
    );
}
  
function MomentRow({ m }: { m: { t: string; label: string; score: number } }) {
    return (
      <div className="flex items-center justify-between rounded-xl border bg-muted/30 px-3 py-2">
        <div className="flex items-center gap-2 text-sm"><Clock className="h-4 w-4" /><span className="tabular-nums">{m.t}</span>—{m.label}</div>
        <Badge variant="outline" className="rounded-full">{Math.round(m.score * 100)}%</Badge>
      </div>
    );
}

function TranscriptSection({ items }: { items: { speaker: string; ts: string; text: string }[] }) {
    const full = useMemo(() => buildTranscriptText(items), [items]);
    const download = () => {
      const blob = new Blob([full], { type: "text/plain;charset=utf-8" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url; a.download = "transcript.txt"; a.click();
      URL.revokeObjectURL(url);
    };
    return (
      <div className="space-y-3">
        <div className="flex items-center justify-between">
          <p className="text-sm text-muted-foreground">Auto-generated transcript segments</p>
          <div className="flex items-center gap-2">
            <Button variant="outline" size="sm" className="gap-1" onClick={download}><FileDown className="h-4 w-4"/>Download TXT</Button>
            <Button variant="outline" size="sm" className="gap-1"><Share2 className="h-4 w-4"/>Share</Button>
          </div>
        </div>
        <div className="space-y-2">
          {items.map((s, i) => (
            <div key={i} className="rounded-xl border bg-card p-3">
              <div className="mb-1 flex items-center gap-2 text-xs text-muted-foreground"><Clock className="h-3 w-3" />{s.ts} · <span className="font-medium text-foreground">{s.speaker}</span></div>
              <p className="text-sm leading-relaxed">{s.text}</p>
            </div>
          ))}
        </div>
      </div>
    );
}
  
function FilesSection({ files }: { files: { id: string; name: string; kind: string; size: string }[] }) {
    return (
      <div className="space-y-2">
        {files.map((f) => (
          <div key={f.id} className="flex items-center justify-between rounded-xl border bg-card px-3 py-2">
            <div className="flex items-center gap-2 text-sm"><FileText className="h-4 w-4"/><span className="font-medium">{f.name}</span><span className="text-muted-foreground">· {f.kind} · {f.size}</span></div>
            <div className="flex items-center gap-2">
              <Button variant="ghost" size="sm" className="h-8 gap-1"><Link2 className="h-4 w-4"/>Open</Button>
              <Button variant="ghost" size="sm" className="h-8 gap-1"><Download className="h-4 w-4"/>Download</Button>
            </div>
          </div>
        ))}
      </div>
    );
}

function MeetingDetailSheet({ meeting, onClose }: { meeting: Meeting | null; onClose: () => void }) {
    const f = meeting ? (flavorMap as any)[getFlavor(meeting.tags)] : null;
    const details = meeting; // In a real app, you'd fetch more details. Using existing for now.
    return (
      <Sheet open={!!meeting} onOpenChange={(open) => { if (!open) onClose(); }}>
        <SheetContent side="right" className="w-full sm:max-w-xl p-0">
          {meeting && details && (
            <div className="h-full grid grid-rows-[auto,1fr]">
              <div className="relative px-6 pt-6 pb-4 border-b">
                <div className={`absolute inset-x-0 -top-24 h-32 bg-gradient-to-r ${f?.gradient} opacity-25 blur-2xl`} />
                <SheetHeader>
                  <SheetTitle className="text-xl tracking-tight">{meeting.title}</SheetTitle>
                  <SheetDescription className="flex items-center gap-2 text-xs">
                    <FlavorBadge flavorKey={getFlavor(meeting.tags)} />
                    <span className="text-muted-foreground">{formatDistanceToNow(meeting.lastActivityAt.toDate(), { addSuffix: true })}</span>
                    <span>•</span>
                    <span className="text-muted-foreground flex items-center gap-1"><Users className="h-3 w-3"/>{meeting.attendees?.length || 0}</span>
                  </SheetDescription>
                </SheetHeader>
                <div className="mt-3 flex flex-wrap items-center gap-2">
                  {meeting.tags?.map((t, i) => (<Badge key={i} variant="secondary" className="rounded-full">{t}</Badge>))}
                </div>
                <div className="mt-3 flex items-center gap-2">
                  <Button size="sm" className="h-8 gap-1"><Brain className="h-4 w-4"/>Create Plan</Button>
                </div>
              </div>
              <ScrollArea className="h-full">
                <div className="px-6 py-4 space-y-6">
                  <Tabs defaultValue="summary" className="w-full">
                    <div className="flex items-center justify-between">
                      <TabsList>
                        <TabsTrigger value="summary">Summary</TabsTrigger>
                        <TabsTrigger value="tasks">Tasks</TabsTrigger>
                        <TabsTrigger value="attendees">Attendees</TabsTrigger>
                        <TabsTrigger value="transcript">Transcript</TabsTrigger>
                      </TabsList>
                    </div>
                    <TabsContent value="summary" className="space-y-4 pt-3">
                         <Card className="rounded-xl">
                            <CardHeader className="pb-2"><CardTitle className="text-sm">AI Summary</CardTitle></CardHeader>
                            <CardContent className="p-4 pt-0 text-sm">{meeting.summary || 'No summary available.'}</CardContent>
                        </Card>
                    </TabsContent>
                    <TabsContent value="tasks" className="space-y-2 pt-3">
                      {(details.extractedTasks || []).map((t, i) => (<TaskRow key={i} task={{id: t.id, title: t.title, owner: t.assignee?.name || 'Unassigned', due: t.dueAt ? format(new Date(t.dueAt as string), 'MMM d') : 'N/A', done: false }} />))}
                      <div className="pt-2 flex items-center gap-2">
                        <Input placeholder="New action item…" />
                        <Button>Add</Button>
                      </div>
                    </TabsContent>
                    <TabsContent value="attendees" className="space-y-2 pt-3">
                      {(details.attendees || []).map((p, i) => (<PersonRow key={i} p={{ name: p.name, role: p.title || 'Attendee' }} />))}
                    </TabsContent>
                    <TabsContent value="transcript" className="pt-3">
                        <Textarea readOnly value={meeting.originalTranscript} className="min-h-[300px] bg-muted/40"/>
                    </TabsContent>
                  </Tabs>
                </div>
              </ScrollArea>
            </div>
          )}
        </SheetContent>
      </Sheet>
    );
  }

export default function MeetingsPageContent() {
    const { meetings, isLoadingMeetingHistory, updateMeeting } = useMeetingHistory();
    const { createNewSession: createNewChatSession, setActiveSessionId } = useChatHistory();
    const { createNewPlanningSession, setActivePlanningSessionId } = usePlanningHistory();
    const [searchTerm, setSearchTerm] = useState('');
    const [currentDate, setCurrentDate] = useState(new Date());
    const router = useRouter();
    const [openId, setOpenId] = useState<string | null>(null);

    const filteredMeetings = useMemo(() => {
        if (!searchTerm) return meetings;
        return meetings.filter(
          (m) =>
            m.title.toLowerCase().includes(searchTerm.toLowerCase()) ||
            m.summary.toLowerCase().includes(searchTerm.toLowerCase()) ||
            m.tags?.some(t => t.toLowerCase().includes(searchTerm.toLowerCase()))
        );
      }, [meetings, searchTerm]);
    
      const handleStartChat = async (meeting: Meeting) => {
        if (meeting.chatSessionId) {
            setActiveSessionId(meeting.chatSessionId);
            router.push('/chat');
        } else {
            const newSession = await createNewChatSession({ 
                title: `Chat for "${meeting.title}"`,
                sourceMeetingId: meeting.id,
                initialTasks: meeting.extractedTasks,
                initialPeople: meeting.attendees,
            });
            if (newSession) {
                await updateMeeting(meeting.id, { chatSessionId: newSession.id });
                setActiveSessionId(newSession.id);
                router.push('/chat');
            }
        }
      };
    
      const handleStartPlan = async (meeting: Meeting) => {
        if (meeting.planningSessionId) {
            setActivePlanningSessionId(meeting.planningSessionId);
            router.push('/planning');
        } else {
            const newSession = await createNewPlanningSession(
                meeting.summary, 
                meeting.extractedTasks,
                `Plan from "${meeting.title}"`, 
                meeting.id
            );
            if (newSession) {
                await updateMeeting(meeting.id, { planningSessionId: newSession.id });
                setActivePlanningSessionId(newSession.id);
                router.push('/planning');
            }
        }
      };
  
  const weekRangeText = `${format(startOfWeek(currentDate, { weekStartsOn: 1 }), 'MMM d')} - ${format(endOfWeek(currentDate, { weekStartsOn: 1 }), 'MMM d, yyyy')}`;


  return (
    <div className="flex flex-col h-full bg-gradient-to-b from-background to-muted/30">
      <DashboardHeader pageTitle="">
        <div className="flex items-center gap-2 flex-grow">
            <div className="relative flex-1 min-w-[220px] max-w-sm">
                <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
                <Input placeholder="Search meetings, people, or tags…" className="pl-8 h-9" value={searchTerm} onChange={(e) => setSearchTerm(e.target.value)} />
            </div>
            <Button variant="outline" size="sm" className="h-9 gap-1"><Filter className="h-4 w-4"/>Filters</Button>
            <Button variant="outline" size="sm" className="h-9 gap-1"><Tag className="h-4 w-4"/>Tags</Button>
            <Button size="sm" className="h-9 gap-1"><ChevronDown className="h-4 w-4"/>Sort</Button>
        </div>
        <div className="flex items-center gap-1">
            <Button variant="outline" size="icon" className="h-9 w-9" onClick={() => {}}>
                <ChevronLeft size={16} />
            </Button>
            <Button variant="outline" className="h-9 px-3 text-xs" onClick={() => setCurrentDate(new Date())}>Today</Button>
            <Button variant="outline" size="icon" className="h-9 w-9" onClick={() => {}}>
                <ChevronRight size={16} />
            </Button>
             <span className="text-sm font-medium text-muted-foreground hidden lg:inline-block ml-4">{weekRangeText}</span>
        </div>
      </DashboardHeader>
      
      <div className="flex-grow overflow-auto">
        <div className="mx-auto w-full max-w-7xl px-4 md:px-8 py-6">
          
          <SummaryHeader meetings={meetings} />

          {isLoadingMeetingHistory ? (
              <div className="flex justify-center items-center h-64">
                  <Loader2 className="h-8 w-8 animate-spin text-primary" />
              </div>
          ) : (
            <div className="mt-6 grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4 md:gap-6" style={{ gridAutoRows: '1fr' }}>
              {filteredMeetings.map((m) => (
                <MeetingCard 
                    key={m.id} 
                    m={m} 
                    onOpen={() => setOpenId(m.id)}
                    onPlan={() => handleStartPlan(m)}
                    onChat={() => handleStartChat(m)}
                />
              ))}
               {filteredMeetings.length === 0 && (
                <div className="col-span-1 md:col-span-2 xl:col-span-3 text-center py-20">
                    <p className="text-muted-foreground">No meetings found for your current filters.</p>
                </div>
               )}
            </div>
          )}

          <div className="h-10" />
        </div>
      </div>
      <MeetingDetailSheet meeting={meetings.find(m => m.id === openId) || null} onClose={() => setOpenId(null)} />
    </div>
  );
}
