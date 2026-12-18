import { useEffect, useMemo, useState } from "react";
import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { AlertCircle, ArrowDown, ArrowUp, ExternalLink, Loader2, Pencil, Plus, Save, Trash2 } from "lucide-react";
import { toast } from "sonner";

import { AdminPageHeader } from "@/components/admin/page-header";
import { ConfirmDialog } from "@/components/admin/confirm-dialog";
import { Field } from "@/components/admin/field";
import { ImageField } from "@/components/admin/image-field";
import { StringListEditor } from "@/components/admin/list-editor";
import { SeoFields } from "@/components/admin/seo-fields";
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
import { deleteRow, logActivity, slugify, upsertRow, useSupabaseList } from "@/lib/cms/api";
import type { FaqRow, ServiceRow } from "@/lib/cms/types";

export const Route = createFileRoute("/admin/services/$id")({
  component: ServiceEditorPage,
});

/* ------------------------------------------------------------------ */
/* helpers                                                             */
/* ------------------------------------------------------------------ */

type IncludeItem = { title: string; text: string };

function errMsg(e: unknown): string {
  if (e instanceof Error) return e.message;
  if (e && typeof e === "object" && "message" in e && typeof (e as { message: unknown }).message === "string") {
    return (e as { message: string }).message;
  }
  return "Something went wrong";
}

function asStringArray(v: unknown): string[] {
  return Array.isArray(v) ? v.filter((x): x is string => typeof x === "string") : [];
}

function asIncludes(v: unknown): IncludeItem[] {
  if (!Array.isArray(v)) return [];
  return v
    .filter((x): x is Record<string, unknown> => !!x && typeof x === "object")
    .map((x) => ({
      title: typeof x.title === "string" ? x.title : "",
      text: typeof x.text === "string" ? x.text : "",
    }));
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

async function nextSortOrder(table: string, filters?: Record<string, string>): Promise<number> {
  let q = supabase.from(table).select("sort_order").order("sort_order", { ascending: false }).limit(1);
  if (filters) {
    for (const [k, v] of Object.entries(filters)) q = q.eq(k, v);
  }
  const { data, error } = await q;
  if (error) throw error;
  const top = data?.[0] as { sort_order?: number | null } | undefined;
  return (top?.sort_order ?? -1) + 1;
}

/* ------------------------------------------------------------------ */
/* page                                                                */
/* ------------------------------------------------------------------ */

function ServiceEditorPage() {
  const { id } = Route.useParams();
  if (id === "new") return <ServiceForm key="new" initial={null} />;
  return <ExistingService key={id} id={id} />;
}

function ExistingService({ id }: { id: string }) {
  const { data, loading, error, refetch } = useSupabaseList<ServiceRow>("services", { filters: { id } });

  if (loading) {
    return (
      <div className="space-y-4">
        <Skeleton className="h-10 w-72" />
        <Skeleton className="h-64 w-full" />
        <Skeleton className="h-64 w-full" />
      </div>
    );
  }

  if (error) {
    return (
      <Alert variant="destructive">
        <AlertCircle className="h-4 w-4" />
        <AlertTitle>Could not load service</AlertTitle>
        <AlertDescription className="flex flex-wrap items-center gap-3">
          <span>{error}</span>
          <Button size="sm" variant="outline" onClick={() => refetch()}>
            Try again
          </Button>
        </AlertDescription>
      </Alert>
    );
  }

  const row = data[0];
  if (!row) {
    return (
      <div className="space-y-4">
        <AdminPageHeader title="Service not found" description="This service may have been deleted." />
        <Button asChild variant="outline">
          <Link to="/admin/services">Back to services</Link>
        </Button>
      </div>
    );
  }

  return <ServiceForm initial={row} />;
}

/* ------------------------------------------------------------------ */
/* form                                                                */
/* ------------------------------------------------------------------ */

function ServiceForm({ initial }: { initial: ServiceRow | null }) {
  const navigate = useNavigate();
  const isNew = initial === null;

  const [title, setTitle] = useState(initial?.title ?? "");
  const [slug, setSlug] = useState(initial?.slug ?? "");
  const [slugTouched, setSlugTouched] = useState(!isNew);
  const [short, setShort] = useState(initial?.short ?? "");
  const [image, setImage] = useState(initial?.image ?? "");
  const [alt, setAlt] = useState(initial?.alt ?? "");
  const [intro, setIntro] = useState<string[]>(asStringArray(initial?.intro));
  const [includes, setIncludes] = useState<IncludeItem[]>(asIncludes(initial?.includes));
  const [why, setWhy] = useState<string[]>(asStringArray(initial?.why));
  const [featured, setFeatured] = useState(initial?.featured ?? false);
  const [published, setPublished] = useState(initial?.published ?? true);
  const [seoTitle, setSeoTitle] = useState(initial?.seo_title ?? "");
  const [seoDescription, setSeoDescription] = useState(initial?.seo_description ?? "");

  const [saving, setSaving] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [slugTaken, setSlugTaken] = useState(false);
  const [checkingSlug, setCheckingSlug] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);

  // Auto-generate slug from the title until the user edits it by hand.
  useEffect(() => {
    if (!slugTouched) setSlug(slugify(title));
  }, [title, slugTouched]);

  // Debounced uniqueness check.
  useEffect(() => {
    if (!slug) {
      setSlugTaken(false);
      return;
    }
    let cancelled = false;
    setCheckingSlug(true);
    const handle = window.setTimeout(async () => {
      let q = supabase.from("services").select("id").eq("slug", slug).limit(1);
      if (initial) q = q.neq("id", initial.id);
      const { data, error } = await q;
      if (cancelled) return;
      setCheckingSlug(false);
      setSlugTaken(!error && (data?.length ?? 0) > 0);
    }, 350);
    return () => {
      cancelled = true;
      window.clearTimeout(handle);
    };
  }, [slug, initial]);

  const errors = useMemo(() => {
    const e: { title?: string; slug?: string; short?: string } = {};
    if (!title.trim()) e.title = "Title is required.";
    if (!slug) e.slug = "Slug is required.";
    else if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug)) e.slug = "Use lowercase letters, numbers and hyphens only.";
    else if (slugTaken) e.slug = "This slug is already used by another service.";
    if (!short.trim()) e.short = "A short description is required.";
    return e;
  }, [title, slug, slugTaken, short]);

  const hasErrors = Object.keys(errors).length > 0;
  const slugChanged = !isNew && initial !== null && slug !== initial.slug;

  const save = async () => {
    setSubmitted(true);
    if (hasErrors) {
      toast.error("Please fix the highlighted fields before saving.");
      return;
    }
    setSaving(true);
    try {
      // Final uniqueness check against the database (guards against races).
      let q = supabase.from("services").select("id").eq("slug", slug).limit(1);
      if (initial) q = q.neq("id", initial.id);
      const { data: clash, error: clashError } = await q;
      if (clashError) throw clashError;
      if ((clash?.length ?? 0) > 0) {
        setSlugTaken(true);
        toast.error("This slug is already used by another service.");
        return;
      }

      const payload: Partial<ServiceRow> = {
        title: title.trim(),
        slug,
        short: short.trim(),
        image,
        alt,
        intro: intro.map((s) => s.trim()).filter(Boolean),
        includes: includes
          .map((i) => ({ title: i.title.trim(), text: i.text.trim() }))
          .filter((i) => i.title || i.text),
        why: why.map((s) => s.trim()).filter(Boolean),
        featured,
        published,
        seo_title: seoTitle.trim(),
        seo_description: seoDescription.trim(),
      } as Partial<ServiceRow>;

      if (initial) {
        (payload as { id?: string }).id = initial.id;
      } else {
        (payload as { sort_order?: number }).sort_order = await nextSortOrder("services");
      }

      const saved = await upsertRow<ServiceRow>("services", payload);
      const wasPublished = initial?.published ?? false;
      await logActivity({
        action: isNew ? "create" : published && !wasPublished ? "publish" : "update",
        entity: "services",
        entityId: saved.id,
        summary: `${isNew ? "Created" : "Updated"} service "${title.trim()}" (/${slug})`,
      });
      toast.success(isNew ? "Service created" : "Service saved");
      if (isNew) {
        await navigate({ to: "/admin/services/$id", params: { id: saved.id }, replace: true });
      } else {
        setSubmitted(false);
      }
    } catch (e) {
      toast.error(`Could not save service: ${errMsg(e)}`);
    } finally {
      setSaving(false);
    }
  };

  const remove = async () => {
    if (!initial) return;
    try {
      await deleteRow("services", initial.id);
      await logActivity({
        action: "delete",
        entity: "services",
        entityId: initial.id,
        summary: `Deleted service "${initial.title}" (/${initial.slug})`,
      });
      toast.success("Service deleted");
      await navigate({ to: "/admin/services" });
    } catch (e) {
      toast.error(`Could not delete service: ${errMsg(e)}`);
    }
  };

  return (
    <div className="space-y-6">
      <AdminPageHeader
        title={isNew ? "New service" : initial.title}
        description={isNew ? "Create a new security service page." : "Edit the service page content, SEO and FAQs."}
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <Button asChild variant="outline">
              <Link to="/admin/services">Back</Link>
            </Button>
            {!isNew && (
              <Button asChild variant="outline">
                <a href={`/${initial.slug}`} target="_blank" rel="noreferrer">
                  <ExternalLink className="mr-1.5 h-4 w-4" /> View on website
                </a>
              </Button>
            )}
            <Button onClick={save} disabled={saving}>
              {saving ? <Loader2 className="mr-1.5 h-4 w-4 animate-spin" /> : <Save className="mr-1.5 h-4 w-4" />}
              {isNew ? "Create service" : "Save changes"}
            </Button>
          </div>
        }
      />

      {/* Basics */}
      <section className="space-y-5 rounded-lg border bg-white p-5">
        <h2 className="text-base font-semibold">Basics</h2>
        <div className="grid gap-5 md:grid-cols-2">
          <Field label="Title" error={submitted ? errors.title : undefined}>
            <Input value={title} onChange={(e) => setTitle(e.target.value)} placeholder="e.g. Manned Guarding" />
          </Field>
          <Field
            label="Slug"
            hint={
              checkingSlug
                ? "Checking availability…"
                : slugChanged
                  ? "Changing the slug changes the public URL. Add a redirect from the old URL under Redirects."
                  : "Public URL: /" + (slug || "your-slug")
            }
            error={errors.slug && (submitted || slug) ? errors.slug : undefined}
          >
            <Input
              value={slug}
              onChange={(e) => {
                setSlugTouched(true);
                setSlug(slugify(e.target.value));
              }}
              placeholder="manned-guarding"
            />
          </Field>
        </div>
        <Field
          label="Short description"
          hint="Shown on service cards and menus."
          error={submitted ? errors.short : undefined}
        >
          <Textarea rows={3} value={short} onChange={(e) => setShort(e.target.value)} />
        </Field>
        <ImageField label="Hero image" value={image} onChange={setImage} alt={alt} onAltChange={setAlt} />
        <div className="flex flex-wrap gap-8">
          <label className="flex items-center gap-3 text-sm">
            <Switch checked={featured} onCheckedChange={setFeatured} />
            <span>
              <span className="font-medium">Featured</span>
              <span className="block text-xs text-muted-foreground">Show in the header menu and footer.</span>
            </span>
          </label>
          <label className="flex items-center gap-3 text-sm">
            <Switch checked={published} onCheckedChange={setPublished} />
            <span>
              <span className="font-medium">Published</span>
              <span className="block text-xs text-muted-foreground">Unpublished services are hidden from the site.</span>
            </span>
          </label>
        </div>
      </section>

      {/* Body content */}
      <section className="space-y-6 rounded-lg border bg-white p-5">
        <h2 className="text-base font-semibold">Page content</h2>
        <StringListEditor label="Introduction paragraphs" value={intro} onChange={setIntro} />
        <IncludesEditor value={includes} onChange={setIncludes} />
        <StringListEditor label="Why choose ESSL" value={why} onChange={setWhy} />
      </section>

      {/* SEO */}
      <section className="space-y-4 rounded-lg border bg-white p-5">
        <h2 className="text-base font-semibold">Search engine listing</h2>
        <SeoFields
          title={seoTitle}
          description={seoDescription}
          onTitleChange={setSeoTitle}
          onDescriptionChange={setSeoDescription}
          slugPreview={`/${slug}`}
        />
      </section>

      {/* FAQs */}
      {initial ? (
        <ServiceFaqs serviceId={initial.id} serviceTitle={initial.title} />
      ) : (
        <section className="rounded-lg border border-dashed bg-white p-5">
          <h2 className="text-base font-semibold">Service FAQs</h2>
          <p className="mt-1 text-sm text-muted-foreground">Save the service first, then you can add FAQs to it.</p>
        </section>
      )}

      {!isNew && (
        <section className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-destructive/30 bg-white p-5">
          <div>
            <h2 className="text-base font-semibold text-destructive">Delete service</h2>
            <p className="text-sm text-muted-foreground">Removes this service and all of its FAQs permanently.</p>
          </div>
          <Button variant="destructive" onClick={() => setConfirmDelete(true)}>
            <Trash2 className="mr-1.5 h-4 w-4" /> Delete service
          </Button>
        </section>
      )}

      <div className="sticky bottom-0 -mx-1 flex justify-end gap-2 border-t bg-white/90 px-1 py-3 backdrop-blur">
        <Button asChild variant="outline">
          <Link to="/admin/services">Cancel</Link>
        </Button>
        <Button onClick={save} disabled={saving}>
          {saving ? <Loader2 className="mr-1.5 h-4 w-4 animate-spin" /> : <Save className="mr-1.5 h-4 w-4" />}
          {isNew ? "Create service" : "Save changes"}
        </Button>
      </div>

      <ConfirmDialog
        open={confirmDelete}
        onOpenChange={setConfirmDelete}
        title={`Delete "${initial?.title ?? ""}"?`}
        description="This permanently removes the service and all of its FAQs. This cannot be undone."
        confirmLabel="Delete service"
        destructive
        onConfirm={remove}
      />
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* "What's included" cards editor                                      */
/* ------------------------------------------------------------------ */

function IncludesEditor({ value, onChange }: { value: IncludeItem[]; onChange: (v: IncludeItem[]) => void }) {
  const update = (index: number, patch: Partial<IncludeItem>) =>
    onChange(value.map((item, i) => (i === index ? { ...item, ...patch } : item)));
  const remove = (index: number) => onChange(value.filter((_, i) => i !== index));
  const move = (index: number, dir: -1 | 1) => {
    const target = index + dir;
    if (target < 0 || target >= value.length) return;
    const next = [...value];
    [next[index], next[target]] = [next[target], next[index]];
    onChange(next);
  };

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between">
        <div>
          <div className="text-sm font-medium">What&apos;s included</div>
          <p className="text-xs text-muted-foreground">Cards describing each part of the service.</p>
        </div>
        <Button type="button" size="sm" variant="outline" onClick={() => onChange([...value, { title: "", text: "" }])}>
          <Plus className="mr-1.5 h-4 w-4" /> Add card
        </Button>
      </div>
      {value.length === 0 && (
        <p className="rounded-md border border-dashed p-4 text-center text-sm text-muted-foreground">
          No cards yet. Add the first one.
        </p>
      )}
      <ul className="space-y-3">
        {value.map((item, index) => (
          <li key={index} className="rounded-md border bg-muted/30 p-3">
            <div className="mb-2 flex items-center justify-between gap-2">
              <Badge variant="secondary">Card {index + 1}</Badge>
              <div className="flex items-center gap-1">
                <Button
                  type="button"
                  size="icon"
                  variant="ghost"
                  className="h-8 w-8"
                  disabled={index === 0}
                  onClick={() => move(index, -1)}
                  aria-label={`Move card ${index + 1} up`}
                >
                  <ArrowUp className="h-4 w-4" />
                </Button>
                <Button
                  type="button"
                  size="icon"
                  variant="ghost"
                  className="h-8 w-8"
                  disabled={index === value.length - 1}
                  onClick={() => move(index, 1)}
                  aria-label={`Move card ${index + 1} down`}
                >
                  <ArrowDown className="h-4 w-4" />
                </Button>
                <Button
                  type="button"
                  size="icon"
                  variant="ghost"
                  className="h-8 w-8 text-destructive hover:text-destructive"
                  onClick={() => remove(index)}
                  aria-label={`Remove card ${index + 1}`}
                >
                  <Trash2 className="h-4 w-4" />
                </Button>
              </div>
            </div>
            <div className="space-y-3">
              <Field label="Card title">
                <Input value={item.title} onChange={(e) => update(index, { title: e.target.value })} />
              </Field>
              <Field label="Card text">
                <Textarea rows={3} value={item.text} onChange={(e) => update(index, { text: e.target.value })} />
              </Field>
            </div>
          </li>
        ))}
      </ul>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Service FAQs                                                        */
/* ------------------------------------------------------------------ */

function ServiceFaqs({ serviceId, serviceTitle }: { serviceId: string; serviceTitle: string }) {
  const { data, loading, error, refetch } = useSupabaseList<FaqRow>("faqs", {
    orderBy: "sort_order",
    ascending: true,
    filters: { scope: "service", service_id: serviceId },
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
        scope: "service",
        service_id: serviceId,
        question: v.question,
        answer: v.answer,
        published: v.published,
      } as Partial<FaqRow>;
      if (editing) {
        (payload as { id?: string }).id = editing.id;
      } else {
        (payload as { sort_order?: number }).sort_order = await nextSortOrder("faqs", {
          scope: "service",
          service_id: serviceId,
        });
      }
      const saved = await upsertRow<FaqRow>("faqs", payload);
      await logActivity({
        action: editing ? "update" : "create",
        entity: "faqs",
        entityId: saved.id,
        summary: `${editing ? "Updated" : "Added"} FAQ on service "${serviceTitle}": ${v.question}`,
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
        summary: `${value ? "Published" : "Unpublished"} FAQ on service "${serviceTitle}": ${row.question}`,
      });
      refetch();
    } catch (e) {
      toast.error(`Could not update FAQ: ${errMsg(e)}`);
    }
  };

  const reorder = async (items: FaqRow[]) => {
    setBusy(true);
    try {
      await persistOrder("faqs", items);
      await logActivity({
        action: "update",
        entity: "faqs",
        summary: `Reordered FAQs on service "${serviceTitle}"`,
      });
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
        summary: `Deleted FAQ on service "${serviceTitle}": ${row.question}`,
      });
      toast.success("FAQ deleted");
      setToDelete(null);
      refetch();
    } catch (e) {
      toast.error(`Could not delete FAQ: ${errMsg(e)}`);
    }
  };

  return (
    <section className="space-y-4 rounded-lg border bg-white p-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-base font-semibold">Service FAQs</h2>
          <p className="text-sm text-muted-foreground">
            Questions shown at the bottom of this service page. FAQ changes are saved immediately.
          </p>
        </div>
        <Button type="button" variant="outline" onClick={openNew}>
          <Plus className="mr-1.5 h-4 w-4" /> Add FAQ
        </Button>
      </div>

      {loading && (
        <div className="space-y-2">
          <Skeleton className="h-16 w-full" />
          <Skeleton className="h-16 w-full" />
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
        <p className="rounded-md border border-dashed p-6 text-center text-sm text-muted-foreground">
          No FAQs for this service yet.
        </p>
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
    </section>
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
          <DialogTitle>{initial ? "Edit FAQ" : "Add FAQ"}</DialogTitle>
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
