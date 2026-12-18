import { useEffect, useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { AlertCircle, Loader2, Pencil, Plus, Trash2 } from "lucide-react";
import { toast } from "sonner";

import { AdminPageHeader } from "@/components/admin/page-header";
import { ConfirmDialog } from "@/components/admin/confirm-dialog";
import { Field } from "@/components/admin/field";
import { SortableList } from "@/components/admin/sortable-list";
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
import type { FaqRow } from "@/lib/cms/types";

export const Route = createFileRoute("/admin/faqs")({
  component: GlobalFaqsPage,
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

async function nextGlobalSortOrder(): Promise<number> {
  const { data, error } = await supabase
    .from("faqs")
    .select("sort_order")
    .eq("scope", "global")
    .order("sort_order", { ascending: false })
    .limit(1);
  if (error) throw error;
  const top = data?.[0] as { sort_order?: number | null } | undefined;
  return (top?.sort_order ?? -1) + 1;
}

function GlobalFaqsPage() {
  const { data, loading, error, refetch } = useSupabaseList<FaqRow>("faqs", {
    orderBy: "sort_order",
    ascending: true,
    filters: { scope: "global" },
  });
  const [busy, setBusy] = useState(false);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editing, setEditing] = useState<FaqRow | null>(null);
  const [toDelete, setToDelete] = useState<FaqRow | null>(null);

  const openNew = () => {
    setEditing(null);
    setDialogOpen(true);
  };
  const openEdit = (row: FaqRow) => {
    setEditing(row);
    setDialogOpen(true);
  };

  const saveFaq = async (v: { question: string; answer: string; published: boolean }) => {
    try {
      const payload: Partial<FaqRow> = {
        scope: "global",
        service_id: null,
        question: v.question,
        answer: v.answer,
        published: v.published,
      } as Partial<FaqRow>;
      if (editing) {
        (payload as { id?: string }).id = editing.id;
      } else {
        (payload as { sort_order?: number }).sort_order = await nextGlobalSortOrder();
      }
      const saved = await upsertRow<FaqRow>("faqs", payload);
      await logActivity({
        action: editing ? "update" : "create",
        entity: "faqs",
        entityId: saved.id,
        summary: `${editing ? "Updated" : "Created"} global FAQ: ${v.question}`,
      });
      toast.success(editing ? "FAQ saved" : "FAQ added");
      setDialogOpen(false);
      refetch();
    } catch (e) {
      toast.error(`Could not save FAQ: ${errMsg(e)}`);
    }
  };

  const togglePublished = async (row: FaqRow, value: boolean) => {
    try {
      await patchRow("faqs", row.id, { published: value });
      await logActivity({
        action: value ? "publish" : "update",
        entity: "faqs",
        entityId: row.id,
        summary: `${value ? "Published" : "Unpublished"} global FAQ: ${row.question}`,
      });
      toast.success(value ? "FAQ published" : "FAQ hidden from the website");
      refetch();
    } catch (e) {
      toast.error(`Could not update FAQ: ${errMsg(e)}`);
    }
  };

  const reorder = async (items: FaqRow[]) => {
    setBusy(true);
    try {
      await persistOrder("faqs", items);
      await logActivity({ action: "update", entity: "faqs", summary: "Reordered global FAQs" });
      refetch();
    } catch (e) {
      toast.error(`Could not reorder FAQs: ${errMsg(e)}`);
      refetch();
    } finally {
      setBusy(false);
    }
  };

  const confirmDelete = async () => {
    if (!toDelete) return;
    const row = toDelete;
    try {
      await deleteRow("faqs", row.id);
      await logActivity({
        action: "delete",
        entity: "faqs",
        entityId: row.id,
        summary: `Deleted global FAQ: ${row.question}`,
      });
      toast.success("FAQ deleted");
      setToDelete(null);
      refetch();
    } catch (e) {
      toast.error(`Could not delete FAQ: ${errMsg(e)}`);
    }
  };

  return (
    <div className="space-y-6">
      <AdminPageHeader
        title="FAQs"
        description="General questions shown on the homepage. Each service has its own FAQs, managed inside the service editor."
        actions={
          <Button onClick={openNew}>
            <Plus className="mr-1.5 h-4 w-4" /> New FAQ
          </Button>
        }
      />

      {loading && (
        <div className="space-y-2">
          <Skeleton className="h-20 w-full" />
          <Skeleton className="h-20 w-full" />
          <Skeleton className="h-20 w-full" />
        </div>
      )}

      {error && (
        <Alert variant="destructive">
          <AlertCircle className="h-4 w-4" />
          <AlertTitle>Could not load FAQs</AlertTitle>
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
          <h2 className="text-base font-semibold">No FAQs yet</h2>
          <p className="mt-1 text-sm text-muted-foreground">Add the first question visitors commonly ask.</p>
          <Button className="mt-4" onClick={openNew}>
            <Plus className="mr-1.5 h-4 w-4" /> New FAQ
          </Button>
        </div>
      )}

      {!loading && !error && data.length > 0 && (
        <div className={busy ? "pointer-events-none opacity-60" : undefined}>
          <SortableList<FaqRow>
            items={data}
            onReorder={reorder}
            render={(item) => (
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-2">
                    <span className="font-medium">{item.question}</span>
                    {!item.published && <Badge variant="secondary">Hidden</Badge>}
                  </div>
                  <p className="mt-1 line-clamp-2 text-sm text-muted-foreground">{item.answer}</p>
                </div>
                <div className="flex items-center gap-1">
                  <Switch
                    checked={item.published}
                    onCheckedChange={(v) => togglePublished(item, v)}
                    aria-label={`Published: ${item.question}`}
                  />
                  <Button
                    type="button"
                    size="icon"
                    variant="ghost"
                    className="h-8 w-8"
                    onClick={() => openEdit(item)}
                    aria-label="Edit FAQ"
                  >
                    <Pencil className="h-4 w-4" />
                  </Button>
                  <Button
                    type="button"
                    size="icon"
                    variant="ghost"
                    className="h-8 w-8 text-destructive hover:text-destructive"
                    onClick={() => setToDelete(item)}
                    aria-label="Delete FAQ"
                  >
                    <Trash2 className="h-4 w-4" />
                  </Button>
                </div>
              </div>
            )}
          />
        </div>
      )}

      <FaqDialog open={dialogOpen} onOpenChange={setDialogOpen} initial={editing} onSave={saveFaq} />

      <ConfirmDialog
        open={toDelete !== null}
        onOpenChange={(o) => {
          if (!o) setToDelete(null);
        }}
        title="Delete this FAQ?"
        description={toDelete?.question}
        confirmLabel="Delete FAQ"
        destructive
        onConfirm={confirmDelete}
      />
    </div>
  );
}

function FaqDialog({
  open,
  onOpenChange,
  initial,
  onSave,
}: {
  open: boolean;
  onOpenChange: (o: boolean) => void;
  initial: FaqRow | null;
  onSave: (v: { question: string; answer: string; published: boolean }) => Promise<void>;
}) {
  const [question, setQuestion] = useState("");
  const [answer, setAnswer] = useState("");
  const [published, setPublished] = useState(true);
  const [submitted, setSubmitted] = useState(false);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (open) {
      setQuestion(initial?.question ?? "");
      setAnswer(initial?.answer ?? "");
      setPublished(initial?.published ?? true);
      setSubmitted(false);
      setSaving(false);
    }
  }, [open, initial]);

  const submit = async () => {
    setSubmitted(true);
    if (!question.trim() || !answer.trim()) return;
    setSaving(true);
    try {
      await onSave({ question: question.trim(), answer: answer.trim(), published });
    } finally {
      setSaving(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-xl">
        <DialogHeader>
          <DialogTitle>{initial ? "Edit FAQ" : "New FAQ"}</DialogTitle>
          <DialogDescription>Write the question and its answer as visitors should read them.</DialogDescription>
        </DialogHeader>
        <div className="space-y-4">
          <Field label="Question" error={submitted && !question.trim() ? "Question is required." : undefined}>
            <Input value={question} onChange={(e) => setQuestion(e.target.value)} />
          </Field>
          <Field label="Answer" error={submitted && !answer.trim() ? "Answer is required." : undefined}>
            <Textarea rows={6} value={answer} onChange={(e) => setAnswer(e.target.value)} />
          </Field>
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
            {initial ? "Save FAQ" : "Add FAQ"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
