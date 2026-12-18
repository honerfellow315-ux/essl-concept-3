import { useState } from "react";
import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { AlertCircle, ArrowDown, ArrowUp, ImageOff, Pencil, Plus, Trash2 } from "lucide-react";
import { toast } from "sonner";

import { AdminPageHeader } from "@/components/admin/page-header";
import { DataTable } from "@/components/admin/data-table";
import { ConfirmDialog } from "@/components/admin/confirm-dialog";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import { supabase } from "@/lib/supabase/client";
import { deleteRow, logActivity, useSupabaseList } from "@/lib/cms/api";
import type { ServiceRow } from "@/lib/cms/types";

export const Route = createFileRoute("/admin/services/")({
  component: ServicesListPage,
});

function errMsg(e: unknown): string {
  if (e instanceof Error) return e.message;
  if (e && typeof e === "object" && "message" in e && typeof (e as { message: unknown }).message === "string") {
    return (e as { message: string }).message;
  }
  return "Something went wrong";
}

async function patchRow(table: string, id: string, patch: Record<string, unknown>): Promise<void> {
  const { error } = await supabase.from(table).update(patch).eq("id", id);
  if (error) throw error;
}

async function persistOrder(table: string, ordered: { id: string; sort_order: number | null }[]): Promise<void> {
  const changed = ordered
    .map((r, i) => ({ id: r.id, from: r.sort_order, to: i }))
    .filter((r) => r.from !== r.to);
  const results = await Promise.all(
    changed.map((r) => supabase.from(table).update({ sort_order: r.to }).eq("id", r.id)),
  );
  const failed = results.find((r) => r.error);
  if (failed?.error) throw failed.error;
}

function ServicesListPage() {
  const navigate = useNavigate();
  const { data, loading, error, refetch } = useSupabaseList<ServiceRow>("services", {
    orderBy: "sort_order",
    ascending: true,
  });
  const [busy, setBusy] = useState(false);
  const [toDelete, setToDelete] = useState<ServiceRow | null>(null);

  const move = async (index: number, dir: -1 | 1) => {
    const target = index + dir;
    if (target < 0 || target >= data.length) return;
    const next = [...data];
    [next[index], next[target]] = [next[target], next[index]];
    setBusy(true);
    try {
      await persistOrder("services", next);
      await logActivity({
        action: "update",
        entity: "services",
        entityId: next[target].id,
        summary: `Reordered services: moved "${next[target].title}" ${dir < 0 ? "up" : "down"}`,
      });
      refetch();
    } catch (e) {
      toast.error(`Could not reorder: ${errMsg(e)}`);
      refetch();
    } finally {
      setBusy(false);
    }
  };

  const toggle = async (row: ServiceRow, field: "published" | "featured", value: boolean) => {
    try {
      await patchRow("services", row.id, { [field]: value });
      await logActivity({
        action: field === "published" ? (value ? "publish" : "update") : "update",
        entity: "services",
        entityId: row.id,
        summary: `${value ? "Enabled" : "Disabled"} "${field}" on service "${row.title}"`,
      });
      toast.success(`"${row.title}" ${field === "published" ? (value ? "published" : "unpublished") : value ? "marked as featured" : "removed from featured"}`);
      refetch();
    } catch (e) {
      toast.error(`Could not update service: ${errMsg(e)}`);
    }
  };

  const confirmDelete = async () => {
    if (!toDelete) return;
    const row = toDelete;
    try {
      await deleteRow("services", row.id);
      await logActivity({
        action: "delete",
        entity: "services",
        entityId: row.id,
        summary: `Deleted service "${row.title}" (/${row.slug})`,
      });
      toast.success(`Deleted "${row.title}"`);
      setToDelete(null);
      refetch();
    } catch (e) {
      toast.error(`Could not delete service: ${errMsg(e)}`);
    }
  };

  const stop = (e: React.SyntheticEvent) => e.stopPropagation();

  return (
    <div className="space-y-6">
      <AdminPageHeader
        title="Services"
        description="Security services shown on the website. Use the arrows to change the display order; featured services appear in the header menu and footer."
        actions={
          <Button asChild>
            <Link to="/admin/services/$id" params={{ id: "new" }}>
              <Plus className="mr-1.5 h-4 w-4" /> New service
            </Link>
          </Button>
        }
      />

      {error && (
        <Alert variant="destructive">
          <AlertCircle className="h-4 w-4" />
          <AlertTitle>Could not load services</AlertTitle>
          <AlertDescription className="flex flex-wrap items-center gap-3">
            <span>{error}</span>
            <Button size="sm" variant="outline" onClick={() => refetch()}>
              Try again
            </Button>
          </AlertDescription>
        </Alert>
      )}

      {!error && (
        <DataTable<ServiceRow>
          loading={loading}
          rows={data}
          emptyTitle="No services yet"
          emptyText="Create your first service to show it on the website."
          onRowClick={(row) => navigate({ to: "/admin/services/$id", params: { id: row.id } })}
          columns={[
            {
              key: "image",
              header: "Image",
              className: "w-20",
              render: (row) =>
                row.image ? (
                  <img
                    src={row.image}
                    alt={row.alt ?? ""}
                    className="h-12 w-16 rounded-md border object-cover"
                    loading="lazy"
                  />
                ) : (
                  <div className="flex h-12 w-16 items-center justify-center rounded-md border bg-muted text-muted-foreground">
                    <ImageOff className="h-4 w-4" />
                  </div>
                ),
            },
            {
              key: "title",
              header: "Title",
              render: (row) => (
                <div className="min-w-0">
                  <div className="font-medium text-foreground">{row.title}</div>
                  <div className="text-xs text-muted-foreground">/{row.slug}</div>
                </div>
              ),
            },
            {
              key: "featured",
              header: "Featured",
              render: (row) => (
                <span onClick={stop} onKeyDown={stop} className="inline-flex items-center gap-2">
                  <Switch
                    checked={row.featured}
                    onCheckedChange={(v) => toggle(row, "featured", v)}
                    aria-label={`Featured: ${row.title}`}
                  />
                </span>
              ),
            },
            {
              key: "published",
              header: "Published",
              render: (row) => (
                <span onClick={stop} onKeyDown={stop} className="inline-flex items-center gap-2">
                  <Switch
                    checked={row.published}
                    onCheckedChange={(v) => toggle(row, "published", v)}
                    aria-label={`Published: ${row.title}`}
                  />
                  {!row.published && <Badge variant="secondary">Hidden</Badge>}
                </span>
              ),
            },
            {
              key: "sort_order",
              header: "Order",
              render: (row) => {
                const index = data.findIndex((r) => r.id === row.id);
                return (
                  <span onClick={stop} onKeyDown={stop} className="inline-flex items-center gap-1">
                    <Button
                      type="button"
                      size="icon"
                      variant="ghost"
                      className="h-8 w-8"
                      disabled={busy || index <= 0}
                      onClick={() => move(index, -1)}
                      aria-label={`Move ${row.title} up`}
                    >
                      <ArrowUp className="h-4 w-4" />
                    </Button>
                    <Button
                      type="button"
                      size="icon"
                      variant="ghost"
                      className="h-8 w-8"
                      disabled={busy || index === data.length - 1}
                      onClick={() => move(index, 1)}
                      aria-label={`Move ${row.title} down`}
                    >
                      <ArrowDown className="h-4 w-4" />
                    </Button>
                    <span className="ml-1 text-xs tabular-nums text-muted-foreground">{index + 1}</span>
                  </span>
                );
              },
            },
            {
              key: "actions",
              header: "",
              className: "w-28 text-right",
              render: (row) => (
                <span onClick={stop} onKeyDown={stop} className="inline-flex items-center justify-end gap-1">
                  <Button asChild size="icon" variant="ghost" className="h-8 w-8">
                    <Link to="/admin/services/$id" params={{ id: row.id }} aria-label={`Edit ${row.title}`}>
                      <Pencil className="h-4 w-4" />
                    </Link>
                  </Button>
                  <Button
                    type="button"
                    size="icon"
                    variant="ghost"
                    className="h-8 w-8 text-destructive hover:text-destructive"
                    onClick={() => setToDelete(row)}
                    aria-label={`Delete ${row.title}`}
                  >
                    <Trash2 className="h-4 w-4" />
                  </Button>
                </span>
              ),
            },
          ]}
        />
      )}

      <ConfirmDialog
        open={toDelete !== null}
        onOpenChange={(o) => {
          if (!o) setToDelete(null);
        }}
        title={`Delete "${toDelete?.title ?? ""}"?`}
        description="This permanently removes the service and all of its FAQs. The public page will stop working. This cannot be undone."
        confirmLabel="Delete service"
        destructive
        onConfirm={confirmDelete}
      />
    </div>
  );
}
