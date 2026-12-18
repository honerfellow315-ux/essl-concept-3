import { useEffect, useRef, useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { format } from "date-fns";
import { Copy, ExternalLink, LoaderCircle, RefreshCw, Save, Search, Trash2 } from "lucide-react";
import { toast } from "sonner";

import { AdminPageHeader } from "@/components/admin/page-header";
import { ConfirmDialog } from "@/components/admin/confirm-dialog";
import { Field } from "@/components/admin/field";
import { MediaGridView, MediaThumb, MediaUploadZone } from "@/components/admin/media-picker-dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Progress } from "@/components/ui/progress";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import type { MediaRow } from "@/lib/cms/types";
import {
  MEDIA_ACCEPT,
  MEDIA_LIST_LIMIT,
  deleteMedia,
  formatBytes,
  getErrorMessage,
  isImageMime,
  replaceMedia,
  updateMediaAlt,
  useDebouncedValue,
  useInvalidateMedia,
  useMediaList,
  type MediaKind,
} from "@/lib/cms/media";

export const Route = createFileRoute("/admin/media")({
  head: () => ({
    meta: [{ title: "Media library | ESSL Admin" }, { name: "robots", content: "noindex,nofollow" }],
  }),
  component: MediaPage,
});

function MediaPage() {
  const [search, setSearch] = useState("");
  const [kind, setKind] = useState<MediaKind>("all");
  const [selected, setSelected] = useState<MediaRow | null>(null);

  const debouncedSearch = useDebouncedValue(search);
  const { data, loading, error, refetch } = useMediaList(debouncedSearch, { kind });

  // Keep the open detail panel in sync with fresh data (e.g. after a replace or alt edit).
  useEffect(() => {
    if (!selected) return;
    const fresh = data.find((item) => item.id === selected.id);
    if (fresh && fresh !== selected) setSelected(fresh);
  }, [data, selected]);

  const filtered = debouncedSearch.length > 0 || kind !== "all";

  return (
    <div className="space-y-6">
      <AdminPageHeader
        title="Media library"
        description="Images and PDFs used across the website. Upload once, then reuse them anywhere you see “Choose from library”."
      />

      <MediaUploadZone
        onUploaded={(rows) => {
          const only = rows.length === 1 ? rows[0] : undefined;
          if (only) setSelected(only);
        }}
      />

      <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" aria-hidden="true" />
          <Input
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            placeholder="Search by file name"
            aria-label="Search media by file name"
            className="pl-9"
          />
        </div>
        <Select value={kind} onValueChange={(value) => setKind(value as MediaKind)}>
          <SelectTrigger className="sm:w-44" aria-label="Filter by file type">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All files</SelectItem>
            <SelectItem value="image">Images</SelectItem>
            <SelectItem value="pdf">PDFs</SelectItem>
          </SelectContent>
        </Select>
      </div>

      <MediaGridView
        items={data}
        loading={loading}
        error={error}
        selectedId={selected?.id ?? null}
        onSelect={setSelected}
        onActivate={setSelected}
        onRetry={refetch}
        emptyTitle={filtered ? "No files match your filters" : "Your media library is empty"}
        emptyText={
          filtered
            ? "Try a different name or clear the file type filter."
            : "Drag images or PDFs into the box above to add your first files."
        }
      />

      {!loading && !error && data.length > 0 ? (
        <p className="text-xs text-muted-foreground">
          {data.length} {data.length === 1 ? "file" : "files"}
          {data.length >= MEDIA_LIST_LIMIT ? ` (latest ${MEDIA_LIST_LIMIT} shown — use search to find older files)` : ""}
        </p>
      ) : null}

      <Sheet open={selected !== null} onOpenChange={(open) => (open ? undefined : setSelected(null))}>
        <SheetContent side="right" className="w-full overflow-y-auto sm:max-w-md">
          {selected ? <MediaDetail key={selected.id} item={selected} onClose={() => setSelected(null)} /> : null}
        </SheetContent>
      </Sheet>
    </div>
  );
}

function MediaDetail({ item, onClose }: { item: MediaRow; onClose: () => void }) {
  const invalidate = useInvalidateMedia();
  const replaceInputRef = useRef<HTMLInputElement>(null);

  const [alt, setAlt] = useState(item.alt ?? "");
  const [savingAlt, setSavingAlt] = useState(false);
  const [replaceProgress, setReplaceProgress] = useState<number | null>(null);
  const [confirmOpen, setConfirmOpen] = useState(false);

  const isImage = isImageMime(item.mime);
  const altChanged = alt.trim() !== (item.alt ?? "").trim();

  const copyUrl = async () => {
    try {
      await navigator.clipboard.writeText(item.url);
      toast.success("Link copied to clipboard");
    } catch {
      toast.error("Could not copy automatically. Select the link and copy it manually.");
    }
  };

  const saveAlt = async () => {
    setSavingAlt(true);
    try {
      await updateMediaAlt(item.id, alt);
      await invalidate();
      toast.success("Alt text saved");
    } catch (error) {
      toast.error(getErrorMessage(error));
    } finally {
      setSavingAlt(false);
    }
  };

  const replaceFile = async (file: File) => {
    setReplaceProgress(0);
    try {
      await replaceMedia(item.id, file, { onProgress: setReplaceProgress });
      await invalidate();
      toast.success("File replaced. The link stays the same.", {
        description: "Some browsers may keep showing the old version for up to an hour.",
      });
    } catch (error) {
      toast.error(getErrorMessage(error));
    } finally {
      setReplaceProgress(null);
    }
  };

  const remove = async () => {
    try {
      await deleteMedia(item.id);
      await invalidate();
      toast.success("File deleted");
      onClose();
    } catch (error) {
      toast.error(getErrorMessage(error));
    }
  };

  const details: { label: string; value: string }[] = [
    { label: "Type", value: item.mime ?? "unknown" },
    { label: "Size", value: formatBytes(item.size_bytes) },
    ...(item.width && item.height ? [{ label: "Dimensions", value: `${item.width} × ${item.height} px` }] : []),
    ...(item.created_at ? [{ label: "Uploaded", value: format(new Date(item.created_at), "d MMM yyyy, HH:mm") }] : []),
  ];

  return (
    <>
      <SheetHeader className="text-left">
        <SheetTitle className="break-all pr-6">{item.name}</SheetTitle>
        <SheetDescription>File details and actions</SheetDescription>
      </SheetHeader>

      <div className="mt-4 space-y-5">
        <div className="aspect-video overflow-hidden rounded-lg border bg-slate-100">
          {isImage ? (
            <MediaThumb item={item} className="[&_img]:object-contain" />
          ) : (
            <MediaThumb item={item} />
          )}
        </div>

        <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-1.5 text-sm">
          {details.map((row) => (
            <div key={row.label} className="contents">
              <dt className="text-muted-foreground">{row.label}</dt>
              <dd className="break-all text-slate-900">{row.value}</dd>
            </div>
          ))}
        </dl>

        <Field label="Public link" hint="Paste this wherever a link to the file is needed.">
          <div className="flex gap-2">
            <Input readOnly value={item.url} onFocus={(event) => event.currentTarget.select()} aria-label="Public link" />
            <Button type="button" variant="outline" size="icon" onClick={() => void copyUrl()} aria-label="Copy link">
              <Copy className="h-4 w-4" />
            </Button>
            <Button type="button" variant="outline" size="icon" asChild>
              <a href={item.url} target="_blank" rel="noreferrer" aria-label="Open file in a new tab">
                <ExternalLink className="h-4 w-4" />
              </a>
            </Button>
          </div>
        </Field>

        {isImage ? (
          <Field label="Alt text" hint="Describe the image for people using screen readers. It also helps search engines.">
            <div className="flex gap-2">
              <Input value={alt} onChange={(event) => setAlt(event.target.value)} maxLength={200} placeholder="e.g. Security officer at a retail entrance" />
              <Button type="button" onClick={() => void saveAlt()} disabled={!altChanged || savingAlt}>
                {savingAlt ? <LoaderCircle className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
                <span className="sr-only sm:not-sr-only sm:ml-2">Save</span>
              </Button>
            </div>
          </Field>
        ) : null}

        <div className="space-y-2 border-t pt-4">
          <p className="text-sm font-medium text-slate-900">Replace file</p>
          <p className="text-xs text-muted-foreground">
            Upload a new version of the same file type. The public link stays exactly the same, so pages using it update
            automatically.
          </p>
          <input
            ref={replaceInputRef}
            type="file"
            accept={MEDIA_ACCEPT}
            className="sr-only"
            tabIndex={-1}
            onChange={(event) => {
              const file = event.target.files?.[0];
              event.target.value = "";
              if (file) void replaceFile(file);
            }}
          />
          {replaceProgress !== null ? (
            <Progress value={replaceProgress} className="h-1.5" />
          ) : (
            <Button type="button" variant="outline" onClick={() => replaceInputRef.current?.click()}>
              <RefreshCw className="mr-2 h-4 w-4" />
              Choose replacement
            </Button>
          )}
        </div>

        <div className="border-t pt-4">
          <Button type="button" variant="destructive" onClick={() => setConfirmOpen(true)}>
            <Trash2 className="mr-2 h-4 w-4" />
            Delete file
          </Button>
          <p className="mt-2 text-xs text-muted-foreground">
            Pages that still use this file will show a broken image, so check before deleting.
          </p>
        </div>
      </div>

      <ConfirmDialog
        open={confirmOpen}
        onOpenChange={setConfirmOpen}
        title="Delete this file?"
        description={`“${item.name}” will be permanently removed from the library and from storage. This cannot be undone.`}
        confirmLabel="Delete file"
        destructive
        onConfirm={remove}
      />
    </>
  );
}
