import { useMemo, useState, type ReactNode } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { AlertTriangle, CheckCircle2, Loader2, Pencil, Search, XCircle } from "lucide-react";
import { toast } from "sonner";

import { AdminPageHeader } from "@/components/admin/page-header";
import { DataTable } from "@/components/admin/data-table";
import { RequireRole } from "@/components/admin/require-role";
import { SeoFields } from "@/components/admin/seo-fields";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { supabase } from "@/lib/supabase/client";
import { logActivity, useSupabaseList } from "@/lib/cms/api";
import { evaluateSeo, findDuplicates, healthOf, type SeoHealth, type SeoIssue } from "@/lib/cms/seo-utils";
import type { NewsPostRow, PageRow, ServiceRow } from "@/lib/cms/types";

export const Route = createFileRoute("/admin/seo")({
  component: () => (
    <RequireRole role="super_admin">
      <SeoOverviewPage />
    </RequireRole>
  ),
});

type Kind = "page" | "service" | "news";

type SeoRow = {
  key: string;
  kind: Kind;
  table: "pages" | "services" | "news_posts";
  idColumn: "slug" | "id";
  idValue: string;
  label: string;
  path: string;
  seoTitle: string;
  seoDescription: string;
  issues: SeoIssue[];
  health: SeoHealth;
};

const KIND_LABEL: Record<Kind, string> = { page: "Page", service: "Service", news: "News" };

function HealthIndicator({ health, issues }: { health: SeoHealth; issues: SeoIssue[] }) {
  const tip = issues.map((i) => i.message).join("\n");
  if (health === "ok") {
    return (
      <span className="inline-flex items-center gap-1 text-sm text-emerald-600" title="No issues found">
        <CheckCircle2 className="h-4 w-4" /> Good
      </span>
    );
  }
  const Icon = health === "error" ? XCircle : AlertTriangle;
  const colour = health === "error" ? "text-red-600" : "text-amber-600";
  return (
    <span className={`inline-flex items-center gap-1 text-sm ${colour}`} title={tip}>
      <Icon className="h-4 w-4" /> {issues.length} {issues.length === 1 ? "issue" : "issues"}
    </span>
  );
}

function SummaryCard({ label, value, tone }: { label: string; value: ReactNode; tone?: "red" | "amber" | "green" }) {
  const toneClass = tone === "red" ? "text-red-600" : tone === "amber" ? "text-amber-600" : tone === "green" ? "text-emerald-600" : "text-[#101b3d]";
  return (
    <div className="rounded-xl border bg-white p-4 shadow-sm">
      <div className="text-xs font-medium uppercase tracking-wide text-slate-500">{label}</div>
      <div className={`mt-1 text-2xl font-semibold ${toneClass}`}>{value}</div>
    </div>
  );
}

function SeoOverviewPage() {
  const pages = useSupabaseList<PageRow>("pages", { orderBy: "slug", ascending: true });
  const services = useSupabaseList<ServiceRow>("services", { orderBy: "sort_order", ascending: true });
  const news = useSupabaseList<NewsPostRow>("news_posts", { orderBy: "created_at", ascending: false });

  const [search, setSearch] = useState("");
  const [kindFilter, setKindFilter] = useState<"all" | Kind>("all");
  const [healthFilter, setHealthFilter] = useState<"all" | "issues" | "ok">("all");
  const [editing, setEditing] = useState<SeoRow | null>(null);

  const loading = pages.loading || services.loading || news.loading;
  const error = pages.error || services.error || news.error;

  const rows = useMemo<SeoRow[]>(() => {
    const base: Omit<SeoRow, "issues" | "health">[] = [
      ...pages.data.map((p) => ({
        key: `page:${p.slug}`,
        kind: "page" as const,
        table: "pages" as const,
        idColumn: "slug" as const,
        idValue: p.slug,
        label: p.title || p.slug,
        path: p.slug === "home" ? "/" : `/${p.slug}`,
        seoTitle: p.seo_title ?? "",
        seoDescription: p.seo_description ?? "",
      })),
      ...services.data.map((s) => ({
        key: `service:${s.id}`,
        kind: "service" as const,
        table: "services" as const,
        idColumn: "id" as const,
        idValue: s.id,
        label: s.title,
        path: `/${s.slug}`,
        seoTitle: s.seo_title ?? "",
        seoDescription: s.seo_description ?? "",
      })),
      ...news.data.map((n) => ({
        key: `news:${n.id}`,
        kind: "news" as const,
        table: "news_posts" as const,
        idColumn: "id" as const,
        idValue: n.id,
        label: n.title,
        path: `/${n.slug}`,
        seoTitle: n.seo_title ?? "",
        seoDescription: n.seo_description ?? "",
      })),
    ];

    const dupes = findDuplicates(base.map((r) => ({ key: r.key, title: r.seoTitle, description: r.seoDescription })));
    return base.map((r) => {
      const issues = [...evaluateSeo(r.seoTitle, r.seoDescription), ...(dupes.get(r.key) ?? [])];
      return { ...r, issues, health: healthOf(issues) };
    });
  }, [pages.data, services.data, news.data]);

  const counts = useMemo(
    () => ({
      total: rows.length,
      ok: rows.filter((r) => r.health === "ok").length,
      warning: rows.filter((r) => r.health === "warning").length,
      error: rows.filter((r) => r.health === "error").length,
    }),
    [rows],
  );

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return rows.filter((r) => {
      if (kindFilter !== "all" && r.kind !== kindFilter) return false;
      if (healthFilter === "issues" && r.health === "ok") return false;
      if (healthFilter === "ok" && r.health !== "ok") return false;
      if (!q) return true;
      return [r.label, r.path, r.seoTitle, r.seoDescription].some((v) => v.toLowerCase().includes(q));
    });
  }, [rows, search, kindFilter, healthFilter]);

  const refetchAll = () => {
    pages.refetch();
    services.refetch();
    news.refetch();
  };

  return (
    <div className="space-y-6">
      <AdminPageHeader
        title="SEO overview"
        description="Search titles and descriptions for every page, service and news post in one place."
      />

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <SummaryCard label="Total entries" value={loading ? "—" : counts.total} />
        <SummaryCard label="Healthy" value={loading ? "—" : counts.ok} tone="green" />
        <SummaryCard label="Warnings" value={loading ? "—" : counts.warning} tone="amber" />
        <SummaryCard label="Missing" value={loading ? "—" : counts.error} tone="red" />
      </div>

      <div className="flex flex-col gap-3 lg:flex-row lg:items-center">
        <div className="relative flex-1 lg:max-w-sm">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <Input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search titles, descriptions, paths" className="pl-9" aria-label="Search SEO entries" />
        </div>
        <Select value={kindFilter} onValueChange={(v) => setKindFilter(v as "all" | Kind)}>
          <SelectTrigger className="w-full lg:w-44" aria-label="Filter by type">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All types</SelectItem>
            <SelectItem value="page">Pages</SelectItem>
            <SelectItem value="service">Services</SelectItem>
            <SelectItem value="news">News posts</SelectItem>
          </SelectContent>
        </Select>
        <Select value={healthFilter} onValueChange={(v) => setHealthFilter(v as "all" | "issues" | "ok")}>
          <SelectTrigger className="w-full lg:w-44" aria-label="Filter by health">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All health</SelectItem>
            <SelectItem value="issues">Needs attention</SelectItem>
            <SelectItem value="ok">Healthy</SelectItem>
          </SelectContent>
        </Select>
      </div>

      {error ? (
        <div role="alert" className="flex items-center justify-between gap-4 rounded-lg border border-red-200 bg-red-50 p-4 text-sm text-red-800">
          <span>Could not load SEO data: {error}</span>
          <Button variant="outline" size="sm" onClick={refetchAll}>
            Try again
          </Button>
        </div>
      ) : (
        <DataTable<SeoRow>
          loading={loading}
          rows={filtered}
          emptyTitle="No matching entries"
          emptyText="Try a different search or filter."
          onRowClick={(row) => setEditing(row)}
          columns={[
            {
              key: "label",
              header: "Entry",
              render: (r) => (
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <span className="truncate font-medium">{r.label}</span>
                    <Badge variant="secondary" className="shrink-0">
                      {KIND_LABEL[r.kind]}
                    </Badge>
                  </div>
                  <div className="truncate text-xs text-muted-foreground">{r.path}</div>
                </div>
              ),
            },
            {
              key: "seoTitle",
              header: "SEO title",
              className: "max-w-[280px]",
              render: (r) =>
                r.seoTitle ? (
                  <div>
                    <div className="line-clamp-2 text-sm">{r.seoTitle}</div>
                    <div className="text-xs text-muted-foreground">{r.seoTitle.length} chars</div>
                  </div>
                ) : (
                  <span className="text-sm italic text-red-600">Missing</span>
                ),
            },
            {
              key: "seoDescription",
              header: "Meta description",
              className: "hidden max-w-[360px] lg:table-cell",
              render: (r) =>
                r.seoDescription ? (
                  <div>
                    <div className="line-clamp-2 text-sm">{r.seoDescription}</div>
                    <div className="text-xs text-muted-foreground">{r.seoDescription.length} chars</div>
                  </div>
                ) : (
                  <span className="text-sm italic text-red-600">Missing</span>
                ),
            },
            { key: "health", header: "Health", render: (r) => <HealthIndicator health={r.health} issues={r.issues} /> },
            {
              key: "edit",
              header: "",
              className: "w-12 text-right",
              render: (r) => (
                <Button
                  variant="ghost"
                  size="icon"
                  aria-label={`Edit SEO for ${r.label}`}
                  onClick={(e) => {
                    e.stopPropagation();
                    setEditing(r);
                  }}
                >
                  <Pencil className="h-4 w-4" />
                </Button>
              ),
            },
          ]}
        />
      )}

      {editing && (
        <SeoEditDialog
          row={editing}
          onClose={() => setEditing(null)}
          onSaved={() => {
            setEditing(null);
            refetchAll();
          }}
        />
      )}
    </div>
  );
}

function SeoEditDialog({ row, onClose, onSaved }: { row: SeoRow; onClose: () => void; onSaved: () => void }) {
  const [title, setTitle] = useState(row.seoTitle);
  const [description, setDescription] = useState(row.seoDescription);
  const [saving, setSaving] = useState(false);

  const save = async () => {
    setSaving(true);
    try {
      const { error } = await supabase
        .from(row.table)
        .update({ seo_title: title.trim(), seo_description: description.trim() })
        .eq(row.idColumn, row.idValue);
      if (error) throw new Error(error.message);

      await logActivity({
        action: "update",
        entity: row.table,
        entityId: row.idValue,
        summary: `Updated SEO for ${KIND_LABEL[row.kind].toLowerCase()} "${row.label}"`,
        meta: { seo_title: title.trim(), seo_description: description.trim() },
      });
      toast.success("SEO details saved.");
      onSaved();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not save SEO details.");
      setSaving(false);
    }
  };

  return (
    <Dialog open onOpenChange={(open) => !open && !saving && onClose()}>
      <DialogContent className="max-w-xl">
        <DialogHeader>
          <DialogTitle>Edit SEO: {row.label}</DialogTitle>
          <DialogDescription>
            {KIND_LABEL[row.kind]} · {row.path}
          </DialogDescription>
        </DialogHeader>
        <SeoFields title={title} description={description} onTitleChange={setTitle} onDescriptionChange={setDescription} slugPreview={row.path} />
        <DialogFooter>
          <Button variant="outline" onClick={onClose} disabled={saving}>
            Cancel
          </Button>
          <Button onClick={() => void save()} disabled={saving}>
            {saving && <Loader2 className="mr-2 h-4 w-4 animate-spin" />} Save
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
