import { useEffect, useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { AlertTriangle, ExternalLink, Pencil, Plus, Trash2 } from "lucide-react";
import { toast } from "sonner";

import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { Switch } from "@/components/ui/switch";
import { AdminPageHeader } from "@/components/admin/page-header";
import { ConfirmDialog } from "@/components/admin/confirm-dialog";
import { Field } from "@/components/admin/field";
import { ImageField } from "@/components/admin/image-field";
import { SortableList } from "@/components/admin/sortable-list";
import { StatusBadge } from "@/components/admin/status-badge";
import { deleteRow, logActivity, upsertRow, useSupabaseList } from "@/lib/cms/api";
import type { AccreditationRow } from "@/lib/cms/types";

export const Route = createFileRoute("/admin/accreditations")({
  head: () => ({ meta: [{ title: "Accreditations | ESSL Admin" }, { name: "robots", content: "noindex,nofollow" }] }),
  component: AccreditationsPage,
});

interface Draft {
  id?: string;
  name: string;
  logo_url: string;
  href: string;
  published: boolean;
}

const EMPTY: Draft = { name: "", logo_url: "", href: "", published: true };
/** Always send the full editable row: an upsert validates NOT NULL columns even when the row already exists. */
const fullRow = (a: AccreditationRow, patch: Partial<AccreditationRow> = {}): Partial<AccreditationRow> => ({
  id: a.id,
  name: a.name,
  logo_url: a.logo_url,
  href: a.href,
  sort_order: a.sort_order,
  published: a.published,
  ...patch,
});
const LINK_RE = /^(|\/\S*|https?:\/\/\S+)$/;

function AccreditationsPage() {
  const { data, loading, error, refetch } = useSupabaseList<AccreditationRow>("accreditations", {
    orderBy: "sort_order",
    ascending: true,
  });

  const [items, setItems] = useState<AccreditationRow[]>([]);
  const [draft, setDraft] = useState<Draft | null>(null);
  const [formError, setFormError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [toDelete, setToDelete] = useState<AccreditationRow | null>(null);

  useEffect(() => {
    setItems(data);
  }, [data]);

  const openNew = () => {
    setFormError(null);
    setDraft({ ...EMPTY });
  };

  const openEdit = (a: AccreditationRow) => {
    setFormError(null);
    setDraft({ id: a.id, name: a.name, logo_url: a.logo_url ?? "", href: a.href ?? "", published: a.published });
  };

  const save = async () => {
    if (!draft) return;
    const name = draft.name.trim();
    const href = draft.href.trim();
    if (!name) return setFormError("Name is required.");
    if (!LINK_RE.test(href)) return setFormError("The link must start with https:// or / (for a file on this site), or be empty.");
    setSaving(true);
    setFormError(null);
    try {
      const isNew = !draft.id;
      const nextOrder = items.length ? Math.max(...items.map((i) => i.sort_order)) + 1 : 0;
      const saved = await upsertRow<AccreditationRow>("accreditations", {
        ...(draft.id ? { id: draft.id } : {}),
        sort_order: items.find((i) => i.id === draft.id)?.sort_order ?? nextOrder,
        name,
        logo_url: draft.logo_url.trim(),
        href,
        published: draft.published,
      });
      await logActivity({
        action: isNew ? "create" : "update",
        entity: "accreditations",
        entityId: saved?.id ?? draft.id,
        summary: `${isNew ? "Added" : "Updated"} accreditation “${name}”`,
      });
      toast.success(isNew ? "Accreditation added" : "Accreditation saved");
      setDraft(null);
      refetch();
    } catch (e) {
      setFormError(e instanceof Error ? e.message : "Could not save.");
      toast.error("Could not save accreditation");
    } finally {
      setSaving(false);
    }
  };

  const togglePublished = async (a: AccreditationRow, published: boolean) => {
    const previous = items;
    setItems((cur) => cur.map((i) => (i.id === a.id ? { ...i, published } : i)));
    try {
      await upsertRow<AccreditationRow>("accreditations", fullRow(a, { published }));
      await logActivity({
        action: "publish",
        entity: "accreditations",
        entityId: a.id,
        summary: `${published ? "Published" : "Unpublished"} accreditation “${a.name}”`,
      });
      toast.success(published ? "Now visible on the website" : "Hidden from the website");
    } catch (e) {
      setItems(previous);
      toast.error("Could not update", { description: e instanceof Error ? e.message : undefined });
    }
  };

  const reorder = async (next: AccreditationRow[]) => {
    const previous = items;
    const renumbered = next.map((it, idx) => ({ ...it, sort_order: idx }));
    setItems(renumbered);
    const changed = renumbered.filter((it) => previous.find((p) => p.id === it.id)?.sort_order !== it.sort_order);
    try {
      await Promise.all(changed.map((it) => upsertRow<AccreditationRow>("accreditations", fullRow(it))));
      await logActivity({
        action: "update",
        entity: "accreditations",
        summary: "Reordered accreditations",
        meta: { order: renumbered.map((i) => i.name) },
      });
      toast.success("Order saved");
    } catch (e) {
      setItems(previous);
      toast.error("Could not save the new order", { description: e instanceof Error ? e.message : undefined });
      refetch();
    }
  };

  const confirmDelete = async () => {
    if (!toDelete) return;
    const target = toDelete;
    try {
      await deleteRow("accreditations", target.id);
      await logActivity({
        action: "delete",
        entity: "accreditations",
        entityId: target.id,
        summary: `Deleted accreditation “${target.name}”`,
      });
      toast.success("Accreditation deleted");
      setToDelete(null);
      refetch();
    } catch (e) {
      toast.error("Could not delete", { description: e instanceof Error ? e.message : undefined });
    }
  };

  return (
    <div className="space-y-6">
      <AdminPageHeader
        title="Accreditations & certificates"
        description="Logos shown in the accreditation strip and the certificates list. Use the arrows to change the order."
        actions={
          <Button onClick={openNew}>
            <Plus className="mr-1 h-4 w-4" /> Add accreditation
          </Button>
        }
      />

      {error && (
        <Alert variant="destructive">
          <AlertTriangle className="h-4 w-4" />
          <AlertTitle>Could not load accreditations</AlertTitle>
          <AlertDescription className="flex flex-wrap items-center gap-3">
            {error}
            <Button size="sm" variant="outline" onClick={refetch}>Try again</Button>
          </AlertDescription>
        </Alert>
      )}

      {loading ? (
        <div className="space-y-3">
          {Array.from({ length: 4 }).map((_, i) => (
            <Skeleton key={i} className="h-20 w-full" />
          ))}
        </div>
      ) : !error && items.length === 0 ? (
        <div className="rounded-xl border border-dashed border-slate-300 bg-white p-10 text-center">
          <p className="text-base font-semibold text-slate-900">No accreditations yet</p>
          <p className="mt-1 text-sm text-slate-500">Add your first certificate or accreditation logo.</p>
          <Button className="mt-4" onClick={openNew}>
            <Plus className="mr-1 h-4 w-4" /> Add accreditation
          </Button>
        </div>
      ) : (
        <SortableList<AccreditationRow>
          items={items}
          onReorder={reorder}
          render={(a) => (
            <div className="flex flex-wrap items-center gap-3 sm:flex-nowrap">
              <div className="flex h-14 w-20 shrink-0 items-center justify-center overflow-hidden rounded-md border border-slate-200 bg-white p-1">
                {a.logo_url ? (
                  <img src={a.logo_url} alt="" className="max-h-full max-w-full object-contain" loading="lazy" />
                ) : (
                  <span className="text-[10px] text-slate-400">No logo</span>
                )}
              </div>
              <div className="min-w-0 flex-1">
                <div className="truncate font-medium text-slate-900">{a.name}</div>
                {a.href ? (
                  <a
                    href={a.href}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex max-w-full items-center gap-1 truncate text-xs text-sky-700 hover:underline"
                  >
                    <ExternalLink className="h-3 w-3 shrink-0" />
                    <span className="truncate">{a.href}</span>
                  </a>
                ) : (
                  <span className="text-xs text-slate-400">No link</span>
                )}
              </div>
              <StatusBadge status={a.published ? "published" : "draft"} />
              <div className="flex items-center gap-1">
                <Switch
                  checked={a.published}
                  onCheckedChange={(v) => togglePublished(a, v)}
                  aria-label={`Published: ${a.name}`}
                />
                <Button variant="ghost" size="icon" onClick={() => openEdit(a)} aria-label={`Edit ${a.name}`}>
                  <Pencil className="h-4 w-4" />
                </Button>
                <Button
                  variant="ghost"
                  size="icon"
                  className="text-red-600 hover:text-red-700"
                  onClick={() => setToDelete(a)}
                  aria-label={`Delete ${a.name}`}
                >
                  <Trash2 className="h-4 w-4" />
                </Button>
              </div>
            </div>
          )}
        />
      )}

      <Dialog open={draft !== null} onOpenChange={(o) => !o && !saving && setDraft(null)}>
        <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>{draft?.id ? "Edit accreditation" : "Add accreditation"}</DialogTitle>
            <DialogDescription>
              The logo appears in the accreditation strip. The link can be a certificate PDF or an external register.
            </DialogDescription>
          </DialogHeader>
          {draft && (
            <div className="space-y-5">
              <Field label="Name *">
                <Input value={draft.name} onChange={(e) => setDraft({ ...draft, name: e.target.value })} autoFocus />
              </Field>
              <ImageField label="Logo" value={draft.logo_url} onChange={(url) => setDraft({ ...draft, logo_url: url })} />
              <Field label="Link" hint="Optional. A full https:// address, or /certificates/file.pdf for a file on this site.">
                <Input
                  value={draft.href}
                  placeholder="https://"
                  onChange={(e) => setDraft({ ...draft, href: e.target.value })}
                />
              </Field>
              <div className="flex items-center justify-between rounded-lg border border-slate-200 p-3">
                <div>
                  <div className="text-sm font-medium text-slate-900">Published</div>
                  <div className="text-xs text-slate-500">Hidden accreditations are not shown on the website.</div>
                </div>
                <Switch checked={draft.published} onCheckedChange={(v) => setDraft({ ...draft, published: v })} aria-label="Published" />
              </div>
              {formError && (
                <p role="alert" className="text-sm font-medium text-red-600">
                  {formError}
                </p>
              )}
            </div>
          )}
          <DialogFooter>
            <Button variant="outline" onClick={() => setDraft(null)} disabled={saving}>
              Cancel
            </Button>
            <Button onClick={save} disabled={saving}>
              {saving ? "Saving…" : "Save"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <ConfirmDialog
        open={toDelete !== null}
        onOpenChange={(o) => !o && setToDelete(null)}
        title={`Delete “${toDelete?.name ?? ""}”?`}
        description="It will be removed from the website. The uploaded logo stays in the media library."
        confirmLabel="Delete"
        destructive
        onConfirm={confirmDelete}
      />
    </div>
  );
}
