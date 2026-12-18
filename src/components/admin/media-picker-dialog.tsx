import { useEffect, useRef, useState, type DragEvent, type KeyboardEvent } from "react";
import { CircleCheck, CircleX, FileText, LoaderCircle, Search, TriangleAlert, Upload } from "lucide-react";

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
import { Progress } from "@/components/ui/progress";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import type { MediaRow } from "@/lib/cms/types";
import {
  MAX_MEDIA_BYTES,
  MEDIA_ACCEPT,
  MEDIA_LIST_LIMIT,
  formatBytes,
  isImageMime,
  mediaPreviewUrl,
  useDebouncedValue,
  useMediaList,
  useMediaUploader,
  type MediaKind,
} from "@/lib/cms/media";
import { cn } from "@/lib/utils";

/* -------------------------------------------------------------------------- */
/* Thumbnail                                                                  */
/* -------------------------------------------------------------------------- */

export function MediaThumb({ item, className }: { item: MediaRow; className?: string | undefined }) {
  const [failed, setFailed] = useState(false);
  const showImage = isImageMime(item.mime) && !failed;

  return (
    <div className={cn("flex h-full w-full items-center justify-center bg-slate-100", className)}>
      {showImage ? (
        <img
          src={mediaPreviewUrl(item)}
          alt={item.alt ?? ""}
          loading="lazy"
          onError={() => setFailed(true)}
          className="h-full w-full object-cover"
        />
      ) : (
        <div className="flex flex-col items-center gap-1 text-slate-500">
          <FileText className="h-8 w-8" aria-hidden="true" />
          <span className="text-[11px] font-semibold uppercase tracking-wide">
            {item.mime === "application/pdf" ? "PDF" : "File"}
          </span>
        </div>
      )}
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/* Grid with loading / error / empty states                                   */
/* -------------------------------------------------------------------------- */

export function MediaGridView({
  items,
  loading,
  error,
  selectedId,
  onSelect,
  onActivate,
  onRetry,
  emptyTitle = "No files found",
  emptyText = "Upload an image or PDF to get started.",
}: {
  items: MediaRow[];
  loading: boolean;
  error: string | null;
  selectedId: string | null;
  onSelect: (item: MediaRow) => void;
  onActivate?: ((item: MediaRow) => void) | undefined;
  onRetry: () => void;
  emptyTitle?: string;
  emptyText?: string;
}) {
  if (loading) {
    return (
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5" aria-busy="true">
        {Array.from({ length: 10 }, (_, index) => (
          <div key={index} className="space-y-2">
            <Skeleton className="aspect-square w-full rounded-lg" />
            <Skeleton className="h-3 w-3/4" />
          </div>
        ))}
      </div>
    );
  }

  if (error) {
    return (
      <div role="alert" className="flex flex-col items-center gap-3 rounded-lg border border-red-200 bg-red-50 px-6 py-10 text-center">
        <TriangleAlert className="h-6 w-6 text-red-600" aria-hidden="true" />
        <div>
          <p className="font-medium text-red-900">Could not load the media library</p>
          <p className="mt-1 text-sm text-red-700">{error}</p>
        </div>
        <Button variant="outline" size="sm" onClick={onRetry}>
          Try again
        </Button>
      </div>
    );
  }

  if (items.length === 0) {
    return (
      <div className="flex flex-col items-center gap-2 rounded-lg border border-dashed px-6 py-14 text-center">
        <FileText className="h-8 w-8 text-slate-400" aria-hidden="true" />
        <p className="font-medium text-slate-900">{emptyTitle}</p>
        <p className="max-w-sm text-sm text-muted-foreground">{emptyText}</p>
      </div>
    );
  }

  return (
    <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5">
      {items.map((item) => {
        const selected = item.id === selectedId;
        return (
          <li key={item.id}>
            <button
              type="button"
              aria-pressed={selected}
              onClick={() => onSelect(item)}
              onDoubleClick={() => onActivate?.(item)}
              className={cn(
                "w-full overflow-hidden rounded-lg border bg-white text-left transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#21c7e9] focus-visible:ring-offset-2",
                selected ? "border-[#21c7e9] ring-2 ring-[#21c7e9]" : "hover:border-slate-400",
              )}
            >
              <div className="aspect-square">
                <MediaThumb item={item} />
              </div>
              <div className="px-2.5 py-2">
                <p className="truncate text-xs font-medium text-slate-900" title={item.name ?? undefined}>
                  {item.name}
                </p>
                <p className="text-[11px] text-muted-foreground">
                  {formatBytes(item.size_bytes)}
                  {item.width && item.height ? ` · ${item.width}×${item.height}` : ""}
                </p>
              </div>
            </button>
          </li>
        );
      })}
    </ul>
  );
}

/* -------------------------------------------------------------------------- */
/* Drag-and-drop upload zone                                                  */
/* -------------------------------------------------------------------------- */

export function MediaUploadZone({
  onUploaded,
  className,
}: {
  onUploaded?: ((items: MediaRow[]) => void) | undefined;
  className?: string | undefined;
}) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [dragging, setDragging] = useState(false);
  const { jobs, upload, clearFinished, uploading } = useMediaUploader();

  const handleFiles = async (list: FileList | File[] | null) => {
    const files = list ? Array.from(list) : [];
    if (files.length === 0) return;
    const rows = await upload(files);
    if (rows.length > 0) onUploaded?.(rows);
  };

  const onDrop = (event: DragEvent<HTMLDivElement>) => {
    event.preventDefault();
    setDragging(false);
    void handleFiles(event.dataTransfer.files);
  };

  const onKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    if (event.key === "Enter" || event.key === " ") {
      event.preventDefault();
      inputRef.current?.click();
    }
  };

  const hasFinished = jobs.some((job) => job.status === "done" || job.status === "error");

  return (
    <div className={cn("space-y-3", className)}>
      <div
        role="button"
        tabIndex={0}
        aria-label="Upload files. Drag and drop or press Enter to browse."
        onClick={() => inputRef.current?.click()}
        onKeyDown={onKeyDown}
        onDragOver={(event) => {
          event.preventDefault();
          setDragging(true);
        }}
        onDragLeave={() => setDragging(false)}
        onDrop={onDrop}
        className={cn(
          "flex cursor-pointer flex-col items-center justify-center gap-2 rounded-xl border-2 border-dashed px-6 py-8 text-center transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#21c7e9] focus-visible:ring-offset-2",
          dragging ? "border-[#21c7e9] bg-cyan-50" : "border-slate-300 bg-slate-50 hover:border-slate-400",
        )}
      >
        <Upload className="h-6 w-6 text-[#101b3d]" aria-hidden="true" />
        <p className="text-sm font-medium text-slate-900">
          Drag files here, or <span className="text-[#0e8fa8] underline">browse</span>
        </p>
        <p className="text-xs text-muted-foreground">
          JPG, PNG, WebP, SVG or PDF · up to {formatBytes(MAX_MEDIA_BYTES)} each
        </p>
        <input
          ref={inputRef}
          type="file"
          multiple
          accept={MEDIA_ACCEPT}
          className="sr-only"
          tabIndex={-1}
          onChange={(event) => {
            void handleFiles(event.target.files);
            event.target.value = "";
          }}
        />
      </div>

      {jobs.length > 0 ? (
        <div className="space-y-2 rounded-lg border bg-white p-3" aria-live="polite">
          <ul className="space-y-2">
            {jobs.map((job) => (
              <li key={job.id} className="space-y-1">
                <div className="flex items-center gap-2 text-sm">
                  {job.status === "done" ? (
                    <CircleCheck className="h-4 w-4 shrink-0 text-emerald-600" aria-hidden="true" />
                  ) : job.status === "error" ? (
                    <CircleX className="h-4 w-4 shrink-0 text-red-600" aria-hidden="true" />
                  ) : (
                    <LoaderCircle className="h-4 w-4 shrink-0 animate-spin text-slate-500" aria-hidden="true" />
                  )}
                  <span className="min-w-0 flex-1 truncate">{job.name}</span>
                  <span className="shrink-0 text-xs text-muted-foreground">
                    {job.status === "queued" ? "Waiting" : job.status === "error" ? "Failed" : `${job.progress}%`}
                  </span>
                </div>
                {job.status === "error" ? (
                  <p className="pl-6 text-xs text-red-600">{job.error}</p>
                ) : job.status !== "done" ? (
                  <Progress value={job.progress} className="h-1.5" />
                ) : null}
              </li>
            ))}
          </ul>
          {hasFinished && !uploading ? (
            <Button type="button" variant="ghost" size="sm" onClick={clearFinished}>
              Clear list
            </Button>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/* Picker dialog                                                              */
/* -------------------------------------------------------------------------- */

export function MediaPickerDialog({
  open,
  onOpenChange,
  onSelect,
  kind: initialKind = "image",
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onSelect: (item: MediaRow) => void;
  /** Starting file-type filter. Defaults to images because the picker mainly feeds image fields. */
  kind?: MediaKind;
}) {
  const [tab, setTab] = useState<"library" | "upload">("library");
  const [search, setSearch] = useState("");
  const [kind, setKind] = useState<MediaKind>(initialKind);
  const [selected, setSelected] = useState<MediaRow | null>(null);

  const debouncedSearch = useDebouncedValue(search);
  const { data, loading, error, refetch } = useMediaList(debouncedSearch, { kind });

  useEffect(() => {
    if (!open) {
      setSelected(null);
      setTab("library");
      setSearch("");
      setKind(initialKind);
    }
  }, [open, initialKind]);

  const confirm = (item: MediaRow | null) => {
    if (!item) return;
    onSelect(item);
    onOpenChange(false);
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="flex max-h-[88vh] w-[calc(100%-1.5rem)] flex-col gap-0 p-0 sm:max-w-4xl">
        <DialogHeader className="border-b px-6 py-4 text-left">
          <DialogTitle>Choose from the media library</DialogTitle>
          <DialogDescription>Select an existing file or upload a new one.</DialogDescription>
        </DialogHeader>

        <Tabs
          value={tab}
          onValueChange={(value) => setTab(value === "upload" ? "upload" : "library")}
          className="flex min-h-0 flex-1 flex-col"
        >
          <div className="px-6 pt-4">
            <TabsList>
              <TabsTrigger value="library">Library</TabsTrigger>
              <TabsTrigger value="upload">Upload</TabsTrigger>
            </TabsList>
          </div>

          <TabsContent value="library" className="mt-0 flex min-h-0 flex-1 flex-col gap-3 px-6 py-4">
            <div className="flex flex-col gap-2 sm:flex-row">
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
                <SelectTrigger className="sm:w-40" aria-label="Filter by file type">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All files</SelectItem>
                  <SelectItem value="image">Images</SelectItem>
                  <SelectItem value="pdf">PDFs</SelectItem>
                </SelectContent>
              </Select>
            </div>

            <div className="min-h-[260px] flex-1 overflow-y-auto pr-1">
              <MediaGridView
                items={data}
                loading={loading}
                error={error}
                selectedId={selected?.id ?? null}
                onSelect={setSelected}
                onActivate={confirm}
                onRetry={refetch}
                emptyTitle={debouncedSearch ? "No files match your search" : "No files yet"}
                emptyText={
                  debouncedSearch
                    ? "Try a different name or change the file type filter."
                    : "Open the Upload tab to add your first file."
                }
              />
              {data.length >= MEDIA_LIST_LIMIT ? (
                <p className="mt-3 text-xs text-muted-foreground">
                  Showing the latest {MEDIA_LIST_LIMIT} files. Use search to find older ones.
                </p>
              ) : null}
            </div>
          </TabsContent>

          <TabsContent value="upload" className="mt-0 px-6 py-4">
            <MediaUploadZone
              onUploaded={(rows) => {
                const first = rows[0];
                if (first) setSelected(first);
                setTab("library");
              }}
            />
          </TabsContent>
        </Tabs>

        <DialogFooter className="items-center gap-2 border-t px-6 py-3 sm:justify-between">
          <p className="min-w-0 truncate text-sm text-muted-foreground">
            {selected ? `Selected: ${selected.name}` : "Double-click a file to select it quickly."}
          </p>
          <div className="flex gap-2">
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
              Cancel
            </Button>
            <Button type="button" disabled={!selected} onClick={() => confirm(selected)}>
              Use selected file
            </Button>
          </div>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
