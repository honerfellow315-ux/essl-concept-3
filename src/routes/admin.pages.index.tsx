import { useMemo } from "react";
import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { AlertTriangle, ExternalLink, Pencil } from "lucide-react";

import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { AdminPageHeader } from "@/components/admin/page-header";
import { DataTable } from "@/components/admin/data-table";
import { useSupabaseList } from "@/lib/cms/api";
import type { PageRow, ProfileRow } from "@/lib/cms/types";
import { PAGE_SCHEMAS } from "@/lib/cms/page-content-schemas";

export const Route = createFileRoute("/admin/pages/")({
  head: () => ({ meta: [{ title: "Pages | ESSL Admin" }, { name: "robots", content: "noindex,nofollow" }] }),
  component: PagesList,
});

interface PageListItem {
  slug: string;
  label: string;
  description: string;
  publicPath: string;
  saved: boolean;
  updatedAt: string | null;
  editor: string;
}

function PagesList() {
  const navigate = useNavigate();
  const pages = useSupabaseList<PageRow>("pages");
  const profiles = useSupabaseList<ProfileRow>("profiles");

  const rows = useMemo<PageListItem[]>(() => {
    const bySlug = new Map(pages.data.map((p) => [p.slug, p]));
    const people = new Map(profiles.data.map((p) => [p.id, p.full_name || p.email]));
    return PAGE_SCHEMAS.map((def) => {
      const row = bySlug.get(def.slug);
      return {
        slug: def.slug,
        label: def.label,
        description: def.description,
        publicPath: def.publicPath,
        saved: Boolean(row),
        updatedAt: row ? (row.updated_at ?? row.created_at ?? null) : null,
        editor: row?.updated_by ? (people.get(row.updated_by) ?? "—") : "—",
      };
    });
  }, [pages.data, profiles.data]);

  const openPage = (slug: string) => navigate({ to: "/admin/pages/$slug", params: { slug } });

  return (
    <div className="space-y-6">
      <AdminPageHeader
        title="Pages"
        description="Edit the text, images and search listing of each page on the website."
      />

      {pages.error && (
        <Alert variant="destructive">
          <AlertTriangle className="h-4 w-4" />
          <AlertTitle>Could not load pages</AlertTitle>
          <AlertDescription className="flex flex-wrap items-center gap-3">
            {pages.error}
            <Button size="sm" variant="outline" onClick={pages.refetch}>Try again</Button>
          </AlertDescription>
        </Alert>
      )}

      <DataTable<PageListItem>
        loading={pages.loading}
        rows={rows}
        emptyTitle="No pages"
        emptyText="There are no editable pages."
        onRowClick={(r) => openPage(r.slug)}
        columns={[
          {
            key: "label",
            header: "Page",
            render: (r) => (
              <div className="min-w-0">
                <div className="font-medium text-slate-900">{r.label}</div>
                <div className="line-clamp-1 text-xs text-slate-500">{r.description}</div>
              </div>
            ),
          },
          {
            key: "publicPath",
            header: "Address",
            className: "hidden md:table-cell",
            render: (r) => <code className="text-xs text-slate-600">{r.publicPath}</code>,
          },
          {
            key: "status",
            header: "Content",
            className: "hidden sm:table-cell",
            render: (r) =>
              r.saved ? (
                <Badge variant="secondary">Customised</Badge>
              ) : (
                <Badge variant="outline">Original text</Badge>
              ),
          },
          {
            key: "updatedAt",
            header: "Last edited",
            className: "hidden lg:table-cell",
            render: (r) => (r.updatedAt ? new Date(r.updatedAt).toLocaleString() : "—"),
          },
          { key: "editor", header: "Edited by", className: "hidden lg:table-cell" },
          {
            key: "actions",
            header: "",
            className: "text-right",
            render: (r) => (
              <div className="flex justify-end gap-1" onClick={(e) => e.stopPropagation()}>
                <Button asChild size="sm" variant="ghost" aria-label={`View ${r.label} on website`}>
                  <a href={r.publicPath} target="_blank" rel="noreferrer">
                    <ExternalLink className="h-4 w-4" />
                  </a>
                </Button>
                <Button asChild size="sm" variant="outline">
                  <Link to="/admin/pages/$slug" params={{ slug: r.slug }}>
                    <Pencil className="mr-1 h-4 w-4" /> Edit
                  </Link>
                </Button>
              </div>
            ),
          },
        ]}
      />
      <p className="text-xs text-slate-500">
        Services, FAQs, people, CSR cards, accreditations and news posts have their own sections under Content.
      </p>
    </div>
  );
}
