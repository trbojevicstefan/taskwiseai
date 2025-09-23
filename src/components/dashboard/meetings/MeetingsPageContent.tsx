// src/components/dashboard/meetings/MeetingsPageContent.tsx
"use client";

import React, { useMemo, useState } from "react";
import { motion } from "framer-motion";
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
  PlayCircle,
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
import DashboardHeader from "../DashboardHeader";


// ---------- Demo Data (now includes deep details) ----------
const meetings = [
  {
    id: "m1",
    title: "Sales Pipeline Sync",
    timeAgo: "26 minutes ago",
    duration: 38,
    attendees: 9,
    actions: 8,
    flavor: "sales",
    tags: ["Outbound", "Playbook", "Coaching"],
    sentiment: 0.78,
    owner: "Igor",
    avatars: ["/avatars/1.png", "/avatars/2.png", "/avatars/3.png"],
    spark: [12, 18, 14, 22, 20, 26, 25, 30],
  },
  {
    id: "m2",
    title: "Optimizing Sales Workflow",
    timeAgo: "40 minutes ago",
    duration: 45,
    attendees: 3,
    actions: 4,
    flavor: "ops",
    tags: ["Automation", "AI Initiatives"],
    sentiment: 0.72,
    owner: "Predrag",
    avatars: ["/avatars/4.png", "/avatars/5.png"],
    spark: [6, 8, 9, 7, 11, 10, 12, 14],
  },
  {
    id: "m3",
    title: "Analyze & Improve Data Pipeline",
    timeAgo: "about 1 hour ago",
    duration: 52,
    attendees: 3,
    actions: 3,
    flavor: "data",
    tags: ["ETL", "Quality", "Latency"],
    sentiment: 0.69,
    owner: "Duane",
    avatars: ["/avatars/6.png", "/avatars/7.png", "/avatars/8.png"],
    spark: [3, 5, 8, 13, 11, 12, 9, 15],
  },
  {
    id: "m4",
    title: "Optimize AI Agent Workflow",
    timeAgo: "about 1 hour ago",
    duration: 41,
    attendees: 3,
    actions: 3,
    flavor: "ai",
    tags: ["Suggestions", "Lead Gen"],
    sentiment: 0.81,
    owner: "Stefan",
    avatars: ["/avatars/9.png", "/avatars/10.png", "/avatars/11.png"],
    spark: [5, 11, 17, 20, 18, 22, 23, 27],
  },
  {
    id: "m5",
    title: "Meeting: Sales Ops Deep Dive",
    timeAgo: "about 1 hour ago",
    duration: 33,
    attendees: 4,
    actions: 5,
    flavor: "ops",
    tags: ["Integrations", "Ownership"],
    sentiment: 0.77,
    owner: "Anita",
    avatars: ["/avatars/12.png", "/avatars/13.png"],
    spark: [9, 8, 10, 12, 15, 13, 16, 14],
  },
  {
    id: "m6",
    title: "Client Weekly Review",
    timeAgo: "2 hours ago",
    duration: 55,
    attendees: 5,
    actions: 6,
    flavor: "client",
    tags: ["Account", "Roadmap", "Risks"],
    sentiment: 0.66,
    owner: "Maya",
    avatars: ["/avatars/14.png", "/avatars/15.png"],
    spark: [10, 14, 13, 18, 19, 16, 20, 22],
  },
  {
    id: "m7",
    title: "Product Discovery: Webready",
    timeAgo: "Today 10:10",
    duration: 47,
    attendees: 6,
    actions: 7,
    flavor: "product",
    tags: ["Design", "Pricing", "MVP"],
    sentiment: 0.83,
    owner: "Tina",
    avatars: ["/avatars/16.png"],
    spark: [2, 6, 8, 7, 12, 18, 21, 24],
  },
  {
    id: "m8",
    title: "Marketing x Sales Alignment",
    timeAgo: "Today 09:05",
    duration: 28,
    attendees: 5,
    actions: 3,
    flavor: "marketing",
    tags: ["Campaign", "Playbook"],
    sentiment: 0.71,
    owner: "Vlad",
    avatars: ["/avatars/18.png", "/avatars/19.png"],
    spark: [7, 5, 9, 6, 10, 12, 9, 8],
  },
  {
    id: "m9",
    title: "Enterprise Deal Review",
    timeAgo: "Yesterday 17:45",
    duration: 36,
    attendees: 3,
    actions: 5,
    flavor: "sales",
    tags: ["Negotiation", "Security"],
    sentiment: 0.58,
    owner: "Igor",
    avatars: ["/avatars/2.png"],
    spark: [15, 14, 13, 12, 16, 17, 18, 19],
  },
  {
    id: "m10",
    title: "Data Reliability Council",
    timeAgo: "Yesterday 15:20",
    duration: 60,
    attendees: 8,
    actions: 9,
    flavor: "data",
    tags: ["Incidents", "SLA"],
    sentiment: 0.64,
    owner: "Duane",
    avatars: ["/avatars/20.png"],
    spark: [3, 5, 4, 8, 10, 7, 9, 12],
  },
  {
    id: "m11",
    title: "AI Risk & Compliance",
    timeAgo: "Mon 13:00",
    duration: 42,
    attendees: 6,
    actions: 4,
    flavor: "ai",
    tags: ["Policy", "PII", "Audit"],
    sentiment: 0.62,
    owner: "Stefan",
    avatars: ["/avatars/1.png"],
    spark: [4, 7, 6, 11, 9, 13, 12, 15],
  },
  {
    id: "m12",
    title: "Support Insights: Trends",
    timeAgo: "Mon 09:30",
    duration: 31,
    attendees: 4,
    actions: 3,
    flavor: "support",
    tags: ["NPS", "Top Issues"],
    sentiment: 0.74,
    owner: "Maya",
    avatars: ["/avatars/3.png"],
    spark: [8, 9, 7, 10, 12, 14, 13, 12],
  },
];

const meetingDetails: Record<string, {
  agenda: string[];
  tasks: { id: string; title: string; owner: string; due: string; done: boolean; tag?: string }[];
  people: { name: string; role: string; email?: string; speakingPct?: number; sentiment?: number; avatar?: string }[];
  keyMoments: { t: string; label: string; score: number }[];
  transcript: { speaker: string; ts: string; text: string }[];
  files: { id: string; name: string; kind: string; size: string }[];
  recordingUrl?: string;
}> = {
  m1: {
    agenda: ["Open pipeline review", "Cold-calling tweaks", "Next-step assignments"],
    tasks: [
      { id: "t1", title: "Refresh ICP call script", owner: "Igor", due: "Fri", done: false, tag: "Playbook" },
      { id: "t2", title: "Export HubSpot no-shows", owner: "Maya", due: "Thu", done: true },
      { id: "t3", title: "Schedule enablement session", owner: "Anita", due: "Mon", done: false },
    ],
    people: [
      { name: "Igor", role: "Host", speakingPct: 34, sentiment: 0.81, avatar: "/avatars/1.png" },
      { name: "Predrag", role: "AE", speakingPct: 22, sentiment: 0.74, avatar: "/avatars/4.png" },
      { name: "Tina", role: "PMM", speakingPct: 14, sentiment: 0.77, avatar: "/avatars/16.png" },
    ],
    keyMoments: [
      { t: "03:12", label: "Objection: pricing", score: 0.84 },
      { t: "16:40", label: "Next steps committed", score: 0.91 },
      { t: "28:05", label: "Risk: competitor mention", score: 0.63 },
    ],
    transcript: [
      { speaker: "Igor", ts: "00:32", text: "Quick pipeline snapshot: top of funnel is improving..." },
      { speaker: "Predrag", ts: "05:11", text: "We tested a shorter opener; connect rate is up 12%." },
      { speaker: "Tina", ts: "18:03", text: "For collateral, we can ship a one-pager by Friday." },
    ],
    files: [
      { id: "f1", name: "sales-call-script-v4.docx", kind: "Doc", size: "112 KB" },
      { id: "f2", name: "pipeline-metrics-week42.csv", kind: "CSV", size: "84 KB" },
    ],
    recordingUrl: "https://example.com/recording/m1",
  },
  m2: {
    agenda: ["Workflow bottlenecks", "Data handoff", "Automation ideas"],
    tasks: [
      { id: "t4", title: "Map current lead flow", owner: "Predrag", due: "Wed", done: false },
      { id: "t5", title: "Draft Zapier alternatives", owner: "Stefan", due: "Fri", done: false, tag: "Automation" },
    ],
    people: [
      { name: "Predrag", role: "Owner", speakingPct: 48, sentiment: 0.72, avatar: "/avatars/5.png" },
      { name: "Stefan", role: "Ops", speakingPct: 31, sentiment: 0.75, avatar: "/avatars/1.png" },
    ],
    keyMoments: [
      { t: "09:17", label: "Bottleneck identified", score: 0.78 },
      { t: "22:44", label: "Automation candidate", score: 0.83 },
    ],
    transcript: [
      { speaker: "Predrag", ts: "01:01", text: "Hand-offs between SDR and AE are the slow point." },
      { speaker: "Stefan", ts: "21:30", text: "Let's auto-route based on intent tags." },
    ],
    files: [{ id: "f3", name: "workflow-swimlane-v2.png", kind: "Image", size: "780 KB" }],
    recordingUrl: "https://example.com/recording/m2",
  },
  m3: {
    agenda: ["ETL failures", "Latency targets"],
    tasks: [{ id: "t6", title: "Add retries to transform job", owner: "Duane", due: "Today", done: false }],
    people: [{ name: "Duane", role: "Data Lead", speakingPct: 62, sentiment: 0.66, avatar: "/avatars/20.png" }],
    keyMoments: [{ t: "11:07", label: "SLA breach discussed", score: 0.7 }],
    transcript: [{ speaker: "Duane", ts: "00:12", text: "Latency spikes correlate with source outages." }],
    files: [{ id: "f4", name: "etl-dashboard.pdf", kind: "PDF", size: "1.2 MB" }],
  },
  m4: {
    agenda: ["Lead gen agent", "Quality gates"],
    tasks: [
      { id: "t7", title: "Fine-tune prompt for SDR agent", owner: "Stefan", due: "Fri", done: false },
      { id: "t8", title: "Define rejection rules", owner: "Igor", due: "Thu", done: false },
    ],
    people: [{ name: "Stefan", role: "Owner", speakingPct: 44, sentiment: 0.81, avatar: "/avatars/1.png" }],
    keyMoments: [{ t: "14:03", label: "Demo feedback positive", score: 0.88 }],
    transcript: [{ speaker: "Stefan", ts: "05:19", text: "Agent is ready for a closed beta with 3 accounts." }],
    files: [{ id: "f5", name: "agent-architecture.drawio", kind: "Diagram", size: "68 KB" }],
  },
};

// ---------- Helpers ----------
const flavorMap: Record<string, { name: string; gradient: string; soft: string; icon: React.ReactNode }> = {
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

function FlavorBadge({ flavor }: { flavor: keyof typeof flavorMap }) {
  const f = flavorMap[flavor] ?? flavorMap["default"];
  return (
    <div className={`inline-flex items-center gap-2 rounded-full px-2.5 py-1 text-xs font-medium shadow-sm border border-border/60 ${f.soft}`}>
      <div className={`h-3 w-3 rounded-full bg-gradient-to-r ${f.gradient}`} />
      <span className="flex items-center gap-1 text-muted-foreground">{f.icon}{f.name}</span>
    </div>
  );
}

function Sentiment({ value }: { value: number }) {
  const pct = Math.round(value * 100);
  const label = pct >= 80 ? "Great" : pct >= 65 ? "Good" : pct >= 50 ? "Mixed" : "Risk";
  return (
    <div className="flex items-center gap-2">
      <div className="h-2 w-24 rounded-full bg-muted overflow-hidden">
        <div
          className={`h-full bg-gradient-to-r from-emerald-500 via-amber-500 to-rose-500`}
          style={{ width: `${pct}%` }}
        />
      </div>
      <span className="text-xs text-muted-foreground tabular-nums">{label} · {pct}%</span>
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

function AvatarGroup({ images, size = 7 }: { images: string[]; size?: number }) {
  return (
    <div className="flex -space-x-2">
      {images.slice(0, 5).map((src, i) => (
        <Avatar key={i} className={`h-${size} w-${size} ring-2 ring-background border border-border`}> 
          <AvatarImage src={src} alt="" />
          <AvatarFallback className="text-xs">U{i+1}</AvatarFallback>
        </Avatar>
      ))}
      {images.length > 5 && (
        <div className={`h-${size} w-${size} rounded-full bg-muted text-xs grid place-content-center ring-2 ring-background`}>+{images.length-5}</div>
      )}
    </div>
  );
}

// ---------- Utilities (for reuse + tests) ----------
export function buildTranscriptText(items: { speaker: string; ts: string; text: string }[]): string {
  return items.map((i) => `[${i.ts}] ${i.speaker}: ${i.text}`).join("\n");
}

function MeetingCard({ m, onOpen }: { m: (typeof meetings)[number]; onOpen: (id: string) => void }) {
  const f = flavorMap[m.flavor] ?? flavorMap["ops"];
  return (
    <motion.button onClick={() => onOpen(m.id)} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.25 }} className="text-left h-full">
      <Card className="group relative overflow-hidden rounded-2xl border-border/60 shadow-sm hover:shadow-md transition-shadow h-full flex flex-col">
        <div className={`absolute inset-x-0 -top-16 h-36 bg-gradient-to-r ${f.gradient} opacity-20 blur-2xl`} />
        <CardHeader className="relative pb-3">
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              <CardTitle className="text-base font-semibold tracking-[-0.01em] line-clamp-2">{m.title}</CardTitle>
              <div className="mt-2 flex flex-wrap items-center gap-2">
                <FlavorBadge flavor={m.flavor as any} />
                {m.tags.map((t, i) => (
                  <Badge key={i} variant="secondary" className="rounded-full px-2.5 py-1 text-[11px]">{t}</Badge>
                ))}
              </div>
            </div>
            <div className="text-right shrink-0">
              <p className="text-[11px] text-muted-foreground">{m.timeAgo}</p>
              <div className="mt-2 flex items-center justify-end gap-2">
                <Button size="sm" variant="outline" className="h-8 gap-1" onClick={(e) => { e.stopPropagation(); }}><Brain className="h-4 w-4"/>Plan</Button>
                <Button size="sm" className="h-8 gap-1" onClick={(e) => { e.stopPropagation(); }}><MessageSquareText className="h-4 w-4"/>Chat</Button>
              </div>
            </div>
          </div>
        </CardHeader>
        <CardContent className="relative flex-grow flex flex-col">
          <div className="grid grid-cols-5 gap-4 items-center">
            <div className="col-span-3">
              <div className="text-xs text-muted-foreground mb-1">Activity</div>
              <div className="text-foreground/70"><Sparkline data={m.spark} /></div>
            </div>
            <div className="col-span-2 flex flex-col gap-3">
              <Stat icon={<Users className="h-4 w-4" />} label="attendees" value={m.attendees} />
              <Stat icon={<Clock className="h-4 w-4" />} label="min" value={m.duration} />
              <Stat icon={<ListTodo className="h-4 w-4" />} label="actions" value={m.actions} />
            </div>
          </div>
          <Separator className="my-4" />
          <div className="flex flex-wrap items-center justify-between gap-3 mt-auto">
            <div className="flex items-center gap-4">
              <div className="flex items-center gap-2">
                <AvatarGroup images={m.avatars} />
                <span className="text-xs text-muted-foreground">Owner <span className="font-medium text-foreground">{m.owner}</span></span>
              </div>
              <div className="hidden md:flex items-center gap-2">
                <CalendarClock className="h-4 w-4 text-muted-foreground"/>
                <span className="text-xs text-muted-foreground">Follow-up in 2d</span>
              </div>
            </div>
            <div className="flex items-center gap-4">
              <Sentiment value={m.sentiment} />
              <Button variant="ghost" size="sm" className="h-8 gap-1" onClick={(e) => { e.stopPropagation(); onOpen(m.id); }}><ClipboardCheck className="h-4 w-4"/>Open</Button>
              <Button variant="ghost" size="sm" className="h-8 gap-1" onClick={(e) => { e.stopPropagation(); }}><FileText className="h-4 w-4" />Notes</Button>
            </div>
          </div>
        </CardContent>
      </Card>
    </motion.button>
  );
}

function SummaryHeader() {
  const total = meetings.length;
  const actions = meetings.reduce((s, m) => s + m.actions, 0);
  const avgSent = Math.round((meetings.reduce((s, m) => s + m.sentiment, 0) / total) * 100);
  return (
    <div className="grid gap-3 md:grid-cols-3">
      <Card className="rounded-2xl"><CardContent className="p-4 flex items-center justify-between"><div><p className="text-xs text-muted-foreground mb-1">Meetings</p><p className="text-2xl font-semibold tracking-tight">{total}</p></div><div className="h-10 w-10 rounded-xl grid place-content-center bg-primary/10 text-primary"><CalendarClock className="h-5 w-5" /></div></CardContent></Card>
      <Card className="rounded-2xl"><CardContent className="p-4 flex items-center justify-between"><div><p className="text-xs text-muted-foreground mb-1">Open Actions</p><p className="text-2xl font-semibold tracking-tight">{actions}</p></div><div className="h-10 w-10 rounded-xl grid place-content-center bg-emerald-500/10 text-emerald-600 dark:text-emerald-400"><ListTodo className="h-5 w-5" /></div></CardContent></Card>
      <Card className="rounded-2xl"><CardContent className="p-4 flex items-center justify-between"><div><p className="text-xs text-muted-foreground mb-1">Avg Sentiment</p><p className="text-2xl font-semibold tracking-tight">{avgSent}%</p></div><div className="h-10 w-10 rounded-xl grid place-content-center bg-gradient-to-br from-emerald-500/15 via-amber-500/15 to-rose-500/15 text-foreground"><CheckCircle2 className="h-5 w-5" /></div></CardContent></Card>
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
          {typeof p.sentiment === "number" && (
            <div className="w-24">
              <Progress value={Math.round((p.sentiment ?? 0) * 100)} />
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

function MeetingDetailSheet({ id, onClose }: { id: string | null; onClose: () => void }) {
    const meeting = useMemo(() => meetings.find((m) => m.id === id) || null, [id]);
    const details = id ? meetingDetails[id] : null;
    const f = meeting ? (flavorMap as any)[meeting.flavor] : null;
    return (
      <Sheet open={!!id} onOpenChange={(open) => { if (!open) onClose(); }}>
        <SheetContent side="right" className="w-full sm:max-w-xl p-0">
          {meeting && details && (
            <div className="h-full grid grid-rows-[auto,1fr]">
              <div className="relative px-6 pt-6 pb-4 border-b">
                <div className={`absolute inset-x-0 -top-24 h-32 bg-gradient-to-r ${f.gradient} opacity-25 blur-2xl`} />
                <SheetHeader>
                  <SheetTitle className="text-xl tracking-tight">{meeting.title}</SheetTitle>
                  <SheetDescription asChild>
                    <div className="flex items-center gap-2 text-xs">
                        <FlavorBadge flavor={meeting.flavor as any} />
                        <span className="text-muted-foreground">{meeting.timeAgo}</span>
                        <span>•</span>
                        <span className="text-muted-foreground">{meeting.duration} min</span>
                        <span>•</span>
                        <span className="text-muted-foreground flex items-center gap-1"><Users className="h-3 w-3"/>{meeting.attendees}</span>
                    </div>
                  </SheetDescription>
                </SheetHeader>
                <div className="mt-3 flex flex-wrap items-center gap-2">
                  {meeting.tags.map((t, i) => (<Badge key={i} variant="secondary" className="rounded-full">{t}</Badge>))}
                </div>
                <div className="mt-3 flex items-center gap-2">
                  <Button size="sm" className="h-8 gap-1"><PlayCircle className="h-4 w-4"/>Play Recording</Button>
                  <Button size="sm" variant="outline" className="h-8 gap-1"><Sparkles className="h-4 w-4"/>Create Plan</Button>
                </div>
              </div>
              <ScrollArea className="h-full">
                <div className="px-6 py-4 space-y-6">
                  {/* Overview strip */}
                  <div className="grid grid-cols-3 gap-3">
                    <Card className="rounded-xl"><CardContent className="p-3"><Stat icon={<ListTodo className="h-4 w-4"/>} label="actions" value={meeting.actions}/></CardContent></Card>
                    <Card className="rounded-xl"><CardContent className="p-3 flex items-center justify-between"><span className="text-sm text-muted-foreground">Sentiment</span><Sentiment value={meeting.sentiment}/></CardContent></Card>
                    <Card className="rounded-xl"><CardContent className="p-3 flex items-center justify-between"><span className="text-sm text-muted-foreground">Owner</span><div className="flex items-center gap-2"><Avatar className="h-6 w-6"><AvatarImage src={meeting.avatars[0]} /></Avatar><span className="text-sm">{meeting.owner}</span></div></CardContent></Card>
                  </div>

                  <Tabs defaultValue="summary" className="w-full">
                    <div className="flex items-center justify-between">
                      <TabsList>
                        <TabsTrigger value="summary">Summary</TabsTrigger>
                        <TabsTrigger value="tasks">Tasks</TabsTrigger>
                        <TabsTrigger value="attendees">Attendees</TabsTrigger>
                        <TabsTrigger value="transcript">Transcript</TabsTrigger>
                        <TabsTrigger value="files">Files</TabsTrigger>
                      </TabsList>
                    </div>

                    <TabsContent value="summary" className="space-y-4 pt-3">
                      <div className="grid md:grid-cols-2 gap-4">
                        <Card className="rounded-xl"><CardHeader className="pb-2"><CardTitle className="text-sm">Agenda</CardTitle></CardHeader><CardContent className="p-4 pt-0"><ul className="space-y-2 list-disc pl-4 text-sm text-foreground/90">{details.agenda.map((a, i) => (<li key={i}>{a}</li>))}</ul></CardContent></Card>
                        <Card className="rounded-xl"><CardHeader className="pb-2"><CardTitle className="text-sm">Key Moments</CardTitle></CardHeader><CardContent className="space-y-2 p-4 pt-0">{details.keyMoments.map((k, i) => (<MomentRow key={i} m={k} />))}</CardContent></Card>
                      </div>
                      <Card className="rounded-xl"><CardHeader className="pb-2"><CardTitle className="text-sm">Notes</CardTitle></CardHeader><CardContent className="p-4 pt-0"><Textarea placeholder="Add quick notes…" className="min-h-[100px]" /><div className="mt-3 flex items-center gap-2"><Button size="sm" className="h-8">Save Note</Button><Button size="sm" variant="outline" className="h-8">Convert to Task</Button></div></CardContent></Card>
                    </TabsContent>
                    
                    <TabsContent value="tasks" className="space-y-2 pt-3">
                      {details.tasks.map((t) => (<TaskRow key={t.id} task={t} />))}
                      <div className="pt-2 flex items-center gap-2"><Input placeholder="New action item…" /><Button>Add</Button></div>
                    </TabsContent>
                    
                    <TabsContent value="attendees" className="space-y-2 pt-3">{details.people.map((p, i) => (<PersonRow key={i} p={p} />))}</TabsContent>
                    <TabsContent value="transcript" className="pt-3"><TranscriptSection items={details.transcript} /></TabsContent>
                    <TabsContent value="files" className="pt-3"><FilesSection files={details.files} /></TabsContent>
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
  const [openId, setOpenId] = useState<string | null>(null);
  const [currentDate, setCurrentDate] = useState(new Date());

  // This would be replaced with actual data fetching and filtering logic
  const [searchTerm, setSearchTerm] = useState("");
  const filteredMeetings = useMemo(() => {
    return meetings.filter(
      (m) =>
        m.title.toLowerCase().includes(searchTerm.toLowerCase()) ||
        m.tags.some((t) => t.toLowerCase().includes(searchTerm.toLowerCase()))
    );
  }, [searchTerm]);
  
  return (
    <div className="flex flex-col h-full bg-gradient-to-b from-background to-muted/30">
      <DashboardHeader pageIcon={Users} pageTitle="Meetings">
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
            <Button variant="outline" size="icon" className="h-9 w-9" onClick={() => {}}><ChevronLeft size={16} /></Button>
            <Button variant="outline" className="h-9 px-3 text-xs" onClick={() => setCurrentDate(new Date())}>Today</Button>
            <Button variant="outline" size="icon" className="h-9 w-9" onClick={() => {}}><ChevronRight size={16} /></Button>
        </div>
      </DashboardHeader>
      
      <div className="flex-grow overflow-auto">
        <div className="mx-auto w-full max-w-7xl px-4 md:px-8 py-6">
          <SummaryHeader />
          <div className="mt-6 grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4 md:gap-6" style={{ gridAutoRows: '1fr' }}>
            {filteredMeetings.map((m) => (
              <MeetingCard key={m.id} m={m} onOpen={(id) => setOpenId(id)} />
            ))}
          </div>
          <div className="h-10" />
        </div>
      </div>
      <MeetingDetailSheet id={openId} onClose={() => setOpenId(null)} />
    </div>
  );
}