import { useCallback, useEffect, useMemo, useState, type ReactNode } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { AlertTriangle, ArrowDown, ArrowUp, ChevronDown, ChevronRight, ExternalLink, Plus, RotateCcw, Save, Trash2 } from "lucide-react";
import { toast } from "sonner";

import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { Textarea } from "@/components/ui/textarea";
import { AdminPageHeader } from "@/components/admin/page-header";
import { ConfirmDialog } from "@/components/admin/confirm-dialog";
import { Field } from "@/components/admin/field";
import { ImageField } from "@/components/admin/image-field";
import { RichTextEditor } from "@/components/admin/rich-text";
import { SeoFields } from "@/components/admin/seo-fields";
import { StringListEditor } from "@/components/admin/list-editor";
import { useAuth } from "@/lib/cms/auth";
import { logActivity, upsertRow, useSupabaseList } from "@/lib/cms/api";
import type { PageRow, ProfileRow } from "@/lib/cms/types";
import { blankItem, getPageSchema, mergeContent, type FieldDef } from "@/lib/cms/page-content-schemas";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/admin/pages/$slug")({
  head: () => ({ meta: [{ title: "Edit page | ESSL Admin" }, { name: "robots", content: "noindex,nofollow" }] }),
  component: PageEditor,
});

type Obj = Record<string, unknown>;

const asObj = (v: unknown): Obj => (typeof v === "object" && v !== null && !Array.isArray(v) ? (v as Obj) : {});
const asStr = (v: unknown): string => (typeof v === "string" ? v : "");
const asStrArr = (v: unknown): string[] => (Array.isArray(v) ? v.filter((x): x is string => typeof x === "string") : []);

/* ------------------------------------------------------------------ */
/* Schema-driven form                                                  */
/* ------------------------------------------------------------------ */

function FieldsForm({ fields, value, onChange }: { fields: FieldDef[]; value: Obj; onChange: (next: Obj) => void }) {
  const set = (patch: Obj) => onChange({ ...value, ...patch });
  return (
    <div className="space-y-5">
      {fields.map((f) => (
        <FieldControl key={f.name} f={f} value={value} set={set} />
      ))}
    </div>
  );
}

function FieldControl({ f, value, set }: { f: FieldDef; value: Obj; set: (patch: Obj) => void }) {
  const label = f.required ? `${f.label} *` : f.label;
  switch (f.kind) {
    case "text":
    case "url":
      return (
        <Field label={label} hint={f.hint ?? (f.kind === "url" ? "Use /page for pages on this site, or a full https:// link." : undefined)}>
          <Input
            value={asStr(value[f.name])}
            placeholder={f.placeholder}
            onChange={(e) => set({ [f.name]: e.target.value })}
          />
        </Field>
      );
    case "textarea":
      return (
        <Field label={label} hint={f.hint}>
          <Textarea
            rows={f.rows ?? 4}
            value={asStr(value[f.name])}
            placeholder={f.placeholder}
            onChange={(e) => set({ [f.name]: e.target.value })}
          />
        </Field>
      );
    case "richtext":
      return (
        <Field label={label} hint={f.hint}>
          <RichTextEditor value={asStr(value[f.name])} onChange={(html) => set({ [f.name]: html })} />
        </Field>
      );
    case "number":
      return (
        <Field label={label} hint={f.hint}>
          <Input
            type="number"
            min={0}
            className="max-w-40"
            value={typeof value[f.name] === "number" ? (value[f.name] as number) : 0}
            onChange={(e) => set({ [f.name]: e.target.value === "" ? 0 : Number(e.target.value) })}
          />
        </Field>
      );
    case "image":
      return (
        <ImageField
          label={f.label}
          value={asStr(value[f.name])}
          onChange={(url) => set({ [f.name]: url })}
          alt={f.altName ? asStr(value[f.altName]) : undefined}
          onAltChange={f.altName ? (v) => set({ [f.altName as string]: v }) : undefined}
        />
      );
    case "stringList":
      return (
        <StringListEditor label={f.label} value={asStrArr(value[f.name])} onChange={(v) => set({ [f.name]: v })} />
      );
    case "group":
      return (
        <fieldset className="space-y-4 rounded-lg border border-slate-200 bg-slate-50/50 p-4">
          <legend className="px-2 text-sm font-semibold text-slate-700">{f.label}</legend>
          {f.hint && <p className="-mt-2 text-xs text-slate-500">{f.hint}</p>}
          <FieldsForm fields={f.fields} value={asObj(value[f.name])} onChange={(next) => set({ [f.name]: next })} />
        </fieldset>
      );
    case "repeater":
      return (
        <RepeaterControl
          f={f}
          items={Array.isArray(value[f.name]) ? (value[f.name] as unknown[]).map(asObj) : []}
          onChange={(items) => set({ [f.name]: items })}
        />
      );
  }
}

function RepeaterControl({
  f,
  items,
  onChange,
}: {
  f: Extract<FieldDef, { kind: "repeater" }>;
  items: Obj[];
  onChange: (items: Obj[]) => void;
}) {
  const move = (i: number, dir: -1 | 1) => {
    const j = i + dir;
    if (j < 0 || j >= items.length) return;
    const next = items.slice();
    [next[i], next[j]] = [next[j], next[i]];
    onChange(next);
  };
  const canAdd = !f.maxItems || items.length < f.maxItems;

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between">
        <span className="text-sm font-semibold text-slate-700">{f.label}</span>
        <span className="text-xs text-slate-500">{items.length} {items.length === 1 ? "item" : "items"}</span>
      </div>
      {f.hint && <p className="text-xs text-slate-500">{f.hint}</p>}
      {items.length === 0 && (
        <p className="rounded-md border border-dashed border-slate-300 p-4 text-center text-sm text-slate-500">
          Nothing here yet.
        </p>
      )}
      {items.map((item, i) => (
        <RepeaterItem
          key={i}
          index={i}
          total={items.length}
          label={f.itemLabel}
          title={f.titleField ? asStr(item[f.titleField]) : ""}
          defaultOpen={items.length <= 3}
          onUp={() => move(i, -1)}
          onDown={() => move(i, 1)}
          onRemove={() => onChange(items.filter((_, k) => k !== i))}
        >
          <FieldsForm
            fields={f.fields}
            value={item}
            onChange={(next) => onChange(items.map((it, k) => (k === i ? next : it)))}
          />
        </RepeaterItem>
      ))}
      <Button
        type="button"
        variant="outline"
        size="sm"
        disabled={!canAdd}
        onClick={() => onChange([...items, blankItem(f.fields)])}
      >
        <Plus className="mr-1 h-4 w-4" /> Add {f.itemLabel.toLowerCase()}
      </Button>
    </div>
  );
}

function RepeaterItem(p: {
  index: number;
  total: number;
  label: string;
  title: string;
  defaultOpen: boolean;
  onUp: () => void;
  onDown: () => void;
  onRemove: () => void;
  children: ReactNode;
}) {
  const [open, setOpen] = useState(p.defaultOpen);
  return (
    <div className="rounded-lg border border-slate-200 bg-white">
      <div className="flex items-center gap-1 px-3 py-2">
        <button
          type="button"
          className="flex min-w-0 flex-1 items-center gap-2 text-left text-sm font-medium text-slate-800"
          onClick={() => setOpen((o) => !o)}
          aria-expanded={open}
        >
          {open ? <ChevronDown className="h-4 w-4 shrink-0" /> : <ChevronRight className="h-4 w-4 shrink-0" />}
          <span className="shrink-0 text-slate-500">{p.label} {p.index + 1}</span>
          {p.title && <span className="truncate">· {p.title}</span>}
        </button>
        <Button type="button" variant="ghost" size="icon" className="h-8 w-8" disabled={p.index === 0} onClick={p.onUp} aria-label="Move up">
          <ArrowUp className="h-4 w-4" />
        </Button>
        <Button type="button" variant="ghost" size="icon" className="h-8 w-8" disabled={p.index === p.total - 1} onClick={p.onDown} aria-label="Move down">
          <ArrowDown className="h-4 w-4" />
        </Button>
        <Button type="button" variant="ghost" size="icon" className="h-8 w-8 text-red-600 hover:text-red-700" onClick={p.onRemove} aria-label="Remove">
          <Trash2 className="h-4 w-4" />
        </Button>
      </div>
      {open && <div className="border-t border-slate-100 p-4">{p.children}</div>}
    </div>
  );
}

/** Top-level collapsible section card. */
function SectionCard({ title, hint, defaultOpen, children }: { title: string; hint?: string; defaultOpen: boolean; children: ReactNode }) {
  const [open, setOpen] = useState(defaultOpen);
  return (
    <section className="rounded-xl border border-slate-200 bg-white shadow-sm">
      <button
        type="button"
        className="flex w-full items-center gap-2 px-5 py-4 text-left"
        onClick={() => setOpen((o) => !o)}
        aria-expanded={open}
      >
        {open ? <ChevronDown className="h-4 w-4" /> : <ChevronRight className="h-4 w-4" />}
        <span className="text-base font-semibold text-slate-900">{title}</span>
        {hint && <span className="hidden text-xs text-slate-500 sm:inline">{hint}</span>}
      </button>
      {open && <div className="border-t border-slate-100 px-5 py-5">{children}</div>}
    </section>
  );
}

/* ------------------------------------------------------------------ */
/* Editor                                                              */
/* ------------------------------------------------------------------ */

function PageEditor() {
  const { slug } = Route.useParams();
  const def = getPageSchema(slug);

  if (!def) {
    return (
      <div className="space-y-4">
        <AdminPageHeader title="Page not found" description={`There is no editable page called “${slug}”.`} />
        <Button asChild variant="outline">
          <Link to="/admin/pages">Back to pages</Link>
        </Button>
      </div>
    );
  }
  return <Editor key={slug} slug={slug} />;
}

function Editor({ slug }: { slug: string }) {
  const def = getPageSchema(slug)!;
  const { user } = useAuth();
  const { data, loading, error, refetch } = useSupabaseList<PageRow>("pages", { filters: { slug } });
  const profiles = useSupabaseList<ProfileRow>("profiles");

  const row = data[0] ?? null;

  const [ready, setReady] = useState(false);
  const [title, setTitle] = useState(def.defaultTitle);
  const [content, setContent] = useState<Obj>(() => asObj(structuredClone(def.defaults)));
  const [seoTitle, setSeoTitle] = useState(def.defaultSeoTitle);
  const [seoDescription, setSeoDescription] = useState(def.defaultSeoDescription);
  const [ogImage, setOgImage] = useState("");
  const [snapshot, setSnapshot] = useState("");
  const [saving, setSaving] = useState(false);
  const [issues, setIssues] = useState<string[]>([]);
  const [resetOpen, setResetOpen] = useState(false);

  const serialise = useCallback(
    (t: string, c: Obj, st: string, sd: string, og: string) => JSON.stringify([t, c, st, sd, og]),
    [],
  );

  // Initialise the form once the row (or its absence) is known.
  useEffect(() => {
    if (loading || ready || error) return;
    const merged = asObj(mergeContent(def.defaults, row?.content));
    const t = row?.title || def.defaultTitle;
    const st = row?.seo_title || def.defaultSeoTitle;
    const sd = row?.seo_description || def.defaultSeoDescription;
    const og = row?.og_image || "";
    setTitle(t);
    setContent(merged);
    setSeoTitle(st);
    setSeoDescription(sd);
    setOgImage(og);
    setSnapshot(serialise(t, merged, st, sd, og));
    setReady(true);
  }, [loading, ready, error, row, def, serialise]);

  const dirty = ready && snapshot !== serialise(title, content, seoTitle, seoDescription, ogImage);

  useEffect(() => {
    if (!dirty) return;
    const handler = (e: BeforeUnloadEvent) => {
      e.preventDefault();
      e.returnValue = "";
    };
    window.addEventListener("beforeunload", handler);
    return () => window.removeEventListener("beforeunload", handler);
  }, [dirty]);

  const editor = useMemo(() => {
    if (!row?.updated_by) return null;
    const p = profiles.data.find((x) => x.id === row.updated_by);
    return p ? p.full_name || p.email : null;
  }, [row, profiles.data]);

  const save = async () => {
    const parsed = def.schema.safeParse(content);
    if (!parsed.success) {
      const msgs = parsed.error.issues.slice(0, 12).map((i) => {
        const path = i.path.filter((p) => typeof p === "string").join(" › ");
        return path ? `${path}: ${i.message}` : i.message;
      });
      setIssues(msgs);
      toast.error("Some fields need attention", { description: msgs[0] });
      return;
    }
    if (!title.trim()) {
      setIssues(["Page name is required."]);
      toast.error("Page name is required");
      return;
    }
    setIssues([]);
    setSaving(true);
    try {
      const finalContent = { ...content, ...(parsed.data as Obj) };
      await upsertRow<PageRow>(
        "pages",
        {
          slug,
          title: title.trim(),
          content: finalContent,
          seo_title: seoTitle.trim(),
          seo_description: seoDescription.trim(),
          og_image: ogImage.trim(),
          updated_by: user?.id,
        },
        { onConflict: "slug" },
      );
      await logActivity({
        action: "update",
        entity: "pages",
        entityId: slug,
        summary: `Updated page “${def.label}”`,
      });
      setContent(finalContent);
      setSnapshot(serialise(title.trim(), finalContent, seoTitle.trim(), seoDescription.trim(), ogImage.trim()));
      setTitle(title.trim());
      toast.success(`${def.label} saved`);
      refetch();
    } catch (e) {
      toast.error("Could not save page", { description: e instanceof Error ? e.message : "Unknown error" });
    } finally {
      setSaving(false);
    }
  };

  const resetToDefaults = () => {
    setContent(asObj(structuredClone(def.defaults)));
    setSeoTitle(def.defaultSeoTitle);
    setSeoDescription(def.defaultSeoDescription);
    toast.info("Restored the original website text. Press Save to apply.");
  };

  const actions = (
    <div className="flex flex-wrap items-center gap-2">
      <Button asChild variant="outline" size="sm">
        <a href={def.publicPath} target="_blank" rel="noreferrer">
          <ExternalLink className="mr-1 h-4 w-4" /> View on website
        </a>
      </Button>
      <Button size="sm" onClick={save} disabled={saving || !ready || !dirty}>
        <Save className="mr-1 h-4 w-4" /> {saving ? "Saving…" : "Save changes"}
      </Button>
    </div>
  );

  if (error) {
    return (
      <div className="space-y-4">
        <AdminPageHeader title={def.label} />
        <Alert variant="destructive">
          <AlertTriangle className="h-4 w-4" />
          <AlertTitle>Could not load this page</AlertTitle>
          <AlertDescription>{error}</AlertDescription>
        </Alert>
        <Button variant="outline" onClick={refetch}>Try again</Button>
      </div>
    );
  }

  if (!ready) {
    return (
      <div className="space-y-4">
        <AdminPageHeader title={def.label} description={def.description} />
        <Skeleton className="h-24 w-full" />
        <Skeleton className="h-64 w-full" />
        <Skeleton className="h-64 w-full" />
      </div>
    );
  }

  const topLevel = def.fields;
  const many = topLevel.length > 6;

  return (
    <div className="space-y-6">
      <AdminPageHeader title={def.label} description={def.description} actions={actions} />

      <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-slate-500">
        {row ? (
          <span>
            Last edited {new Date(row.updated_at ?? row.created_at).toLocaleString()}
            {editor ? ` by ${editor}` : ""}
          </span>
        ) : (
          <span>Not saved yet. The form shows the text currently on the website.</span>
        )}
        {dirty && <span className="font-medium text-amber-600">Unsaved changes</span>}
      </div>

      {issues.length > 0 && (
        <Alert variant="destructive">
          <AlertTriangle className="h-4 w-4" />
          <AlertTitle>Please fix the following</AlertTitle>
          <AlertDescription>
            <ul className="mt-1 list-disc space-y-0.5 pl-5">
              {issues.map((m) => (
                <li key={m}>{m}</li>
              ))}
            </ul>
          </AlertDescription>
        </Alert>
      )}

      <SectionCard title="Page name" hint="Used in the admin and as the default heading" defaultOpen={!many}>
        <Field label="Page name *">
          <Input value={title} onChange={(e) => setTitle(e.target.value)} className="max-w-md" />
        </Field>
      </SectionCard>

      {topLevel.map((f, idx) => {
        const isContainer = f.kind === "group" || f.kind === "repeater";
        if (isContainer) {
          return (
            <SectionCard key={f.name} title={f.label} hint={f.hint} defaultOpen={!many || idx < 1}>
              {f.kind === "group" ? (
                <FieldsForm
                  fields={f.fields}
                  value={asObj(content[f.name])}
                  onChange={(next) => setContent((c) => ({ ...c, [f.name]: next }))}
                />
              ) : (
                <FieldControl
                  f={f}
                  value={content}
                  set={(patch) => setContent((c) => ({ ...c, ...patch }))}
                />
              )}
            </SectionCard>
          );
        }
        return (
          <SectionCard key={f.name} title={f.label} defaultOpen>
            <FieldControl f={f} value={content} set={(patch) => setContent((c) => ({ ...c, ...patch }))} />
          </SectionCard>
        );
      })}

      <SectionCard title="Search engine listing (SEO)" defaultOpen={!many}>
        <div className="space-y-5">
          <SeoFields
            title={seoTitle}
            description={seoDescription}
            onTitleChange={setSeoTitle}
            onDescriptionChange={setSeoDescription}
            slugPreview={def.publicPath}
          />
          <ImageField label="Social sharing image (Open Graph)" value={ogImage} onChange={setOgImage} />
        </div>
      </SectionCard>

      <div className={cn("flex flex-wrap items-center justify-between gap-3 border-t border-slate-200 pt-5")}>
        <Button type="button" variant="ghost" size="sm" onClick={() => setResetOpen(true)}>
          <RotateCcw className="mr-1 h-4 w-4" /> Restore original website text
        </Button>
        {actions}
      </div>

      <ConfirmDialog
        open={resetOpen}
        onOpenChange={setResetOpen}
        title="Restore original text?"
        description="This replaces everything in the form with the text that was on the website at launch. Nothing changes on the website until you press Save."
        confirmLabel="Restore"
        destructive
        onConfirm={resetToDefaults}
      />
    </div>
  );
}
