import { useMemo, type ReactNode } from "react";
import { useQuery } from "@tanstack/react-query";
import { createFileRoute, Link, type LinkProps } from "@tanstack/react-router";
import {
  AlertTriangle,
  Award,
  FileText,
  HelpCircle,
  Image as ImageIcon,
  Inbox,
  Map as MapIcon,
  Newspaper,
  Pencil,
  Plus,
  Settings,
  ShieldCheck,
  Upload,
  Users,
  type LucideIcon,
} from "lucide-react";
import { CartesianGrid, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";

import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { AdminPageHeader } from "@/components/admin/page-header";
import { StatusBadge } from "@/components/admin/status-badge";
import { useAuth } from "@/lib/cms/auth";
import { supabase } from "@/lib/supabase/client";

export const Route = createFileRoute("/admin/")({
  head: () => ({ meta: [{ title: "Dashboard | ESSL Admin" }, { name: "robots", content: "noindex,nofollow" }] }),
  component: Dashboard,
});

/* ------------------------------------------------------------------ */
/* data                                                                */
/* ------------------------------------------------------------------ */

interface EnquirySummary {
  id: string;
  name: string;
  kind: string;
  service: string | null;
  status: string;
  created_at: string;
}
interface ActivityItem {
  id: string;
  actor_email: string | null;
  action: string;
  entity: string;
  summary: string | null;
  created_at: string;
}

const DAYS = 30;

async function countRows(table: string, eq?: [string, string | boolean]): Promise<number> {
  let q = supabase.from(table).select("*", { count: "exact", head: true });
  if (eq) q = q.eq(eq[0], eq[1]);
  const { count, error } = await q;
  if (error) throw new Error(error.message);
  return count ?? 0;
}

const dayKey = (d: Date) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;

function useDashboardData(isSuperAdmin: boolean) {
  const newEnquiries = useQuery({ queryKey: ["dash", "enq-new"], queryFn: () => countRows("enquiries", ["status", "new"]) });
  const published = useQuery({ queryKey: ["dash", "news-pub"], queryFn: () => countRows("news_posts", ["status", "published"]) });
  const drafts = useQuery({ queryKey: ["dash", "news-draft"], queryFn: () => countRows("news_posts", ["status", "draft"]) });
  const services = useQuery({ queryKey: ["dash", "services"], queryFn: () => countRows("services") });
  const media = useQuery({ queryKey: ["dash", "media"], queryFn: () => countRows("media") });

  const series = useQuery({
    queryKey: ["dash", "enq-series"],
    queryFn: async () => {
      const start = new Date();
      start.setHours(0, 0, 0, 0);
      start.setDate(start.getDate() - (DAYS - 1));
      const { data, error } = await supabase
        .from("enquiries")
        .select("created_at")
        .gte("created_at", start.toISOString())
        .order("created_at", { ascending: true })
        .limit(5000);
      if (error) throw new Error(error.message);
      const counts = new Map<string, number>();
      for (const r of (data ?? []) as { created_at: string }[]) {
        const k = dayKey(new Date(r.created_at));
        counts.set(k, (counts.get(k) ?? 0) + 1);
      }
      return Array.from({ length: DAYS }, (_, i) => {
        const d = new Date(start);
        d.setDate(start.getDate() + i);
        return {
          date: d.toLocaleDateString("en-GB", { day: "numeric", month: "short" }),
          enquiries: counts.get(dayKey(d)) ?? 0,
        };
      });
    },
  });

  const recent = useQuery({
    queryKey: ["dash", "enq-recent"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("enquiries")
        .select("id,name,kind,service,status,created_at")
        .order("created_at", { ascending: false })
        .limit(5);
      if (error) throw new Error(error.message);
      return (data ?? []) as EnquirySummary[];
    },
  });

  const activeUsers = useQuery({
    queryKey: ["dash", "users-active"],
    queryFn: () => countRows("profiles", ["is_active", true]),
    enabled: isSuperAdmin,
  });
  const activity = useQuery({
    queryKey: ["dash", "activity"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("activity_logs")
        .select("id,actor_email,action,entity,summary,created_at")
        .order("created_at", { ascending: false })
        .limit(5);
      if (error) throw new Error(error.message);
      return (data ?? []) as ActivityItem[];
    },
    enabled: isSuperAdmin,
  });

  return { newEnquiries, published, drafts, services, media, series, recent, activeUsers, activity };
}

/* ------------------------------------------------------------------ */
/* small UI pieces                                                     */
/* ------------------------------------------------------------------ */

function StatCard({
  icon: Icon,
  label,
  value,
  sub,
  loading,
  error,
  to,
  tone = "navy",
}: {
  icon: LucideIcon;
  label: string;
  value: ReactNode;
  sub?: ReactNode;
  loading: boolean;
  error: boolean;
  to: LinkProps["to"];
  tone?: "navy" | "cyan";
}) {
  return (
    <Link
      to={to}
      className="group flex items-start gap-4 rounded-xl border border-slate-200 bg-white p-5 shadow-sm transition hover:border-cyan-400 hover:shadow focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-500"
    >
      <span
        className={
          tone === "cyan"
            ? "flex h-11 w-11 shrink-0 items-center justify-center rounded-lg bg-cyan-50 text-cyan-600"
            : "flex h-11 w-11 shrink-0 items-center justify-center rounded-lg bg-slate-100 text-[#101b3d]"
        }
      >
        <Icon className="h-5 w-5" />
      </span>
      <span className="min-w-0">
        <span className="block text-sm text-slate-500">{label}</span>
        {loading ? (
          <Skeleton className="mt-1 h-7 w-16" />
        ) : error ? (
          <span className="mt-1 block text-sm text-red-600">Unavailable</span>
        ) : (
          <span className="block text-2xl font-semibold text-[#101b3d]">{value}</span>
        )}
        {sub && !loading && !error && <span className="mt-0.5 block text-xs text-slate-500">{sub}</span>}
      </span>
    </Link>
  );
}

function Panel({ title, action, children }: { title: string; action?: ReactNode; children: ReactNode }) {
  return (
    <section className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
      <div className="mb-4 flex items-center justify-between gap-3">
        <h2 className="text-base font-semibold text-slate-900">{title}</h2>
        {action}
      </div>
      {children}
    </section>
  );
}

function InlineError({ message, onRetry }: { message: string; onRetry: () => void }) {
  return (
    <Alert variant="destructive">
      <AlertTriangle className="h-4 w-4" />
      <AlertTitle>Could not load</AlertTitle>
      <AlertDescription className="flex flex-wrap items-center gap-3">
        {message}
        <Button size="sm" variant="outline" onClick={onRetry}>
          Try again
        </Button>
      </AlertDescription>
    </Alert>
  );
}

const when = (iso: string) =>
  new Date(iso).toLocaleString("en-GB", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });

/* ------------------------------------------------------------------ */
/* page                                                                */
/* ------------------------------------------------------------------ */

function Dashboard() {
  const { user, profile, isSuperAdmin } = useAuth();
  const d = useDashboardData(isSuperAdmin);

  const hour = new Date().getHours();
  const greeting = hour < 12 ? "Good morning" : hour < 18 ? "Good afternoon" : "Good evening";
  const firstName = (profile?.full_name || "").trim().split(/\s+/)[0] || profile?.email || user?.email || "there";

  const total30 = useMemo(() => (d.series.data ?? []).reduce((sum, p) => sum + p.enquiries, 0), [d.series.data]);

  const quickLinks: { label: string; icon: LucideIcon; link: LinkProps }[] = [
    { label: "Write a news post", icon: Plus, link: { to: "/admin/news/$id", params: { id: "new" } } },
    { label: "Edit homepage", icon: Pencil, link: { to: "/admin/pages/$slug", params: { slug: "home" } } },
    { label: "Upload images", icon: Upload, link: { to: "/admin/media" } },
    { label: "Edit services", icon: ShieldCheck, link: { to: "/admin/services" } },
    { label: "Manage FAQs", icon: HelpCircle, link: { to: "/admin/faqs" } },
    { label: "Accreditations", icon: Award, link: { to: "/admin/accreditations" } },
    ...(isSuperAdmin
      ? [
          { label: "Coverage areas", icon: MapIcon, link: { to: "/admin/coverage" } as LinkProps },
          { label: "Website settings", icon: Settings, link: { to: "/admin/settings" } as LinkProps },
        ]
      : []),
  ];
  const quickCls =
    "flex items-center gap-2 rounded-lg border border-slate-200 bg-white px-3 py-2.5 text-sm font-medium text-slate-700 transition hover:border-cyan-400 hover:text-[#101b3d] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-500";

  return (
    <div className="space-y-6">
      <AdminPageHeader
        title={`${greeting}, ${firstName}`}
        description="Here is what is happening on the ESSL website."
      />

      {/* Stat cards */}
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          icon={Inbox}
          tone="cyan"
          label="New enquiries"
          value={d.newEnquiries.data}
          sub={`${total30} in the last ${DAYS} days`}
          loading={d.newEnquiries.isLoading}
          error={d.newEnquiries.isError}
          to="/admin/enquiries"
        />
        <StatCard
          icon={Newspaper}
          label="News posts"
          value={`${d.published.data ?? 0} published`}
          sub={`${d.drafts.data ?? 0} in draft`}
          loading={d.published.isLoading || d.drafts.isLoading}
          error={d.published.isError || d.drafts.isError}
          to="/admin/news"
        />
        <StatCard
          icon={ShieldCheck}
          label="Services"
          value={d.services.data}
          loading={d.services.isLoading}
          error={d.services.isError}
          to="/admin/services"
        />
        <StatCard
          icon={ImageIcon}
          label="Media files"
          value={d.media.data}
          loading={d.media.isLoading}
          error={d.media.isError}
          to="/admin/media"
        />
      </div>

      <div className="grid gap-6 lg:grid-cols-3">
        {/* Chart */}
        <div className="lg:col-span-2">
          <Panel title={`Enquiries, last ${DAYS} days`}>
            {d.series.isError ? (
              <InlineError message={(d.series.error as Error).message} onRetry={() => d.series.refetch()} />
            ) : d.series.isLoading ? (
              <Skeleton className="h-64 w-full" />
            ) : total30 === 0 ? (
              <div className="flex h-64 flex-col items-center justify-center rounded-lg border border-dashed border-slate-300 text-center">
                <p className="text-sm font-medium text-slate-700">No enquiries in the last {DAYS} days</p>
                <p className="mt-1 text-xs text-slate-500">New enquiries from the website will appear here.</p>
              </div>
            ) : (
              <div className="h-64 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <LineChart data={d.series.data} margin={{ top: 8, right: 12, bottom: 0, left: -20 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
                    <XAxis dataKey="date" tick={{ fontSize: 11, fill: "#64748b" }} interval={4} tickLine={false} axisLine={false} />
                    <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: "#64748b" }} tickLine={false} axisLine={false} />
                    <Tooltip
                      contentStyle={{ borderRadius: 8, border: "1px solid #e2e8f0", fontSize: 12 }}
                      formatter={(v) => [String(v), "Enquiries"]}
                    />
                    <Line type="monotone" dataKey="enquiries" stroke="#21c7e9" strokeWidth={2.5} dot={false} activeDot={{ r: 4 }} />
                  </LineChart>
                </ResponsiveContainer>
              </div>
            )}
          </Panel>
        </div>

        {/* Quick links */}
        <Panel title="Quick links">
          <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-1 xl:grid-cols-2">
            {quickLinks.map((q) => (
              <Link key={q.label} {...q.link} className={quickCls}>
                <q.icon className="h-4 w-4 shrink-0 text-cyan-600" />
                <span className="truncate">{q.label}</span>
              </Link>
            ))}
          </div>
        </Panel>
      </div>

      {/* Recent enquiries */}
      <Panel
        title="Recent enquiries"
        action={
          <Button asChild variant="ghost" size="sm">
            <Link to="/admin/enquiries">View all</Link>
          </Button>
        }
      >
        {d.recent.isError ? (
          <InlineError message={(d.recent.error as Error).message} onRetry={() => d.recent.refetch()} />
        ) : d.recent.isLoading ? (
          <div className="space-y-2">
            {Array.from({ length: 5 }).map((_, i) => (
              <Skeleton key={i} className="h-12 w-full" />
            ))}
          </div>
        ) : (d.recent.data ?? []).length === 0 ? (
          <div className="rounded-lg border border-dashed border-slate-300 p-8 text-center">
            <FileText className="mx-auto mb-2 h-6 w-6 text-slate-400" />
            <p className="text-sm font-medium text-slate-700">No enquiries yet</p>
            <p className="mt-1 text-xs text-slate-500">Quote requests and contact messages will show up here.</p>
          </div>
        ) : (
          <ul className="divide-y divide-slate-100">
            {(d.recent.data ?? []).map((e) => (
              <li key={e.id}>
                <Link
                  to="/admin/enquiries/$id"
                  params={{ id: e.id }}
                  className="flex flex-wrap items-center gap-x-4 gap-y-1 rounded-md px-2 py-3 hover:bg-slate-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-500"
                >
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-sm font-medium text-slate-900">{e.name}</span>
                    <span className="block truncate text-xs text-slate-500">
                      {e.kind === "quote" ? "Quote request" : "Contact message"}
                      {e.service ? ` · ${e.service}` : ""}
                    </span>
                  </span>
                  <StatusBadge status={e.status} />
                  <span className="w-28 text-right text-xs text-slate-500">{when(e.created_at)}</span>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </Panel>

      {/* System (super admin only) */}
      {isSuperAdmin && (
        <Panel
          title="System"
          action={
            <Button asChild variant="ghost" size="sm">
              <Link to="/admin/activity">Full activity log</Link>
            </Button>
          }
        >
          <div className="grid gap-6 md:grid-cols-3">
            <Link
              to="/admin/users"
              className="flex items-center gap-4 rounded-lg border border-slate-200 p-4 hover:border-cyan-400 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-500"
            >
              <span className="flex h-11 w-11 items-center justify-center rounded-lg bg-slate-100 text-[#101b3d]">
                <Users className="h-5 w-5" />
              </span>
              <span>
                <span className="block text-sm text-slate-500">Active users</span>
                {d.activeUsers.isLoading ? (
                  <Skeleton className="mt-1 h-7 w-10" />
                ) : d.activeUsers.isError ? (
                  <span className="text-sm text-red-600">Unavailable</span>
                ) : (
                  <span className="block text-2xl font-semibold text-[#101b3d]">{d.activeUsers.data}</span>
                )}
              </span>
            </Link>
            <div className="md:col-span-2">
              <h3 className="mb-2 text-sm font-medium text-slate-700">Latest activity</h3>
              {d.activity.isError ? (
                <InlineError message={(d.activity.error as Error).message} onRetry={() => d.activity.refetch()} />
              ) : d.activity.isLoading ? (
                <div className="space-y-2">
                  {Array.from({ length: 5 }).map((_, i) => (
                    <Skeleton key={i} className="h-8 w-full" />
                  ))}
                </div>
              ) : (d.activity.data ?? []).length === 0 ? (
                <p className="text-sm text-slate-500">No activity recorded yet.</p>
              ) : (
                <ul className="divide-y divide-slate-100 text-sm">
                  {(d.activity.data ?? []).map((a) => (
                    <li key={a.id} className="flex flex-wrap items-baseline gap-x-3 gap-y-0.5 py-2">
                      <span className="rounded bg-slate-100 px-1.5 py-0.5 text-[11px] font-medium uppercase tracking-wide text-slate-600">
                        {a.action}
                      </span>
                      <span className="min-w-0 flex-1 truncate text-slate-800">{a.summary || `${a.entity}`}</span>
                      <span className="text-xs text-slate-500">
                        {a.actor_email ?? "system"} · {when(a.created_at)}
                      </span>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </div>
        </Panel>
      )}
    </div>
  );
}
