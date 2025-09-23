// src/components/dashboard/meetings/MeetingsPageContent.tsx
"use client";

import React, { useState, useMemo } from "react";
import { useRouter } from "next/navigation";
import { motion } from "framer-motion";
import { useMeetingHistory } from "@/contexts/MeetingHistoryContext";
import { useChatHistory } from "@/contexts/ChatHistoryContext";
import { usePlanningHistory } from "@/contexts/PlanningHistoryContext";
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
  Loader2,
} from "lucide-react";
import {
  AreaChart,
  Area,
  ResponsiveContainer,
  Tooltip as RechartsTooltip,
} from "recharts";
import { formatDistanceToNow } from "date-fns";
import type { Meeting } from "@/types/chat";
import DashboardHeader from "../DashboardHeader";

// ---------- Helpers ----------
const flavorMap: Record<
  string,
  { name: string; gradient: string; soft: string; icon: React.ReactNode }
> = {
  sales: {
    name: "Sales",
    gradient: "from-rose-500 via-orange-500 to-yellow-500",
    soft: "bg-rose-100/40 dark:bg-rose-950/30",
    icon: <TrendingUp className="h-4 w-4" />,
  },
  ai: {
    name: "AI",
    gradient: "from-indigo-500 via-violet-500 to-fuchsia-500",
    soft: "bg-fuchsia-100/40 dark:bg-fuchsia-950/30",
    icon: <Brain className="h-4 w-4" />,
  },
  ops: {
    name: "Ops",
    gradient: "from-cyan-500 via-teal-500 to-emerald-500",
    soft: "bg-emerald-100/40 dark:bg-emerald-950/30",
    icon: <ClipboardCheck className="h-4 w-4" />,
  },
  data: {
    name: "Data",
    gradient: "from-sky-500 via-blue-500 to-indigo-500",
    soft: "bg-sky-100/40 dark:bg-sky-950/30",
    icon: <FileText className="h-4 w-4" />,
  },
  product: {
    name: "Product",
    gradient: "from-amber-500 via-pink-500 to-purple-500",
    soft: "bg-amber-100/40 dark:bg-amber-950/30",
    icon: <Sparkles className="h-4 w-4" />,
  },
  marketing: {
    name: "Mktg",
    gradient: "from-lime-500 via-emerald-500 to-teal-500",
    soft: "bg-lime-100/40 dark:bg-lime-950/30",
    icon: <Tag className="h-4 w-4" />,
  },
  client: {
    name: "Client",
    gradient: "from-blue-500 via-cyan-500 to-sky-500",
    soft: "bg-blue-100/40 dark:bg-blue-950/30",
    icon: <Users className="h-4 w-4" />,
  },
  support: {
    name: "Support",
    gradient: "from-slate-500 via-zinc-500 to-neutral-500",
    soft: "bg-slate-100/40 dark:bg-slate-900/30",
    icon: <MessageSquareText className="h-4 w-4" />,
  },
  default: {
    name: "General",
    gradient: "from-gray-500 to-gray-600",
    soft: "bg-gray-100/40 dark:bg-gray-900/30",
    icon: <MessageSquareText className="h-4 w-4" />,
  }
};

const getFlavor = (tags: string[] = []): string => {
  if (tags.some(t => t.toLowerCase().includes('sales'))) return 'sales';
  if (tags.some(t => t.toLowerCase().includes('ai'))) return 'ai';
  if (tags.some(t => t.toLowerCase().includes('ops'))) return 'ops';
  if (tags.some(t => t.toLowerCase().includes('data'))) return 'data';
  if (tags.some(t => t.toLowerCase().includes('product'))) return 'product';
  if (tags.some(t => t.toLowerCase().includes('marketing'))) return 'marketing';
  if (tags.some(t => t.toLowerCase().includes('client'))) return 'client';
  if (tags.some(t => t.toLowerCase().includes('support'))) return 'support';
  return 'default';
};

const getInitials = (name: string) => name.split(' ').map(n => n[0]).join('').toUpperCase().substring(0, 2);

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
        <div className={`h-${size} w-${size} rounded-full bg-muted text-xs grid place-content-center ring-2 ring-background`}>+{attendees.length-5}</div>
      )}
    </div>
  );
}

function MeetingCard({ m, onPlan, onChat, onNavigate }: { m: Meeting, onPlan: () => void, onChat: () => void, onNavigate: () => void }) {
  const flavor = getFlavor(m.tags);
  const f = flavorMap[flavor] ?? flavorMap["default"];

  // Placeholder for sparkline
  const sparkData = useMemo(() => Array.from({ length: 8 }, () => Math.floor(Math.random() * 30)), []);

  return (
    <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.25 }}>
      <Card className="group relative overflow-hidden rounded-2xl border-border/60 shadow-sm hover:shadow-md transition-shadow">
        <div className={`absolute inset-x-0 -top-16 h-36 bg-gradient-to-r ${f.gradient} opacity-20 blur-2xl`} />
        <CardHeader className="relative pb-3 cursor-pointer" onClick={onNavigate}>
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              <CardTitle className="text-base font-semibold tracking-[-0.01em] line-clamp-2">
                {m.title}
              </CardTitle>
              <div className="mt-2 flex flex-wrap items-center gap-2">
                <FlavorBadge flavorKey={flavor} />
                {m.tags?.map((t, i) => (
                  <Badge key={i} variant="secondary" className="rounded-full px-2.5 py-1 text-[11px]">
                    {t}
                  </Badge>
                ))}
              </div>
            </div>
            <div className="text-right shrink-0">
              <p className="text-[11px] text-muted-foreground">
                {m.lastActivityAt ? formatDistanceToNow(m.lastActivityAt.toDate(), { addSuffix: true }) : 'Just now'}
              </p>
            </div>
          </div>
        </CardHeader>
        <CardContent className="relative">
          <div className="grid grid-cols-5 gap-4 items-center">
            <div className="col-span-3">
              <div className="text-xs text-muted-foreground mb-1">Activity</div>
              <div className="text-foreground/70">
                <Sparkline data={sparkData} />
              </div>
            </div>
            <div className="col-span-2 flex flex-col gap-3">
              <Stat icon={<Users className="h-4 w-4" />} label="attendees" value={m.attendees?.length || 0} />
              <Stat icon={<ListTodo className="h-4 w-4" />} label="actions" value={m.extractedTasks?.length || 0} />
            </div>
          </div>

          <Separator className="my-4" />

          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-4">
              <div className="flex items-center gap-2">
                <AvatarGroup attendees={m.attendees || []} />
              </div>
            </div>
            <div className="flex items-center gap-2">
              <Button variant="ghost" size="sm" className="h-8 gap-1" onClick={onChat}>
                <MessageSquareText className="h-4 w-4"/>Notes
              </Button>
              <Button variant="outline" size="sm" className="h-8 gap-1" onClick={onNavigate}>Details</Button>
              <Button size="sm" className="h-8 gap-1" onClick={onPlan}>
                <Brain className="h-4 w-4"/>Plan
              </Button>
            </div>
          </div>
        </CardContent>
      </Card>
    </motion.div>
  );
}

function Toolbar({ searchTerm, setSearchTerm }: { searchTerm: string, setSearchTerm: (term: string) => void }) {
  return (
    <div className="sticky top-0 z-10 -mx-4 md:mx-0 backdrop-blur supports-[backdrop-filter]:bg-background/70 bg-background/95 border-b">
      <div className="px-4 md:px-0 py-3 flex flex-wrap items-center gap-3">
        <div className="relative flex-1 min-w-[220px]">
          <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
          <Input placeholder="Search meetings, people, or tags…" className="pl-8" value={searchTerm} onChange={(e) => setSearchTerm(e.target.value)} />
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Button variant="outline" size="sm" className="h-8 gap-1"><Filter className="h-4 w-4"/>Filters</Button>
          <Button variant="outline" size="sm" className="h-8 gap-1"><Tag className="h-4 w-4"/>Tags</Button>
          <Button variant="outline" size="sm" className="h-8 gap-1"><Users className="h-4 w-4"/>Participants</Button>
          <Button size="sm" className="h-8 gap-1"><ChevronDown className="h-4 w-4"/>Sort</Button>
        </div>
      </div>
    </div>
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

export default function MeetingsPageContent() {
  const { meetings, isLoadingMeetingHistory, updateMeeting } = useMeetingHistory();
  const { createNewSession: createNewChatSession, setActiveSessionId } = useChatHistory();
  const { createNewPlanningSession, setActivePlanningSessionId } = usePlanningHistory();
  const [searchTerm, setSearchTerm] = useState('');
  const router = useRouter();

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
  
  const handleNavigateToDetails = (meetingId: string) => {
    router.push(`/meetings/${meetingId}`);
  };

  return (
    <div className="flex flex-col h-full bg-gradient-to-b from-background to-muted/30">
      <DashboardHeader isSidebarCollapsible={false} pageTitle="">
        <div />
      </DashboardHeader>
      
      <div className="flex-grow overflow-auto">
        <div className="mx-auto w-full max-w-7xl px-4 md:px-8 py-6">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h1 className="text-2xl md:text-3xl font-semibold tracking-tight">Meetings</h1>
              <p className="text-sm text-muted-foreground">Your command center for every conversation — summarized, searchable, and actionable.</p>
            </div>
            <div className="hidden md:flex items-center gap-2">
              <Button variant="outline" className="gap-1"><CalendarClock className="h-4 w-4"/>Today</Button>
              <Button className="gap-1"><Sparkles className="h-4 w-4"/>Create Plan</Button>
            </div>
          </div>

          <SummaryHeader meetings={meetings} />
          <div className="mt-4" />
          <Toolbar searchTerm={searchTerm} setSearchTerm={setSearchTerm} />

          {isLoadingMeetingHistory ? (
              <div className="flex justify-center items-center h-64">
                  <Loader2 className="h-8 w-8 animate-spin text-primary" />
              </div>
          ) : (
            <div className="mt-6 grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4 md:gap-6">
              {filteredMeetings.map((m) => (
                <MeetingCard 
                    key={m.id} 
                    m={m} 
                    onPlan={() => handleStartPlan(m)}
                    onChat={() => handleStartChat(m)}
                    onNavigate={() => handleNavigateToDetails(m.id)}
                />
              ))}
            </div>
          )}

          <div className="h-10" />
        </div>
      </div>
    </div>
  );
}
