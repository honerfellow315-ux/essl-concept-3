import { useMemo, useState } from "react";
import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { AlertCircle, ArrowLeft, Check, Mail, Trash2 } from "lucide-react";

import { AdminPageHeader } from "@/components/admin/page-header";
import { ConfirmDialog } from "@/components/admin/confirm-dialog";
import { StatusBadge } from "@/components/admin/status-badge";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { supabase } from "@/lib/supabase/client";
import { useAuth } from "@/lib/cms/auth";
import { deleteRow, logActivity, useSupabaseList } from "@/lib/cms/api";
import { enquiryReference } from "@/lib/cms/enquiries.functions";
import type { EnquiryNoteRow, EnquiryRow, EnquiryStatus, ProfileRow } from "@/lib/cms/types";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/admin/enquiries/$id")({
  component: EnquiryDetailPage,
});

const STEPS: { value: EnquiryStatus; label: string }[] = [
  { value: "new", label: "New" },
  { value: "in_progress", label: "In progress" },
  { value: "contacted", label: "Contacted" },
  { value: "completed", label: "Completed" },
];

function formatDateTime(iso: string): string {
  return new Date(iso).toLocaleString("en-GB", { day: "2-digit", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" });
}

function EnquiryDetailPage() {
  const { id } = Route.useParams();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { user, isSuperAdmin } = useAuth();

  const [noteText, setNoteText] = useState("");
  const [savingNote, setSavingNote] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [noteToDelete, setNoteToDelete] = useState<EnquiryNoteRow | null>(null);

  const enquiryKey = ["admin-enquiry", id];
  const notesKey = ["admin-enquiry-notes", id];

  const enquiryQuery = useQuery({
    queryKey: enquiryKey,
    queryFn: async () => {
      const { data, error } = await supabase.from("enquiries").select("*").eq("id", id).maybeSingle();
      if (error) throw new Error(error.message);
      return (data as EnquiryRow | null) ?? null;
    },
  });

  const notesQuery = useQuery({
    queryKey: notesKey,
    queryFn: async () => {
      const { data, error } = await supabase.from("enquiry_notes").select("*").eq("enquiry_id", id).order("created_at", { ascending: false });
      if (error) throw new Error(error.message);
      return (data ?? []) as EnquiryNoteRow[];
    },
  });

  const { data: profiles } = useSupabaseList<ProfileRow>("profiles");
  const staff = useMemo(() => profiles.filter((p) => p.is_active), [profiles]);

  const enquiry = enquiryQuery.data;
  const reference = enquiryReference(id);

  const refreshEnquiry = () => {
    void queryClient.invalidateQueries({ queryKey: enquiryKey });
    void queryClient.invalidateQueries({ queryKey: ["admin-enquiries"] });
  };

  const setStatus = async (status: EnquiryStatus) => {
    if (!enquiry || enquiry.status === status) return;
    const { error } = await supabase.from("enquiries").update({ status }).eq("id", id);
    if (error) {
      toast.error(`Could not update status: ${error.message}`);
      return;
    }
    await logActivity({
      action: "update",
      entity: "enquiries",
      entityId: id,
      summary: `Enquiry ${reference} status ${enquiry.status} → ${status}`,
      meta: { from: enquiry.status, to: status },
    });
    toast.success("Status updated");
    refreshEnquiry();
  };

  const assign = async (value: string) => {
    if (!enquiry) return;
    const assignedTo = value === "none" ? null : value;
    const { error } = await supabase.from("enquiries").update({ assigned_to: assignedTo }).eq("id", id);
    if (error) {
      toast.error(`Could not assign: ${error.message}`);
      return;
    }
    const target = staff.find((p) => p.id === assignedTo);
    await logActivity({
      action: "update",
      entity: "enquiries",
      entityId: id,
      summary: assignedTo ? `Enquiry ${reference} assigned to ${target?.full_name || target?.email || assignedTo}` : `Enquiry ${reference} unassigned`,
      meta: { assigned_to: assignedTo },
    });
    toast.success(assignedTo ? "Enquiry assigned" : "Enquiry unassigned");
    refreshEnquiry();
  };

  const addNote = async () => {
    const text = noteText.trim();
    if (!text || !user) return;
    setSavingNote(true);
    const { error } = await supabase.from("enquiry_notes").insert({
      enquiry_id: id,
      author_id: user.id,
      author_email: user.email ?? "",
      note: text,
    });
    setSavingNote(false);
    if (error) {
      toast.error(`Could not add note: ${error.message}`);
      return;
    }
    await logActivity({ action: "create", entity: "enquiry_notes", entityId: id, summary: `Added note to enquiry ${reference}` });
    setNoteText("");
    toast.success("Note added");
    void queryClient.invalidateQueries({ queryKey: notesKey });
  };

  const removeNote = async () => {
    if (!noteToDelete) return;
    try {
      await deleteRow("enquiry_notes", noteToDelete.id);
      await logActivity({ action: "delete", entity: "enquiry_notes", entityId: noteToDelete.id, summary: `Deleted note on enquiry ${reference}` });
      toast.success("Note deleted");
      void queryClient.invalidateQueries({ queryKey: notesKey });
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not delete note");
    } finally {
      setNoteToDelete(null);
    }
  };

  const removeEnquiry = async () => {
    try {
      await deleteRow("enquiries", id);
      await logActivity({ action: "delete", entity: "enquiries", entityId: id, summary: `Deleted enquiry ${reference}` });
      toast.success("Enquiry deleted");
      void queryClient.invalidateQueries({ queryKey: ["admin-enquiries"] });
      await navigate({ to: "/admin/enquiries" });
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not delete enquiry");
    }
  };

  const back = (
    <Button asChild variant="ghost" size="sm">
      <Link to="/admin/enquiries">
        <ArrowLeft className="mr-1 h-4 w-4" /> All enquiries
      </Link>
    </Button>
  );

  if (enquiryQuery.isLoading) {
    return (
      <div className="space-y-4">
        {back}
        <Skeleton className="h-10 w-64" />
        <Skeleton className="h-16 w-full" />
        <Skeleton className="h-64 w-full" />
      </div>
    );
  }

  if (enquiryQuery.error) {
    return (
      <div className="space-y-4">
        {back}
        <div role="alert" className="flex items-center justify-between gap-3 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-800">
          <span className="flex items-center gap-2">
            <AlertCircle className="h-4 w-4" /> Could not load enquiry: {enquiryQuery.error instanceof Error ? enquiryQuery.error.message : "Unknown error"}
          </span>
          <Button size="sm" variant="outline" onClick={() => enquiryQuery.refetch()}>
            Retry
          </Button>
        </div>
      </div>
    );
  }

  if (!enquiry) {
    return (
      <div className="space-y-4">
        {back}
        <div className="rounded-xl border bg-white p-8 text-center">
          <h2 className="text-lg font-semibold">Enquiry not found</h2>
          <p className="mt-1 text-sm text-slate-500">It may have been deleted.</p>
        </div>
      </div>
    );
  }

  const extra = (enquiry.extra ?? {}) as Record<string, unknown>;
  const postcode = typeof extra.postcode === "string" ? extra.postcode : "";
  const stepIndex = STEPS.findIndex((s) => s.value === enquiry.status);
  const replySubject = `Re: your enquiry to ESSL (${reference})`;

  const fields: { label: string; value: string }[] = [
    { label: "Name", value: enquiry.name },
    { label: "Email", value: enquiry.email },
    { label: "Phone", value: enquiry.phone ?? "" },
    { label: "Company", value: enquiry.company ?? "" },
    { label: "Service", value: enquiry.service ?? "" },
    { label: "Site postcode", value: postcode },
    { label: "Source page", value: enquiry.source_page ?? "" },
    { label: "Received", value: formatDateTime(enquiry.created_at) },
  ];

  return (
    <div className="space-y-5">
      {back}
      <AdminPageHeader
        title={`Enquiry ${reference}`}
        description={`${enquiry.kind === "quote" ? "Quote request" : "Contact enquiry"} from ${enquiry.name}`}
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <StatusBadge status={enquiry.status} />
            <Button asChild variant="outline">
              <a href={`mailto:${enquiry.email}?subject=${encodeURIComponent(replySubject)}`}>
                <Mail className="mr-2 h-4 w-4" /> Reply by email
              </a>
            </Button>
            {isSuperAdmin && (
              <Button variant="destructive" onClick={() => setConfirmDelete(true)}>
                <Trash2 className="mr-2 h-4 w-4" /> Delete
              </Button>
            )}
          </div>
        }
      />

      <ol className="grid gap-2 rounded-xl border bg-white p-3 sm:grid-cols-4" aria-label="Enquiry progress">
        {STEPS.map((s, i) => {
          const done = i < stepIndex;
          const current = i === stepIndex;
          return (
            <li key={s.value}>
              <button
                type="button"
                onClick={() => void setStatus(s.value)}
                aria-current={current ? "step" : undefined}
                className={cn(
                  "flex w-full items-center gap-2 rounded-lg border px-3 py-2 text-left text-sm transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#21c7e9]",
                  current && "border-[#21c7e9] bg-[#21c7e9]/10 font-semibold text-[#101b3d]",
                  done && "border-emerald-200 bg-emerald-50 text-emerald-800",
                  !current && !done && "border-slate-200 text-slate-600 hover:bg-slate-50",
                )}
              >
                <span
                  className={cn(
                    "flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-xs",
                    done ? "bg-emerald-600 text-white" : current ? "bg-[#101b3d] text-white" : "bg-slate-200 text-slate-600",
                  )}
                >
                  {done ? <Check className="h-3.5 w-3.5" /> : i + 1}
                </span>
                {s.label}
              </button>
            </li>
          );
        })}
      </ol>

      <div className="grid gap-5 lg:grid-cols-3">
        <div className="space-y-5 lg:col-span-2">
          <section className="rounded-xl border bg-white p-5">
            <h2 className="mb-3 text-base font-semibold text-[#101b3d]">Submitted details</h2>
            <dl className="grid gap-x-6 gap-y-3 sm:grid-cols-2">
              {fields
                .filter((f) => f.value)
                .map((f) => (
                  <div key={f.label}>
                    <dt className="text-xs uppercase tracking-wide text-slate-500">{f.label}</dt>
                    <dd className="break-words text-sm text-slate-900">
                      {f.label === "Email" ? (
                        <a className="text-[#0a6f86] underline" href={`mailto:${f.value}`}>
                          {f.value}
                        </a>
                      ) : f.label === "Phone" ? (
                        <a className="text-[#0a6f86] underline" href={`tel:${f.value.replace(/\s+/g, "")}`}>
                          {f.value}
                        </a>
                      ) : (
                        f.value
                      )}
                    </dd>
                  </div>
                ))}
            </dl>
            <div className="mt-4 border-t pt-4">
              <h3 className="text-xs uppercase tracking-wide text-slate-500">Message</h3>
              <p className="mt-1 whitespace-pre-wrap text-sm leading-relaxed text-slate-900">{enquiry.message}</p>
            </div>
          </section>

          <section className="rounded-xl border bg-white p-5">
            <h2 className="mb-3 text-base font-semibold text-[#101b3d]">Internal notes</h2>
            <div className="space-y-2">
              <Textarea
                aria-label="New internal note"
                placeholder="Add a note for your team (not visible to the enquirer)"
                rows={3}
                value={noteText}
                onChange={(e) => setNoteText(e.target.value)}
              />
              <div className="flex justify-end">
                <Button onClick={() => void addNote()} disabled={savingNote || noteText.trim().length === 0}>
                  {savingNote ? "Saving…" : "Add note"}
                </Button>
              </div>
            </div>

            <div className="mt-4 space-y-3">
              {notesQuery.isLoading && (
                <>
                  <Skeleton className="h-16 w-full" />
                  <Skeleton className="h-16 w-full" />
                </>
              )}
              {notesQuery.error && (
                <p role="alert" className="text-sm text-red-700">
                  Could not load notes: {notesQuery.error instanceof Error ? notesQuery.error.message : "Unknown error"}
                </p>
              )}
              {!notesQuery.isLoading && !notesQuery.error && (notesQuery.data ?? []).length === 0 && (
                <p className="text-sm text-slate-500">No notes yet.</p>
              )}
              {(notesQuery.data ?? []).map((n) => (
                <article key={n.id} className="rounded-lg border border-slate-200 bg-slate-50 p-3">
                  <div className="flex items-center justify-between gap-2 text-xs text-slate-500">
                    <span>
                      {n.author_email} · {formatDateTime(n.created_at)}
                    </span>
                    {user?.id === n.author_id && (
                      <Button variant="ghost" size="sm" className="h-7 px-2 text-red-700" onClick={() => setNoteToDelete(n)} aria-label="Delete note">
                        <Trash2 className="h-3.5 w-3.5" />
                      </Button>
                    )}
                  </div>
                  <p className="mt-1 whitespace-pre-wrap text-sm text-slate-900">{n.note}</p>
                </article>
              ))}
            </div>
          </section>
        </div>

        <aside className="space-y-5">
          <section className="rounded-xl border bg-white p-5">
            <h2 className="mb-3 text-base font-semibold text-[#101b3d]">Status</h2>
            <Select value={enquiry.status} onValueChange={(v) => void setStatus(v as EnquiryStatus)}>
              <SelectTrigger aria-label="Status">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {STEPS.map((s) => (
                  <SelectItem key={s.value} value={s.value}>
                    {s.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </section>

          <section className="rounded-xl border bg-white p-5">
            <h2 className="mb-3 text-base font-semibold text-[#101b3d]">Assigned to</h2>
            <Select value={enquiry.assigned_to ?? "none"} onValueChange={(v) => void assign(v)}>
              <SelectTrigger aria-label="Assign to staff member">
                <SelectValue placeholder="Unassigned" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="none">Unassigned</SelectItem>
                {staff.map((p) => (
                  <SelectItem key={p.id} value={p.id}>
                    {p.full_name || p.email}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </section>
        </aside>
      </div>

      <ConfirmDialog
        open={confirmDelete}
        onOpenChange={setConfirmDelete}
        title="Delete this enquiry?"
        description={`Enquiry ${reference} and all its notes will be permanently deleted. This cannot be undone.`}
        confirmLabel="Delete enquiry"
        destructive
        onConfirm={removeEnquiry}
      />
      <ConfirmDialog
        open={noteToDelete !== null}
        onOpenChange={(o) => {
          if (!o) setNoteToDelete(null);
        }}
        title="Delete this note?"
        description="The note will be permanently removed."
        confirmLabel="Delete note"
        destructive
        onConfirm={removeNote}
      />
    </div>
  );
}
