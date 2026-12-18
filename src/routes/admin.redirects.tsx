import { useMemo, useRef, useState, type ChangeEvent } from "react";
import { createFileRoute } from "@tanstack/react-router";
import Papa from "papaparse";
import { Download, Loader2, Pencil, Plus, Search, Trash2, Upload } from "lucide-react";
import { toast } from "sonner";

import { AdminPageHeader } from "@/components/admin/page-header";
import { DataTable } from "@/components/admin/data-table";
import { ConfirmDialog } from "@/components/admin/confirm-dialog";
import { Field } from "@/components/admin/field";
import { RequireRole } from "@/components/admin/require-role";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { supabase } from "@/lib/supabase/client";
import { deleteRow, logActivity, upsertRow, useSupabaseList } from "@/lib/cms/api";
import { normalisePath, validateRedirect, type RedirectLike } from "@/lib/cms/seo-utils";
import type { RedirectRow } from "@/lib/cms/types";

export const Route = createFileRoute("/admin/redirects")({
  component: () => (
    <RequireRole role="super_admin">
      <RedirectsPage />
    </RequireRole>
  ),
});

type FormState = { from_path: string; to_path: string; status_code: 301 | 302; enabled: boolean };
const EMPTY_FORM: FormState = { from_path: "", to_path: "", status_code: 301, enabled: true };

type ImportCandidate = { line: number; from_path: string; to_path: string; status_code: number; enabled: boolean };
type ImportPreview = { fileName: string; valid: ImportCandidate[]; errors: { line: number; message: string }[] };

const toBool = (v: unknown): boolean => {
  if (typeof v === "boolean") return v;
  const s = String(v ?? "").trim().toLowerCase();
  if (s === "") return true; // default
  return ["true", "1", "yes", "y", "enabled"].includes(s);
};

function RedirectsPage() {
  const list = useSupabaseList<RedirectRow>("redirects", { orderBy: "created_at", ascending: false });
  const fileRef = useRef<HTMLInputElement>(null);

  const [search, setSearch] = useState("");
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editing, setEditing] = useState<RedirectRow | null>(null);
  const [form, setForm] = useState<FormState>(EMPTY_FORM);
  const [formErrors, setFormErrors] = useState<{ from?: string; to?: string; general?: string }>({});
  const [saving, setSaving] = useState(false);
  const [toDelete, setToDelete] = useState<RedirectRow | null>(null);
  const [preview, setPreview] = useState<ImportPreview | null>(null);
  const [importing, setImporting] = useState(false);

  const existing: RedirectLike[] = list.data;

  const rows = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return list.data;
    return list.data.filter((r) => r.from_path.toLowerCase().includes(q) || r.to_path.toLowerCase().includes(q));
  }, [list.data, search]);

  /* ---------- create / edit ---------- */
  const openCreate = () => {
    setEditing(null);
    setForm(EMPTY_FORM);
    setFormErrors({});
    setDialogOpen(true);
  };

  const openEdit = (row: RedirectRow) => {
    setEditing(row);
    setForm({
      from_path: row.from_path,
      to_path: row.to_path,
      status_code: row.status_code === 302 ? 302 : 301,
      enabled: row.enabled,
    });
    setFormErrors({});
    setDialogOpen(true);
  };

  const submit = async () => {
    const errs = validateRedirect(form, existing, editing?.id ?? null);
    setFormErrors(errs);
    if (errs.from || errs.to || errs.general) return;

    setSaving(true);
    try {
      const payload = {
        ...(editing ? { id: editing.id } : {}),
        from_path: normalisePath(form.from_path),
        to_path: normalisePath(form.to_path),
        status_code: form.status_code,
        enabled: form.enabled,
      } as Partial<RedirectRow>;
      const saved = await upsertRow<RedirectRow>("redirects", payload, { onConflict: "id" });
      await logActivity({
        action: editing ? "update" : "create",
        entity: "redirects",
        entityId: saved.id,
        summary: `${editing ? "Updated" : "Created"} redirect ${payload.from_path} → ${payload.to_path} (${form.status_code})`,
        meta: { from_path: payload.from_path, to_path: payload.to_path, status_code: form.status_code, enabled: form.enabled },
      });
      toast.success(editing ? "Redirect updated." : "Redirect created.");
      setDialogOpen(false);
      list.refetch();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not save the redirect.");
    } finally {
      setSaving(false);
    }
  };

  const toggleEnabled = async (row: RedirectRow, enabled: boolean) => {
    if (enabled) {
      const errs = validateRedirect({ from_path: row.from_path, to_path: row.to_path, status_code: row.status_code ?? 301, enabled }, existing, row.id);
      if (errs.to || errs.from) {
        toast.error(errs.to ?? errs.from ?? "This redirect cannot be enabled.");
        return;
      }
    }
    try {
      await upsertRow<RedirectRow>("redirects", { id: row.id, enabled } as Partial<RedirectRow>, { onConflict: "id" });
      await logActivity({
        action: "update",
        entity: "redirects",
        entityId: row.id,
        summary: `${enabled ? "Enabled" : "Disabled"} redirect ${row.from_path} → ${row.to_path}`,
        meta: { enabled },
      });
      toast.success(enabled ? "Redirect enabled." : "Redirect disabled.");
      list.refetch();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not update the redirect.");
    }
  };

  const confirmDelete = async () => {
    if (!toDelete) return;
    try {
      await deleteRow("redirects", toDelete.id);
      await logActivity({
        action: "delete",
        entity: "redirects",
        entityId: toDelete.id,
        summary: `Deleted redirect ${toDelete.from_path} → ${toDelete.to_path}`,
        meta: { from_path: toDelete.from_path, to_path: toDelete.to_path },
      });
      toast.success("Redirect deleted.");
      setToDelete(null);
      list.refetch();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not delete the redirect.");
    }
  };

  /* ---------- CSV export ---------- */
  const exportCsv = async () => {
    const source = rows;
    if (source.length === 0) {
      toast.error("There are no redirects to export.");
      return;
    }
    const csv = Papa.unparse(
      source.map((r) => ({ from_path: r.from_path, to_path: r.to_path, status_code: r.status_code ?? 301, enabled: r.enabled })),
      { columns: ["from_path", "to_path", "status_code", "enabled"] },
    );
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `redirects-${new Date().toISOString().slice(0, 10)}.csv`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
    toast.success(`Exported ${source.length} redirect${source.length === 1 ? "" : "s"}.`);
    try {
      await logActivity({ action: "export", entity: "redirects", summary: `Exported ${source.length} redirects to CSV`, meta: { count: source.length } });
    } catch {
      /* logging must not break the download */
    }
  };

  /* ---------- CSV import ---------- */
  const onFileChosen = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;

    Papa.parse<Record<string, string>>(file, {
      header: true,
      skipEmptyLines: "greedy",
      transformHeader: (h) => h.trim().toLowerCase().replace(/\s+/g, "_"),
      complete: (result) => {
        const fields = result.meta.fields ?? [];
        if (!fields.includes("from_path") || !fields.includes("to_path")) {
          toast.error('CSV must have "from_path" and "to_path" columns.');
          return;
        }

        const valid: ImportCandidate[] = [];
        const errors: ImportPreview["errors"] = [];
        // Running set: existing rows (minus ones being overwritten) + rows accepted so far.
        const working: RedirectLike[] = [...existing];
        const seenInFile = new Set<string>();

        result.data.forEach((raw, i) => {
          const line = i + 2; // header is line 1
          const from = normalisePath(raw.from_path ?? "");
          const to = normalisePath(raw.to_path ?? "");
          const statusRaw = (raw.status_code ?? "").toString().trim();
          const status_code = statusRaw === "" ? 301 : Number(statusRaw);
          const enabled = toBool(raw.enabled);

          if (seenInFile.has(from)) {
            errors.push({ line, message: `Duplicate "from_path" ${from} in this file.` });
            return;
          }

          // Rows that already exist for this path are overwritten, so exclude them from the duplicate check.
          const match = working.find((r) => normalisePath(r.from_path) === from);
          const against = match ? working.filter((r) => r !== match) : working;
          const errs = validateRedirect({ from_path: from, to_path: to, status_code, enabled }, against, null);
          const message = errs.from ?? errs.to ?? errs.general;
          if (message) {
            errors.push({ line, message });
            return;
          }

          seenInFile.add(from);
          if (match) working.splice(working.indexOf(match), 1);
          working.push({ from_path: from, to_path: to, enabled });
          valid.push({ line, from_path: from, to_path: to, status_code, enabled });
        });

        if (valid.length === 0 && errors.length === 0) {
          toast.error("The file has no rows to import.");
          return;
        }
        setPreview({ fileName: file.name, valid, errors });
      },
      error: (err) => toast.error(`Could not read the file: ${err.message}`),
    });
  };

  const confirmImport = async () => {
    if (!preview || preview.valid.length === 0) return;
    setImporting(true);
    try {
      const payload = preview.valid.map((r) => ({
        from_path: r.from_path,
        to_path: r.to_path,
        status_code: r.status_code,
        enabled: r.enabled,
      }));
      const { error } = await supabase.from("redirects").upsert(payload, { onConflict: "from_path" });
      if (error) throw new Error(error.message);

      await logActivity({
        action: "create",
        entity: "redirects",
        summary: `Imported ${payload.length} redirects from CSV (${preview.fileName})`,
        meta: { imported: payload.length, skipped: preview.errors.length },
      });
      toast.success(`Imported ${payload.length} redirect${payload.length === 1 ? "" : "s"}.`);
      setPreview(null);
      list.refetch();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Import failed.");
    } finally {
      setImporting(false);
    }
  };

  return (
    <div className="space-y-6">
      <AdminPageHeader
        title="Redirects"
        description="Send visitors from old addresses to the right page. Use 301 for permanent moves and 302 for temporary ones."
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <input ref={fileRef} type="file" accept=".csv,text/csv" className="hidden" onChange={onFileChosen} />
            <Button variant="outline" onClick={() => fileRef.current?.click()}>
              <Upload className="mr-2 h-4 w-4" /> Import CSV
            </Button>
            <Button variant="outline" onClick={() => void exportCsv()} disabled={list.loading || rows.length === 0}>
              <Download className="mr-2 h-4 w-4" /> Export CSV
            </Button>
            <Button onClick={openCreate}>
              <Plus className="mr-2 h-4 w-4" /> New redirect
            </Button>
          </div>
        }
      />

      <div className="relative sm:max-w-sm">
        <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
        <Input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search paths" className="pl-9" aria-label="Search redirects" />
      </div>

      {list.error ? (
        <div role="alert" className="flex items-center justify-between gap-4 rounded-lg border border-red-200 bg-red-50 p-4 text-sm text-red-800">
          <span>Could not load redirects: {list.error}</span>
          <Button variant="outline" size="sm" onClick={() => list.refetch()}>
            Try again
          </Button>
        </div>
      ) : (
        <DataTable<RedirectRow>
          loading={list.loading}
          rows={rows}
          emptyTitle={search.trim() ? "No matching redirects" : "No redirects yet"}
          emptyText={search.trim() ? "Try a different search." : "Add a redirect or import a CSV to get started."}
          onRowClick={openEdit}
          columns={[
            { key: "from_path", header: "From", render: (r) => <code className="break-all text-sm">{r.from_path}</code> },
            { key: "to_path", header: "To", render: (r) => <code className="break-all text-sm">{r.to_path}</code> },
            {
              key: "status_code",
              header: "Type",
              render: (r) => <Badge variant="secondary">{r.status_code === 302 ? "302 Temporary" : "301 Permanent"}</Badge>,
            },
            {
              key: "enabled",
              header: "Enabled",
              render: (r) => (
                <span onClick={(e) => e.stopPropagation()}>
                  <Switch checked={r.enabled} onCheckedChange={(v) => void toggleEnabled(r, v)} aria-label={`Enable redirect from ${r.from_path}`} />
                </span>
              ),
            },
            {
              key: "actions",
              header: "",
              className: "w-24 text-right",
              render: (r) => (
                <div className="flex justify-end gap-1" onClick={(e) => e.stopPropagation()}>
                  <Button variant="ghost" size="icon" aria-label="Edit redirect" onClick={() => openEdit(r)}>
                    <Pencil className="h-4 w-4" />
                  </Button>
                  <Button variant="ghost" size="icon" aria-label="Delete redirect" className="text-red-600 hover:text-red-700" onClick={() => setToDelete(r)}>
                    <Trash2 className="h-4 w-4" />
                  </Button>
                </div>
              ),
            },
          ]}
        />
      )}

      {/* create / edit */}
      <Dialog open={dialogOpen} onOpenChange={(o) => !saving && setDialogOpen(o)}>
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle>{editing ? "Edit redirect" : "New redirect"}</DialogTitle>
            <DialogDescription>Paths must start with “/”, for example /old-page.</DialogDescription>
          </DialogHeader>
          <div className="space-y-4">
            <Field label="From path" error={formErrors.from}>
              <Input value={form.from_path} onChange={(e) => setForm({ ...form, from_path: e.target.value })} placeholder="/old-page" autoFocus />
            </Field>
            <Field label="To path" error={formErrors.to}>
              <Input value={form.to_path} onChange={(e) => setForm({ ...form, to_path: e.target.value })} placeholder="/new-page" />
            </Field>
            <Field label="Redirect type" error={formErrors.general}>
              <Select value={String(form.status_code)} onValueChange={(v) => setForm({ ...form, status_code: v === "302" ? 302 : 301 })}>
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="301">301 – Permanent</SelectItem>
                  <SelectItem value="302">302 – Temporary</SelectItem>
                </SelectContent>
              </Select>
            </Field>
            <label className="flex items-center gap-3 text-sm">
              <Switch checked={form.enabled} onCheckedChange={(v) => setForm({ ...form, enabled: v })} />
              Enabled
            </label>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setDialogOpen(false)} disabled={saving}>
              Cancel
            </Button>
            <Button onClick={() => void submit()} disabled={saving}>
              {saving && <Loader2 className="mr-2 h-4 w-4 animate-spin" />} {editing ? "Save changes" : "Create redirect"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* import preview */}
      <Dialog open={!!preview} onOpenChange={(o) => !o && !importing && setPreview(null)}>
        <DialogContent className="max-w-xl">
          <DialogHeader>
            <DialogTitle>Import preview</DialogTitle>
            <DialogDescription>
              {preview?.fileName}. Columns: from_path, to_path, status_code (301 or 302, default 301), enabled (default true). Existing redirects with the same from_path are overwritten.
            </DialogDescription>
          </DialogHeader>
          {preview && (
            <div className="space-y-3 text-sm">
              <p>
                <strong className="text-emerald-600">{preview.valid.length}</strong> ready to import
                {preview.errors.length > 0 && (
                  <>
                    , <strong className="text-red-600">{preview.errors.length}</strong> will be skipped
                  </>
                )}
                .
              </p>
              {preview.errors.length > 0 && (
                <ul className="max-h-48 space-y-1 overflow-y-auto rounded-lg border border-red-200 bg-red-50 p-3 text-red-800">
                  {preview.errors.slice(0, 100).map((e) => (
                    <li key={`${e.line}-${e.message}`}>
                      Line {e.line}: {e.message}
                    </li>
                  ))}
                  {preview.errors.length > 100 && <li>…and {preview.errors.length - 100} more.</li>}
                </ul>
              )}
            </div>
          )}
          <DialogFooter>
            <Button variant="outline" onClick={() => setPreview(null)} disabled={importing}>
              Cancel
            </Button>
            <Button onClick={() => void confirmImport()} disabled={importing || !preview || preview.valid.length === 0}>
              {importing && <Loader2 className="mr-2 h-4 w-4 animate-spin" />} Import {preview?.valid.length ?? 0} redirects
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <ConfirmDialog
        open={!!toDelete}
        onOpenChange={(o) => !o && setToDelete(null)}
        title="Delete this redirect?"
        description={toDelete ? `${toDelete.from_path} will no longer redirect to ${toDelete.to_path}.` : undefined}
        confirmLabel="Delete redirect"
        destructive
        onConfirm={confirmDelete}
      />
    </div>
  );
}
