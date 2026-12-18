import { useMemo, useState } from "react";
import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { Plus, Search } from "lucide-react";

import { AdminPageHeader } from "@/components/admin/page-header";
import { DataTable } from "@/components/admin/data-table";
import { StatusBadge } from "@/components/admin/status-badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useSupabaseList } from "@/lib/cms/api";
import type { NewsPostRow, ProfileRow } from "@/lib/cms/types";

export const Route = createFileRoute("/admin/news/")({
  component: NewsListPage,
});

type StatusFilter = "all" | "draft" | "published";

function formatDate(value: string | null | undefined): string {
  if (!value) return "—";
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return "—";
  return d.toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" });
}

function NewsListPage() {
  const navigate = useNavigate();
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState<StatusFilter>("all");

  const posts = useSupabaseList<NewsPostRow>("news_posts", { orderBy: "created_at", ascending: false });
  const profiles = useSupabaseList<ProfileRow>("profiles");

  const authorName = useMemo(() => {
    const map = new Map<string, string>();
    for (const p of profiles.data) map.set(p.id, p.full_name || p.email || "Unknown");
    return map;
  }, [profiles.data]);

  const rows = useMemo(() => {
    const q = search.trim().toLowerCase();
    return posts.data.filter((p) => {
      if (status !== "all" && p.status !== status) return false;
      if (!q) return true;
      return (
        (p.title ?? "").toLowerCase().includes(q) ||
        (p.slug ?? "").toLowerCase().includes(q) ||
        (p.excerpt ?? "").toLowerCase().includes(q)
      );
    });
  }, [posts.data, search, status]);

  const isFiltered = search.trim() !== "" || status !== "all";

  return (
    <div className="space-y-6">
      <AdminPageHeader
        title="News"
        description="Write and publish news articles and insights."
        actions={
          <Button asChild>
            <Link to="/admin/news/$id" params={{ id: "new" }}>
              <Plus className="mr-2 h-4 w-4" /> New post
            </Link>
          </Button>
        }
      />

      <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
        <div className="relative flex-1 sm:max-w-sm">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search by title, slug or excerpt"
            className="pl-9"
            aria-label="Search posts"
          />
        </div>
        <Select value={status} onValueChange={(v) => setStatus(v as StatusFilter)}>
          <SelectTrigger className="w-full sm:w-44" aria-label="Filter by status">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All statuses</SelectItem>
            <SelectItem value="draft">Draft</SelectItem>
            <SelectItem value="published">Published</SelectItem>
          </SelectContent>
        </Select>
      </div>

      {posts.error ? (
        <div role="alert" className="flex items-center justify-between gap-4 rounded-lg border border-red-200 bg-red-50 p-4 text-sm text-red-800">
          <span>Could not load posts: {posts.error}</span>
          <Button variant="outline" size="sm" onClick={() => posts.refetch()}>
            Try again
          </Button>
        </div>
      ) : (
        <DataTable<NewsPostRow>
          loading={posts.loading}
          rows={rows}
          emptyTitle={isFiltered ? "No matching posts" : "No posts yet"}
          emptyText={isFiltered ? "Try a different search or status filter." : "Create your first news post to get started."}
          onRowClick={(row) => navigate({ to: "/admin/news/$id", params: { id: row.id } })}
          columns={[
            {
              key: "title",
              header: "Title",
              render: (row) => (
                <div className="min-w-0">
                  <div className="truncate font-medium">{row.title || "Untitled"}</div>
                  <div className="truncate text-xs text-muted-foreground">/{row.slug}</div>
                </div>
              ),
            },
            { key: "status", header: "Status", render: (row) => <StatusBadge status={row.status} /> },
            {
              key: "published_at",
              header: "Published",
              render: (row) => {
                const future = row.status === "published" && row.published_at && new Date(row.published_at).getTime() > Date.now();
                return (
                  <span>
                    {formatDate(row.published_at)}
                    {future ? <span className="ml-2 text-xs text-amber-600">Scheduled</span> : null}
                  </span>
                );
              },
            },
            {
              key: "author",
              header: "Author",
              className: "hidden md:table-cell",
              render: (row) => (row.author_id ? authorName.get(row.author_id) ?? "—" : "—"),
            },
          ]}
        />
      )}
    </div>
  );
}
