import { useEffect, useMemo, useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { AlertCircle, ArrowDown, ArrowUp, ImageOff, Loader2, Pencil, Plus, Trash2 } from "lucide-react";
import { toast } from "sonner";

import { AdminPageHeader } from "@/components/admin/page-header";
import { ConfirmDialog } from "@/components/admin/confirm-dialog";
import { Field } from "@/components/admin/field";
import { ImageField } from "@/components/admin/image-field";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import { supabase } from "@/lib/supabase/client";
import { deleteRow, logActivity, upsertRow, useSupabaseList } from "@/lib/cms/api";
import type { CsrItemRow } from "@/lib/cms/types";

export const Route = createFileRoute("/admin/csr")({
  component: CsrPage,
});

const CATEGORIES = [
  { value: "charities", label: "Charities" },
  { value: "environment", label: "Environment" },
  { value: "fundraising", label: "Fundraising" },
  { value: "workplace", label: "Workplace" },
] as const;

const UNCATEGORISED = "uncategorised";

function errMsg(e: unknown): string {
  if (e instanceof Error) return e.message;
  if (e && typeof e === "object" && "message" in e && typeof (e as { message: unknown }).message === "string") {
    return (e as { message: string }).message;
  }
  return "Something went wrong";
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

async function patchRow(table: string, id: string, patch: Record<string, unknown>): Promise<void> {
  const { error } = await supabase.from(table).update(patch).eq("id", id);
  if (error) throw error;
}

function categoryOf(item: CsrItemRow): string {
  const c = (item.category ?? "").toLowerCase();
  return CATEGORIES.some((x) => x.value === c) ? c : UNCATEGORISED;
}

type CsrForm = { title: string; body: string; image_url: string; category: string; published: boolean };

function CsrPage() {
  const { data, loading, error, refetch } = useSupabaseList<CsrItemRow>("csr_items", {
    orderBy: "sort_order",
    ascending: true,
  });
  const [busy, setBusy] = useState(false);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editing, setEditing] = useState<CsrItemRow | null>(null);
  const [defaultCategory, setDefaultCategory] = useState<string>(CATEGORIES[0].value);
  const [toDelete, setToDelete] = useState<CsrItemRow | null>(null);

  const groups = useMemo(() => {
    const map = new Map<string, CsrItemRow[]>();
    for (const c of CATEGORIES) map.set(c.value, []);
    map.set(UNCATEGORISED, []);
    for (const item of data) map.get(categoryOf(item))?.push(item);
    return map;
  }, [data]);

  const openNew = (category: string) => {
    setEditing(null);
    setDefaultCategory(category === UNCATEGORISED ? CATEGORIES[0].value : category);
    setDialogOpen(true);
  };
  const openEdit = (row: CsrItemRow) => {
    setEditing(row);
    setDialogOpen(true);
  };

  const saveItem = async (v: CsrForm) => {
    try {
      const payload: Partial<CsrItemRow> = {
        title: v.title,
        body: v.body,
        image_url: v.image_url,
        category: v.category,
        published: v.published,
      } as Partial<CsrItemRow>;
      if (editing) {
        (payload as { id?: string }).id = editing.id;
      } else {
        const max = data.reduce((m, p) => Math.max(m, p.sort_order ?? -1), -1);
        (payload as { sort_order?: number }).sort_order = max + 1;
      }
      const saved = await upsertRow<CsrItemRow>("csr_items", payload);
      await logActivity({
        action: editing ? "update" : "create",
        entity: "csr_items",
        entityId: saved.id,
        summary: `${editing ? "Updated" : "Created"} CSR item "${v.title}" (${v.category})`,
      });
      toast.success(editing ? "CSR item saved" : "CSR item added");
      setDialogOpen(false);
      refetch();
    } catch (e) {
      toast.error(`Could not save CSR item: ${errMsg(e)}`);
    }
  };

  const togglePublished = async (row: CsrItemRow, value: boolean) => {
    try {
      await patchRow("csr_items", row.id, { published: value });
      await logActivity({
        action: value ? "publish" : "update",
        entity: "csr_items",
        entityId: row.id,
        summary: `${value ? "Published" : "Unpublished"} CSR item "${row.title}"`,
      });
      toast.success(value ? "Item published" : "Item hidden from the website");
      refetch();
    } catch (e) {
      toast.error(`Could not update CSR item: ${errMsg(e)}`);
    }
  };

  // Moves an item within its category, then re-indexes every item globally so
  // the order stays stable even when sort_order values were previously equal.
  const move = async (categoryKey: string, index: number, dir: -1 | 1) => {
    const list = groups.get(categoryKey) ?? [];
    const target = index + dir;
    if (target < 0 || target >= list.length) return;
    const moved = [...list];
    [moved[index], moved[target]] = [moved[target], moved[index]];

    const ordered: CsrItemRow[] = [];
    for (const key of [...CATEGORIES.map((c) => c.value as string), UNCATEGORISED]) {
      ordered.push(...(key === categoryKey ? moved : (groups.get(key) ?? [])));
    }

    setBusy(true);
    try {
      await persistOrder("csr_items", ordered);
      await logActivity({
        action: "update",
        entity: "csr_items",
        entityId: moved[target].id,
        summary: `Reordered CSR: moved "${moved[target].title}" ${dir < 0 ? "up" : "down"} in ${categoryKey}`,
      });
      refetch();
    } catch (e) {
      toast.error(`Could not reorder: ${errMsg(e)}`);
      refetch();
    } finally {
      setBusy(false);
    }
  };

  const confirmDelete = async () => {
    if (!toDelete) return;
    const row = toDelete;
    try {
      await deleteRow("csr_items", row.id);
      await logActivity({
        action: "delete",
        entity: "csr_items",
        entityId: row.id,
        summary: `Deleted CSR item "${row.title}"`,
      });
      toast.success("CSR item deleted");
      setToDelete(null);
      refetch();
    } catch (e) {
      toast.error(`Could not delete CSR item: ${errMsg(e)}`);
    }
  };

  const sections = [
    ...CATEGORIES.map((c) => ({ key: c.value as string, label: c.label })),
    ...((groups.get(UNCATEGORISED)?.length ?? 0) > 0 ? [{ key: UNCATEGORISED, label: "Uncategorised" }] : []),
  ];

  return (
    <div className="space-y-6">
      <AdminPageHeader
        title="Corporate social responsibility"
        description="Charities, environment, fundraising and workplace initiatives, grouped by category."
        actions={
          <Button onClick={() => openNew(CATEGORIES[0].value)}>
            <Plus className="mr-1.5 h-4 w-4" /> New item
          </Button>
        }
      />

      {loading && (
        <div className="space-y-4">
          <Skeleton className="h-40 w-full" />
          <Skeleton className="h-40 w-full" />
        </div>
      )}

      {error && (
        <Alert variant="destructive">
          <AlertCircle className="h-4 w-4" />
          <AlertTitle>Could not load CSR content</AlertTitle>
          <AlertDescription className="flex flex-wrap items-center gap-3">
            <span>{error}</span>
            <Button size="sm" variant="outline" onClick={() => refetch()}>
              Try again
            </Button>
          </AlertDescription>
        </Alert>
      )}

      {!loading && !error && data.length === 0 && (
        <div className="rounded-lg border border-dashed bg-white p-10 text-center">
          <h2 className="text-base font-semibold">No CSR content yet</h2>
          <p className="mt-1 text-sm text-muted-foreground">Add the first initiative to show on the website.</p>
          <Button className="mt-4" onClick={() => openNew(CATEGORIES[0].value)}>
            <Plus className="mr-1.5 h-4 w-4" /> New item
          </Button>
        </div>
      )}

      {!loading &&
        !error &&
        data.length > 0 &&
        sections.map((section) => {
          const list = groups.get(section.key) ?? [];
          return (
            <section key={section.key} className="space-y-3">
              <div className="flex items-center justify-between gap-3">
                <h2 className="flex items-center gap-2 text-base font-semibold">
                  {section.label}
                  <Badge variant="secondary">{list.length}</Badge>
                </h2>
                {section.key !== UNCATEGORISED && (
                  <Button size="sm" variant="outline" onClick={() => openNew(section.key)}>
                    <Plus className="mr-1.5 h-4 w-4" /> Add to {section.label.toLowerCase()}
                  </Button>
                )}
              </div>

              {list.length === 0 ? (
                <p className="rounded-md border border-dashed bg-white p-5 text-center text-sm text-muted-foreground">
                  Nothing in this category yet.
                </p>
              ) : (
                <ul className="space-y-3">
                  {list.map((item, index) => (
                    <li key={item.id} className="flex flex-col gap-3 rounded-lg border bg-white p-3 sm:flex-row">
                      <div className="h-32 w-full shrink-0 overflow-hidden rounded-md bg-muted sm:h-24 sm:w-36">
                        {item.image_url ? (
                          <img src={item.image_url} alt="" className="h-full w-full object-cover" loading="lazy" />
                        ) : (
                          <div className="flex h-full w-full items-center justify-center text-muted-foreground">
                            <ImageOff className="h-5 w-5" />
                          </div>
                        )}
                      </div>
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-2">
                          <h3 className="font-medium">{item.title}</h3>
                          {!item.published && <Badge variant="secondary">Hidden</Badge>}
                        </div>
                        <p className="mt-1 line-clamp-3 text-sm text-muted-foreground">{item.body}</p>
                      </div>
                      <div className="flex shrink-0 items-center gap-1 sm:flex-col sm:items-end sm:justify-between">
                        <Switch
                          checked={item.published}
                          onCheckedChange={(v) => togglePublished(item, v)}
                          aria-label={`Published: ${item.title}`}
                        />
                        <div className="flex items-center gap-0.5">
                          <Button
                            type="button"
                            size="icon"
                            variant="ghost"
                            className="h-8 w-8"
                            disabled={busy || index === 0}
                            onClick={() => move(section.key, index, -1)}
                            aria-label={`Move ${item.title} up`}
                          >
                            <ArrowUp className="h-4 w-4" />
                          </Button>
                          <Button
                            type="button"
                            size="icon"
                            variant="ghost"
                            className="h-8 w-8"
                            disabled={busy || index === list.length - 1}
                            onClick={() => move(section.key, index, 1)}
                            aria-label={`Move ${item.title} down`}
                          >
                            <ArrowDown className="h-4 w-4" />
                          </Button>
                          <Button
                            type="button"
                            size="icon"
                            variant="ghost"
                            className="h-8 w-8"
                            onClick={() => openEdit(item)}
                            aria-label={`Edit ${item.title}`}
                          >
                            <Pencil className="h-4 w-4" />
                          </Button>
                          <Button
                            type="button"
                            size="icon"
                            variant="ghost"
                            className="h-8 w-8 text-destructive hover:text-destructive"
                            onClick={() => setToDelete(item)}
                            aria-label={`Delete ${item.title}`}
                          >
                            <Trash2 className="h-4 w-4" />
                          </Button>
                        </div>
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            </section>
          );
        })}

      <CsrDialog
        open={dialogOpen}
        onOpenChange={setDialogOpen}
        initial={editing}
        defaultCategory={defaultCategory}
        onSave={saveItem}
      />

      <ConfirmDialog
        open={toDelete !== null}
        onOpenChange={(o) => {
          if (!o) setToDelete(null);
        }}
        title={`Delete "${toDelete?.title ?? ""}"?`}
        description="This permanently removes the item from the website. This cannot be undone."
        confirmLabel="Delete item"
        destructive
        onConfirm={confirmDelete}
      />
    </div>
  );
}

function CsrDialog({
  open,
  onOpenChange,
  initial,
  defaultCategory,
  onSave,
}: {
  open: boolean;
  onOpenChange: (o: boolean) => void;
  initial: CsrItemRow | null;
  defaultCategory: string;
  onSave: (v: CsrForm) => Promise<void>;
}) {
  const [title, setTitle] = useState("");
  const [body, setBody] = useState("");
  const [image, setImage] = useState("");
  const [category, setCategory] = useState<string>(CATEGORIES[0].value);
  const [published, setPublished] = useState(true);
  const [submitted, setSubmitted] = useState(false);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (open) {
      setTitle(initial?.title ?? "");
      setBody(initial?.body ?? "");
      setImage(initial?.image_url ?? "");
      setCategory(initial ? (categoryOf(initial) === UNCATEGORISED ? CATEGORIES[0].value : categoryOf(initial)) : defaultCategory);
      setPublished(initial?.published ?? true);
      setSubmitted(false);
      setSaving(false);
    }
  }, [open, initial, defaultCategory]);

  const submit = async () => {
    setSubmitted(true);
    if (!title.trim() || !body.trim()) return;
    setSaving(true);
    try {
      await onSave({ title: title.trim(), body: body.trim(), image_url: image, category, published });
    } finally {
      setSaving(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-xl">
        <DialogHeader>
          <DialogTitle>{initial ? "Edit CSR item" : "New CSR item"}</DialogTitle>
          <DialogDescription>Shown on the Corporate Social Responsibility page.</DialogDescription>
        </DialogHeader>
        <div className="space-y-4">
          <Field label="Title" error={submitted && !title.trim() ? "Title is required." : undefined}>
            <Input value={title} onChange={(e) => setTitle(e.target.value)} />
          </Field>
          <Field label="Category">
            <Select value={category} onValueChange={setCategory}>
              <SelectTrigger>
                <SelectValue placeholder="Choose a category" />
              </SelectTrigger>
              <SelectContent>
                {CATEGORIES.map((c) => (
                  <SelectItem key={c.value} value={c.value}>
                    {c.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </Field>
          <Field label="Text" error={submitted && !body.trim() ? "Text is required." : undefined}>
            <Textarea rows={6} value={body} onChange={(e) => setBody(e.target.value)} />
          </Field>
          <ImageField label="Image" value={image} onChange={setImage} />
          <label className="flex items-center gap-3 text-sm">
            <Switch checked={published} onCheckedChange={setPublished} />
            <span className="font-medium">Published</span>
          </label>
        </div>
        <DialogFooter>
          <Button type="button" variant="outline" onClick={() => onOpenChange(false)} disabled={saving}>
            Cancel
          </Button>
          <Button type="button" onClick={submit} disabled={saving}>
            {saving && <Loader2 className="mr-1.5 h-4 w-4 animate-spin" />}
            {initial ? "Save item" : "Add item"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
