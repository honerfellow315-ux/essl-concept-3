import { useCallback, useEffect, useMemo, useState } from "react";
import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { ArrowLeft, Check, ExternalLink, Loader2, Save, Send, Trash2, X } from "lucide-react";
import { toast } from "sonner";

import { AdminPageHeader } from "@/components/admin/page-header";
import { ConfirmDialog } from "@/components/admin/confirm-dialog";
import { StatusBadge } from "@/components/admin/status-badge";
import { Field } from "@/components/admin/field";
import { ImageField } from "@/components/admin/image-field";
import { BlocksEditor } from "@/components/admin/blocks-editor";
import { SeoFields } from "@/components/admin/seo-fields";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Skeleton } from "@/components/ui/skeleton";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { supabase } from "@/lib/supabase/client";
import { deleteRow, logActivity, upsertRow } from "@/lib/cms/api";
import { useAuth } from "@/lib/cms/auth";
import { SLUG_PATTERN, slugify } from "@/lib/cms/seo-utils";
import type { ArticleBlock, NewsPostRow } from "@/lib/cms/types";

export const Route = createFileRoute("/admin/news/$id")({
  component: NewsEditorPage,
});

type PostStatus = "draft" | "published";
type SlugState = "idle" | "checking" | "free" | "taken";

/** ISO string -> value for <input type="datetime-local"> in the viewer's timezone. */
function toLocalInput(iso: string | null | undefined): string {
  if (!iso) return "";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

function fromLocalInput(value: string): string | null {
  if (!value) return null;
  const d = new Date(value);
  return Number.isNaN(d.getTime()) ? null : d.toISOString();
}

function formatLongDate(iso: string | null): string {
  const d = iso ? new Date(iso) : new Date();
  return d.toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric" });
}

function cleanBlocks(blocks: ArticleBlock[]): ArticleBlock[] {
  return blocks
    .map((b): ArticleBlock | null => {
      if (b.type === "ul") {
        const items = b.items
          .map((it) => ({ ...(it.term?.trim() ? { term: it.term.trim() } : {}), text: it.text.trim() }))
          .filter((it) => it.text.length > 0);
        return items.length ? { type: "ul", items } : null;
      }
      const text = b.text.trim();
      return text ? { type: b.type, text } : null;
    })
    .filter((b): b is ArticleBlock => b !== null);
}

function NewsEditorPage() {
  const { id } = Route.useParams();
  const isNew = id === "new";
  const navigate = useNavigate();
  const { user } = useAuth();

  const [loading, setLoading] = useState(!isNew);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);

  const [title, setTitle] = useState("");
  const [slug, setSlug] = useState("");
  const [slugTouched, setSlugTouched] = useState(false);
  const [slugState, setSlugState] = useState<SlugState>("idle");
  const [excerpt, setExcerpt] = useState("");
  const [imageUrl, setImageUrl] = useState("");
  const [blocks, setBlocks] = useState<ArticleBlock[]>([]);
  const [status, setStatus] = useState<PostStatus>("draft");
  const [publishedAt, setPublishedAt] = useState("");
  const [seoTitle, setSeoTitle] = useState("");
  const [seoDescription, setSeoDescription] = useState("");
  const [errors, setErrors] = useState<{ title?: string; slug?: string; publishedAt?: string }>({});

  /* ---------- load ---------- */
  const load = useCallback(async () => {
    if (isNew) return;
    setLoading(true);
    setLoadError(null);
    const { data, error } = await supabase.from("news_posts").select("*").eq("id", id).maybeSingle();
    if (error) {
      setLoadError(error.message);
    } else if (!data) {
      setLoadError("This post could not be found. It may have been deleted.");
    } else {
      const row = data as NewsPostRow;
      setTitle(row.title ?? "");
      setSlug(row.slug ?? "");
      setSlugTouched(true);
      setExcerpt(row.excerpt ?? "");
      setImageUrl(row.image_url ?? "");
      setBlocks(Array.isArray(row.blocks) ? (row.blocks as ArticleBlock[]) : []);
      setStatus(row.status === "published" ? "published" : "draft");
      setPublishedAt(toLocalInput(row.published_at));
      setSeoTitle(row.seo_title ?? "");
      setSeoDescription(row.seo_description ?? "");
    }
    setLoading(false);
  }, [id, isNew]);

  useEffect(() => {
    void load();
  }, [load]);

  /* ---------- slug: auto-generate + uniqueness ---------- */
  useEffect(() => {
    if (!slugTouched) setSlug(slugify(title));
  }, [title, slugTouched]);

  useEffect(() => {
    if (!slug || !SLUG_PATTERN.test(slug)) {
      setSlugState("idle");
      return;
    }
    let cancelled = false;
    setSlugState("checking");
    const handle = window.setTimeout(async () => {
      const { data, error } = await supabase.from("news_posts").select("id").eq("slug", slug);
      if (cancelled) return;
      if (error) {
        setSlugState("idle");
        return;
      }
      const clash = (data ?? []).some((r: { id: string }) => isNew || r.id !== id);
      setSlugState(clash ? "taken" : "free");
    }, 350);
    return () => {
      cancelled = true;
      window.clearTimeout(handle);
    };
  }, [slug, id, isNew]);

  /* ---------- validation + save ---------- */
  const validate = (): boolean => {
    const next: typeof errors = {};
    if (!title.trim()) next.title = "Title is required.";
    if (!slug) next.slug = "Slug is required.";
    else if (!SLUG_PATTERN.test(slug)) next.slug = "Use lower-case letters, numbers and single hyphens only.";
    else if (slugState === "taken") next.slug = "This slug is already used by another post.";
    if (publishedAt && !fromLocalInput(publishedAt)) next.publishedAt = "Enter a valid date and time.";
    setErrors(next);
    return Object.keys(next).length === 0;
  };

  const persist = async (nextStatus: PostStatus) => {
    if (!validate()) {
      toast.error("Please fix the highlighted fields.");
      return;
    }
    setSaving(true);
    try {
      const wasPublished = status === "published";
      const publishing = nextStatus === "published";
      let published_at = fromLocalInput(publishedAt);
      if (publishing && !published_at) published_at = new Date().toISOString();

      const payload: Partial<NewsPostRow> = {
        ...(isNew ? {} : { id }),
        title: title.trim(),
        slug,
        excerpt: excerpt.trim(),
        blocks: cleanBlocks(blocks),
        image_url: imageUrl,
        status: nextStatus,
        published_at,
        seo_title: seoTitle.trim(),
        seo_description: seoDescription.trim(),
        ...(isNew ? { author_id: user?.id ?? null } : {}),
      } as Partial<NewsPostRow>;

      const saved = await upsertRow<NewsPostRow>("news_posts", payload, { onConflict: "id" });

      const action = publishing && !wasPublished ? "publish" : isNew ? "create" : "update";
      await logActivity({
        action,
        entity: "news_posts",
        entityId: saved.id,
        summary:
          action === "publish"
            ? `Published news post "${title.trim()}"`
            : action === "create"
              ? `Created news post "${title.trim()}"`
              : `Updated news post "${title.trim()}"`,
        meta: { slug, status: nextStatus },
      });

      setStatus(nextStatus);
      setPublishedAt(toLocalInput(published_at));
      toast.success(action === "publish" ? "Post published." : isNew ? "Post created." : "Changes saved.");

      if (isNew) await navigate({ to: "/admin/news/$id", params: { id: saved.id }, replace: true });
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not save the post.");
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async () => {
    try {
      await deleteRow("news_posts", id);
      await logActivity({
        action: "delete",
        entity: "news_posts",
        entityId: id,
        summary: `Deleted news post "${title.trim() || slug}"`,
        meta: { slug },
      });
      toast.success("Post deleted.");
      await navigate({ to: "/admin/news" });
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not delete the post.");
    }
  };

  const isScheduled = status === "published" && !!publishedAt && (fromLocalInput(publishedAt) ?? "") > new Date().toISOString();

  const previewBlocks = useMemo(() => cleanBlocks(blocks), [blocks]);

  /* ---------- render ---------- */
  if (loading) {
    return (
      <div className="space-y-6" aria-busy="true">
        <Skeleton className="h-10 w-64" />
        <div className="grid gap-6 xl:grid-cols-2">
          <Skeleton className="h-[520px] w-full" />
          <Skeleton className="h-[520px] w-full" />
        </div>
      </div>
    );
  }

  if (loadError) {
    return (
      <div className="space-y-4">
        <Link to="/admin/news" className="inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground">
          <ArrowLeft className="h-4 w-4" /> Back to news
        </Link>
        <div role="alert" className="flex items-center justify-between gap-4 rounded-lg border border-red-200 bg-red-50 p-4 text-sm text-red-800">
          <span>{loadError}</span>
          <Button variant="outline" size="sm" onClick={() => void load()}>
            Try again
          </Button>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <Link to="/admin/news" className="inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground">
        <ArrowLeft className="h-4 w-4" /> Back to news
      </Link>

      <AdminPageHeader
        title={isNew ? "New post" : title || "Edit post"}
        description={isNew ? "Write a new news article." : undefined}
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <StatusBadge status={status} />
            {isScheduled && <span className="text-xs font-medium text-amber-600">Scheduled</span>}
            {!isNew && status === "published" && (
              <Button variant="outline" size="sm" asChild>
                <a href={`/${slug}`} target="_blank" rel="noreferrer">
                  <ExternalLink className="mr-2 h-4 w-4" /> View live
                </a>
              </Button>
            )}
            {!isNew && (
              <Button variant="outline" size="sm" className="text-red-600 hover:text-red-700" onClick={() => setDeleteOpen(true)}>
                <Trash2 className="mr-2 h-4 w-4" /> Delete
              </Button>
            )}
            <Button variant="outline" onClick={() => void persist(status === "published" ? "published" : "draft")} disabled={saving}>
              {saving ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Save className="mr-2 h-4 w-4" />}
              {status === "published" ? "Save changes" : "Save draft"}
            </Button>
            {status !== "published" && (
              <Button onClick={() => void persist("published")} disabled={saving}>
                <Send className="mr-2 h-4 w-4" /> Publish
              </Button>
            )}
            {status === "published" && (
              <Button variant="outline" onClick={() => void persist("draft")} disabled={saving}>
                Unpublish
              </Button>
            )}
          </div>
        }
      />

      <div className="grid items-start gap-6 xl:grid-cols-2">
        {/* ---------------- editor column ---------------- */}
        <div className="space-y-6">
          <section className="space-y-4 rounded-xl border bg-white p-5 shadow-sm">
            <Field label="Title" error={errors.title}>
              <Input value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Post title" maxLength={200} />
            </Field>

            <Field
              label="Slug"
              hint="Used in the page address. Generated from the title until you edit it."
              error={errors.slug}
            >
              <div className="space-y-1">
                <div className="flex items-center gap-2">
                  <span className="text-sm text-muted-foreground">/</span>
                  <Input
                    value={slug}
                    onChange={(e) => {
                      setSlugTouched(true);
                      // Allow a trailing hyphen while typing; it is trimmed on blur.
                      setSlug(e.target.value.toLowerCase().replace(/[^a-z0-9-]+/g, "-").replace(/-{2,}/g, "-").replace(/^-+/, ""));
                    }}
                    onBlur={() => setSlug((s) => s.replace(/-+$/, ""))}
                    placeholder="post-slug"
                    maxLength={100}
                  />
                  {!slugTouched ? null : (
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      onClick={() => {
                        setSlugTouched(false);
                        setSlug(slugify(title));
                      }}
                    >
                      Reset
                    </Button>
                  )}
                </div>
                <div className="h-4 text-xs" aria-live="polite">
                  {slugState === "checking" && (
                    <span className="inline-flex items-center gap-1 text-muted-foreground">
                      <Loader2 className="h-3 w-3 animate-spin" /> Checking availability…
                    </span>
                  )}
                  {slugState === "free" && (
                    <span className="inline-flex items-center gap-1 text-emerald-600">
                      <Check className="h-3 w-3" /> Slug is available
                    </span>
                  )}
                  {slugState === "taken" && (
                    <span className="inline-flex items-center gap-1 text-red-600">
                      <X className="h-3 w-3" /> Slug is already in use
                    </span>
                  )}
                </div>
              </div>
            </Field>

            <Field label="Excerpt" hint="Short summary shown on the news listing.">
              <Textarea value={excerpt} onChange={(e) => setExcerpt(e.target.value)} rows={3} maxLength={400} />
            </Field>

            <ImageField label="Featured image" value={imageUrl} onChange={setImageUrl} />
          </section>

          <section className="space-y-3 rounded-xl border bg-white p-5 shadow-sm">
            <h2 className="text-sm font-semibold">Article body</h2>
            <BlocksEditor value={blocks} onChange={setBlocks} />
          </section>

          <section className="space-y-4 rounded-xl border bg-white p-5 shadow-sm">
            <h2 className="text-sm font-semibold">Publishing</h2>
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="Status">
                <Select value={status} onValueChange={(v) => setStatus(v as PostStatus)}>
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="draft">Draft</SelectItem>
                    <SelectItem value="published">Published</SelectItem>
                  </SelectContent>
                </Select>
              </Field>
              <Field
                label="Publish date"
                hint="Leave empty to use the moment you publish. A future date schedules the post."
                error={errors.publishedAt}
              >
                <Input type="datetime-local" value={publishedAt} onChange={(e) => setPublishedAt(e.target.value)} />
              </Field>
            </div>
            <p className="text-xs text-muted-foreground">
              Changing the status here takes effect when you press <strong>Save</strong>. The Publish button saves and publishes in one step.
            </p>
          </section>

          <section className="rounded-xl border bg-white p-5 shadow-sm">
            <h2 className="mb-3 text-sm font-semibold">Search engine listing</h2>
            <SeoFields
              title={seoTitle}
              description={seoDescription}
              onTitleChange={setSeoTitle}
              onDescriptionChange={setSeoDescription}
              slugPreview={`/${slug}`}
            />
          </section>
        </div>

        {/* ---------------- preview column ---------------- */}
        <aside className="xl:sticky xl:top-4">
          <div className="overflow-hidden rounded-xl border bg-white shadow-sm">
            <div className="flex items-center justify-between border-b bg-slate-50 px-4 py-2 text-xs font-medium uppercase tracking-wide text-slate-500">
              <span>Live preview</span>
              <span className="normal-case tracking-normal">How the article page will read</span>
            </div>
            <div className="max-h-[calc(100vh-8rem)] overflow-y-auto">
              {imageUrl ? (
                <img src={imageUrl} alt="" className="h-48 w-full object-cover" />
              ) : (
                <div className="flex h-32 items-center justify-center bg-slate-100 text-sm text-slate-400">No featured image</div>
              )}
              <div className="p-6">
                <p className="text-xs font-semibold uppercase tracking-wider text-[#21c7e9]">News &amp; insights</p>
                <h1 className="mt-2 text-2xl font-semibold leading-tight text-[#101b3d]">{title || "Untitled post"}</h1>
                <p className="mt-1 text-sm text-slate-500">{formatLongDate(fromLocalInput(publishedAt))}</p>
                {excerpt && <p className="mt-4 text-sm italic text-slate-600">{excerpt}</p>}

                <div className="prose mt-6">
                  {previewBlocks.length === 0 && <p className="text-sm text-slate-400">The article body will appear here as you write.</p>}
                  {previewBlocks.map((b, i) =>
                    b.type === "h" ? (
                      <h2 key={i} className="article-h">
                        {b.text}
                      </h2>
                    ) : b.type === "p" ? (
                      <p key={i}>{b.text}</p>
                    ) : (
                      <ul key={i} className="article-list list-disc">
                        {b.items.map((it, j) => (
                          <li key={j}>
                            {it.term && <strong>{it.term}: </strong>}
                            {it.text}
                          </li>
                        ))}
                      </ul>
                    ),
                  )}
                </div>
              </div>
            </div>
          </div>
        </aside>
      </div>

      <ConfirmDialog
        open={deleteOpen}
        onOpenChange={setDeleteOpen}
        title="Delete this post?"
        description="The post will be permanently removed from the website. This cannot be undone."
        confirmLabel="Delete post"
        destructive
        onConfirm={handleDelete}
      />
    </div>
  );
}
