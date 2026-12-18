import { useEffect, useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { AlertCircle, ArrowLeft, ArrowRight, Loader2, Pencil, Plus, Trash2, User } from "lucide-react";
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
import { Skeleton } from "@/components/ui/skeleton";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import { supabase } from "@/lib/supabase/client";
import { deleteRow, logActivity, upsertRow, useSupabaseList } from "@/lib/cms/api";
import type { PersonRow } from "@/lib/cms/types";

export const Route = createFileRoute("/admin/people")({
  component: PeoplePage,
});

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

type PersonForm = { name: string; role: string; bio: string; photo_url: string; published: boolean };

function PeoplePage() {
  const { data, loading, error, refetch } = useSupabaseList<PersonRow>("people", {
    orderBy: "sort_order",
    ascending: true,
  });
  const [busy, setBusy] = useState(false);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editing, setEditing] = useState<PersonRow | null>(null);
  const [toDelete, setToDelete] = useState<PersonRow | null>(null);

  const openNew = () => {
    setEditing(null);
    setDialogOpen(true);
  };
  const openEdit = (row: PersonRow) => {
    setEditing(row);
    setDialogOpen(true);
  };

  const savePerson = async (v: PersonForm) => {
    try {
      const payload: Partial<PersonRow> = {
        name: v.name,
        role: v.role,
        bio: v.bio,
        photo_url: v.photo_url,
        published: v.published,
      } as Partial<PersonRow>;
      if (editing) {
        (payload as { id?: string }).id = editing.id;
      } else {
        const max = data.reduce((m, p) => Math.max(m, p.sort_order ?? -1), -1);
        (payload as { sort_order?: number }).sort_order = max + 1;
      }
      const saved = await upsertRow<PersonRow>("people", payload);
      await logActivity({
        action: editing ? "update" : "create",
        entity: "people",
        entityId: saved.id,
        summary: `${editing ? "Updated" : "Added"} profile "${v.name}"`,
      });
      toast.success(editing ? "Profile saved" : "Profile added");
      setDialogOpen(false);
      refetch();
    } catch (e) {
      toast.error(`Could not save profile: ${errMsg(e)}`);
    }
  };

  const togglePublished = async (row: PersonRow, value: boolean) => {
    try {
      await patchRow("people", row.id, { published: value });
      await logActivity({
        action: value ? "publish" : "update",
        entity: "people",
        entityId: row.id,
        summary: `${value ? "Published" : "Unpublished"} profile "${row.name}"`,
      });
      toast.success(value ? `${row.name} is now visible` : `${row.name} is now hidden`);
      refetch();
    } catch (e) {
      toast.error(`Could not update profile: ${errMsg(e)}`);
    }
  };

  const move = async (index: number, dir: -1 | 1) => {
    const target = index + dir;
    if (target < 0 || target >= data.length) return;
    const next = [...data];
    [next[index], next[target]] = [next[target], next[index]];
    setBusy(true);
    try {
      await persistOrder("people", next);
      await logActivity({
        action: "update",
        entity: "people",
        entityId: next[target].id,
        summary: `Reordered people: moved "${next[target].name}" ${dir < 0 ? "earlier" : "later"}`,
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
      await deleteRow("people", row.id);
      await logActivity({
        action: "delete",
        entity: "people",
        entityId: row.id,
        summary: `Deleted profile "${row.name}"`,
      });
      toast.success(`Deleted ${row.name}`);
      setToDelete(null);
      refetch();
    } catch (e) {
      toast.error(`Could not delete profile: ${errMsg(e)}`);
    }
  };

  return (
    <div className="space-y-6">
      <AdminPageHeader
        title="People"
        description="Team and leadership profiles. Use the arrows to change the display order."
        actions={
          <Button onClick={openNew}>
            <Plus className="mr-1.5 h-4 w-4" /> Add person
          </Button>
        }
      />

      {loading && (
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {Array.from({ length: 6 }).map((_, i) => (
            <Skeleton key={i} className="h-72 w-full" />
          ))}
        </div>
      )}

      {error && (
        <Alert variant="destructive">
          <AlertCircle className="h-4 w-4" />
          <AlertTitle>Could not load people</AlertTitle>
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
          <h2 className="text-base font-semibold">No profiles yet</h2>
          <p className="mt-1 text-sm text-muted-foreground">Add the first team member to show on the website.</p>
          <Button className="mt-4" onClick={openNew}>
            <Plus className="mr-1.5 h-4 w-4" /> Add person
          </Button>
        </div>
      )}

      {!loading && !error && data.length > 0 && (
        <ul className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {data.map((p, index) => (
            <li key={p.id} className="flex flex-col overflow-hidden rounded-lg border bg-white">
              <div className="relative aspect-[4/3] w-full bg-muted">
                {p.photo_url ? (
                  <img src={p.photo_url} alt={p.name} className="h-full w-full object-cover" loading="lazy" />
                ) : (
                  <div className="flex h-full w-full items-center justify-center text-muted-foreground">
                    <User className="h-10 w-10" />
                  </div>
                )}
                {!p.published && (
                  <Badge variant="secondary" className="absolute left-2 top-2">
                    Hidden
                  </Badge>
                )}
              </div>
              <div className="flex flex-1 flex-col gap-1 p-4">
                <h2 className="font-semibold leading-tight">{p.name}</h2>
                <div className="text-sm text-muted-foreground">{p.role}</div>
                {p.bio && <p className="mt-2 line-clamp-4 text-sm">{p.bio}</p>}
              </div>
              <div className="flex items-center justify-between gap-2 border-t bg-muted/30 px-3 py-2">
                <label className="flex items-center gap-2 text-xs text-muted-foreground">
                  <Switch
                    checked={p.published}
                    onCheckedChange={(v) => togglePublished(p, v)}
                    aria-label={`Published: ${p.name}`}
                  />
                  Published
                </label>
                <div className="flex items-center gap-0.5">
                  <Button
                    type="button"
                    size="icon"
                    variant="ghost"
                    className="h-8 w-8"
                    disabled={busy || index === 0}
                    onClick={() => move(index, -1)}
                    aria-label={`Move ${p.name} earlier`}
                  >
                    <ArrowLeft className="h-4 w-4" />
                  </Button>
                  <Button
                    type="button"
                    size="icon"
                    variant="ghost"
                    className="h-8 w-8"
                    disabled={busy || index === data.length - 1}
                    onClick={() => move(index, 1)}
                    aria-label={`Move ${p.name} later`}
                  >
                    <ArrowRight className="h-4 w-4" />
                  </Button>
                  <Button
                    type="button"
                    size="icon"
                    variant="ghost"
                    className="h-8 w-8"
                    onClick={() => openEdit(p)}
                    aria-label={`Edit ${p.name}`}
                  >
                    <Pencil className="h-4 w-4" />
                  </Button>
                  <Button
                    type="button"
                    size="icon"
                    variant="ghost"
                    className="h-8 w-8 text-destructive hover:text-destructive"
                    onClick={() => setToDelete(p)}
                    aria-label={`Delete ${p.name}`}
                  >
                    <Trash2 className="h-4 w-4" />
                  </Button>
                </div>
              </div>
            </li>
          ))}
        </ul>
      )}

      <PersonDialog open={dialogOpen} onOpenChange={setDialogOpen} initial={editing} onSave={savePerson} />

      <ConfirmDialog
        open={toDelete !== null}
        onOpenChange={(o) => {
          if (!o) setToDelete(null);
        }}
        title={`Delete ${toDelete?.name ?? "this profile"}?`}
        description="This permanently removes the profile from the website. This cannot be undone."
        confirmLabel="Delete profile"
        destructive
        onConfirm={confirmDelete}
      />
    </div>
  );
}

function PersonDialog({
  open,
  onOpenChange,
  initial,
  onSave,
}: {
  open: boolean;
  onOpenChange: (o: boolean) => void;
  initial: PersonRow | null;
  onSave: (v: PersonForm) => Promise<void>;
}) {
  const [name, setName] = useState("");
  const [role, setRole] = useState("");
  const [bio, setBio] = useState("");
  const [photo, setPhoto] = useState("");
  const [published, setPublished] = useState(true);
  const [submitted, setSubmitted] = useState(false);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (open) {
      setName(initial?.name ?? "");
      setRole(initial?.role ?? "");
      setBio(initial?.bio ?? "");
      setPhoto(initial?.photo_url ?? "");
      setPublished(initial?.published ?? true);
      setSubmitted(false);
      setSaving(false);
    }
  }, [open, initial]);

  const submit = async () => {
    setSubmitted(true);
    if (!name.trim() || !role.trim()) return;
    setSaving(true);
    try {
      await onSave({ name: name.trim(), role: role.trim(), bio: bio.trim(), photo_url: photo, published });
    } finally {
      setSaving(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-xl">
        <DialogHeader>
          <DialogTitle>{initial ? "Edit profile" : "Add person"}</DialogTitle>
          <DialogDescription>Details shown on the website People page.</DialogDescription>
        </DialogHeader>
        <div className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Name" error={submitted && !name.trim() ? "Name is required." : undefined}>
              <Input value={name} onChange={(e) => setName(e.target.value)} />
            </Field>
            <Field label="Role" error={submitted && !role.trim() ? "Role is required." : undefined}>
              <Input value={role} onChange={(e) => setRole(e.target.value)} placeholder="e.g. Operations Director" />
            </Field>
          </div>
          <Field label="Bio">
            <Textarea rows={5} value={bio} onChange={(e) => setBio(e.target.value)} />
          </Field>
          <ImageField label="Photo" value={photo} onChange={setPhoto} />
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
            {initial ? "Save profile" : "Add person"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
