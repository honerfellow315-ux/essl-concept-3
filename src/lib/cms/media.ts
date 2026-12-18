import { useCallback, useEffect, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";

import { logActivity } from "@/lib/cms/api";
import type { MediaRow } from "@/lib/cms/types";
import { supabase } from "@/lib/supabase/client";

/* -------------------------------------------------------------------------- */
/* Constants                                                                  */
/* -------------------------------------------------------------------------- */

export const MEDIA_BUCKET = "media";
export const MAX_MEDIA_BYTES = 8 * 1024 * 1024;
export const MEDIA_LIST_LIMIT = 300;
export const MEDIA_QUERY_KEY = ["cms", "media"] as const;

const MIME_TO_EXT: Record<string, string> = {
  "image/jpeg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
  "image/svg+xml": "svg",
  "application/pdf": "pdf",
};

const EXT_TO_MIME: Record<string, string> = {
  jpg: "image/jpeg",
  jpeg: "image/jpeg",
  png: "image/png",
  webp: "image/webp",
  svg: "image/svg+xml",
  pdf: "application/pdf",
};

/** Value for the `accept` attribute of file inputs. */
export const MEDIA_ACCEPT =
  ".jpg,.jpeg,.png,.webp,.svg,.pdf,image/jpeg,image/png,image/webp,image/svg+xml,application/pdf";

export type MediaKind = "all" | "image" | "pdf";

/* -------------------------------------------------------------------------- */
/* Small helpers                                                              */
/* -------------------------------------------------------------------------- */

export function getErrorMessage(error: unknown): string {
  if (error instanceof Error) return error.message;
  if (typeof error === "string") return error;
  if (error && typeof error === "object" && "message" in error) {
    const message = (error as { message?: unknown }).message;
    if (typeof message === "string") return message;
  }
  return "Something went wrong. Please try again.";
}

export function formatBytes(value: number | string | null | undefined): string {
  const bytes = Number(value ?? 0);
  if (!Number.isFinite(bytes) || bytes <= 0) return "0 B";
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(bytes < 10 * 1024 ? 1 : 0)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export function isImageMime(mime: string | null | undefined): boolean {
  return typeof mime === "string" && mime.startsWith("image/");
}

export function isPdfMime(mime: string | null | undefined): boolean {
  return mime === "application/pdf";
}

/** Debounces a fast-changing value (used for search boxes). */
export function useDebouncedValue<T>(value: T, delayMs = 250): T {
  const [debounced, setDebounced] = useState(value);
  useEffect(() => {
    const timer = window.setTimeout(() => setDebounced(value), delayMs);
    return () => window.clearTimeout(timer);
  }, [value, delayMs]);
  return debounced;
}

/**
 * Files that were replaced in this browser session get a cache-busting query
 * string for previews only. The stored (public) URL never changes.
 */
const replacedAt = new Map<string, number>();

export function mediaPreviewUrl(item: Pick<MediaRow, "id" | "url">): string {
  const stamp = replacedAt.get(item.id);
  if (!stamp) return item.url;
  return `${item.url}${item.url.includes("?") ? "&" : "?"}v=${stamp}`;
}

async function safeLog(entry: Parameters<typeof logActivity>[0]): Promise<void> {
  try {
    await logActivity(entry);
  } catch (error) {
    console.error("Failed to write activity log", error);
  }
}

/* -------------------------------------------------------------------------- */
/* Validation                                                                 */
/* -------------------------------------------------------------------------- */

export function resolveMime(file: File): string | null {
  const reported = file.type.toLowerCase();
  const normalised = reported === "image/jpg" ? "image/jpeg" : reported;
  if (MIME_TO_EXT[normalised]) return normalised;
  const ext = file.name.split(".").pop()?.toLowerCase() ?? "";
  return EXT_TO_MIME[ext] ?? null;
}

/** Throws a friendly error when the file is not allowed; returns the resolved MIME type. */
export async function validateMediaFile(file: File): Promise<string> {
  if (file.size === 0) throw new Error("This file is empty.");
  if (file.size > MAX_MEDIA_BYTES) {
    throw new Error(`File is too large (${formatBytes(file.size)}). The maximum size is 8 MB.`);
  }
  const mime = resolveMime(file);
  if (!mime) throw new Error("Unsupported file type. Please upload a JPG, PNG, WebP, SVG or PDF file.");

  if (mime === "image/svg+xml") {
    const text = await file.text();
    if (/<script[\s>]|\son[a-z]+\s*=|javascript:/i.test(text)) {
      throw new Error("This SVG contains scripts or event handlers and cannot be uploaded.");
    }
  }
  return mime;
}

function readImageSize(file: File): Promise<{ width: number | null; height: number | null }> {
  return new Promise((resolve) => {
    const objectUrl = URL.createObjectURL(file);
    const img = new Image();
    const finish = (width: number | null, height: number | null) => {
      URL.revokeObjectURL(objectUrl);
      resolve({ width, height });
    };
    img.onload = () => finish(img.naturalWidth || null, img.naturalHeight || null);
    img.onerror = () => finish(null, null);
    img.src = objectUrl;
  });
}

async function readDimensions(
  file: File,
  mime: string,
): Promise<{ width: number | null; height: number | null }> {
  if (!isImageMime(mime)) return { width: null, height: null };
  const size = await readImageSize(file);
  if (mime !== "image/svg+xml" && (!size.width || !size.height)) {
    throw new Error("This image could not be read. It may be corrupted.");
  }
  return size;
}

/* -------------------------------------------------------------------------- */
/* Storage plumbing                                                           */
/* -------------------------------------------------------------------------- */

function readEnv(name: string): string {
  const value = (import.meta.env as Record<string, unknown>)[name];
  if (typeof value !== "string" || value.length === 0) {
    throw new Error(`Missing environment variable ${name}.`);
  }
  return value;
}

async function getAccess(): Promise<{ token: string; userId: string }> {
  const { data, error } = await supabase.auth.getSession();
  if (error || !data.session) throw new Error("Your session has expired. Please sign in again.");
  return { token: data.session.access_token, userId: data.session.user.id };
}

function safeFileName(originalName: string, mime: string): string {
  const dot = originalName.lastIndexOf(".");
  const base = dot > 0 ? originalName.slice(0, dot) : originalName;
  const cleaned = base
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 60);
  return `${cleaned || "file"}.${MIME_TO_EXT[mime] ?? "bin"}`;
}

function buildStoragePath(originalName: string, mime: string): string {
  const now = new Date();
  const yyyy = String(now.getFullYear());
  const mm = String(now.getMonth() + 1).padStart(2, "0");
  return `uploads/${yyyy}/${mm}/${crypto.randomUUID()}-${safeFileName(originalName, mime)}`;
}

/** Uploads a file with real progress events (the supabase-js storage client has none). */
function sendObject(args: {
  path: string;
  file: File;
  mime: string;
  token: string;
  upsert: boolean;
  onProgress?: ((percent: number) => void) | undefined;
}): Promise<void> {
  const base = readEnv("VITE_SUPABASE_URL").replace(/\/$/, "");
  const anonKey = readEnv("VITE_SUPABASE_ANON_KEY");
  const encodedPath = args.path.split("/").map(encodeURIComponent).join("/");
  const endpoint = `${base}/storage/v1/object/${MEDIA_BUCKET}/${encodedPath}`;

  return new Promise<void>((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open("POST", endpoint);
    xhr.setRequestHeader("Authorization", `Bearer ${args.token}`);
    xhr.setRequestHeader("apikey", anonKey);
    xhr.setRequestHeader("Content-Type", args.mime);
    xhr.setRequestHeader("Cache-Control", "max-age=3600");
    xhr.setRequestHeader("x-upsert", args.upsert ? "true" : "false");

    xhr.upload.onprogress = (event) => {
      if (event.lengthComputable && args.onProgress) {
        args.onProgress(Math.min(99, Math.round((event.loaded / event.total) * 100)));
      }
    };
    xhr.onload = () => {
      if (xhr.status >= 200 && xhr.status < 300) {
        args.onProgress?.(100);
        resolve();
        return;
      }
      let message = `Upload failed (${xhr.status}).`;
      try {
        const body = JSON.parse(xhr.responseText) as { message?: string; error?: string };
        message = body.message ?? body.error ?? message;
      } catch {
        /* keep default message */
      }
      reject(new Error(message));
    };
    xhr.onerror = () => reject(new Error("Network error while uploading. Check your connection and try again."));
    xhr.onabort = () => reject(new Error("Upload cancelled."));
    xhr.send(args.file);
  });
}

async function fetchMediaRow(id: string): Promise<MediaRow> {
  const { data, error } = await supabase.from("media").select("*").eq("id", id).single();
  if (error || !data) throw new Error(error?.message ?? "This file no longer exists.");
  return data as MediaRow;
}

/* -------------------------------------------------------------------------- */
/* Public API                                                                 */
/* -------------------------------------------------------------------------- */

export async function uploadMedia(
  file: File,
  opts?: { alt?: string | undefined; onProgress?: ((percent: number) => void) | undefined },
): Promise<MediaRow> {
  const mime = await validateMediaFile(file);
  const { width, height } = await readDimensions(file, mime);
  const { token, userId } = await getAccess();
  const path = buildStoragePath(file.name, mime);

  await sendObject({ path, file, mime, token, upsert: false, onProgress: opts?.onProgress });

  const url = supabase.storage.from(MEDIA_BUCKET).getPublicUrl(path).data.publicUrl;
  const { data, error } = await supabase
    .from("media")
    .insert({
      bucket: MEDIA_BUCKET,
      path,
      url,
      name: file.name,
      alt: opts?.alt?.trim() ?? "",
      mime,
      size_bytes: file.size,
      width,
      height,
      uploaded_by: userId,
    })
    .select()
    .single();

  if (error || !data) {
    // Do not leave an orphaned object behind when the database insert fails.
    await supabase.storage.from(MEDIA_BUCKET).remove([path]);
    throw new Error(error?.message ?? "The file was uploaded but could not be saved to the library.");
  }

  const row = data as MediaRow;
  await safeLog({
    action: "create",
    entity: "media",
    entityId: row.id,
    summary: `Uploaded ${file.name}`,
    meta: { mime, size_bytes: file.size },
  });
  return row;
}

/** Overwrites the stored object so the public URL stays exactly the same. */
export async function replaceMedia(
  id: string,
  file: File,
  opts?: { onProgress?: ((percent: number) => void) | undefined },
): Promise<MediaRow> {
  const existing = await fetchMediaRow(id);
  const mime = await validateMediaFile(file);
  if (mime !== existing.mime) {
    throw new Error("The replacement must be the same file type as the original so the link keeps working.");
  }
  const { width, height } = await readDimensions(file, mime);
  const { token } = await getAccess();

  await sendObject({
    path: existing.path,
    file,
    mime,
    token,
    upsert: true,
    onProgress: opts?.onProgress,
  });

  const { data, error } = await supabase
    .from("media")
    .update({ size_bytes: file.size, width, height })
    .eq("id", id)
    .select()
    .single();
  if (error || !data) throw new Error(error?.message ?? "The file was replaced but its details could not be updated.");

  replacedAt.set(id, Date.now());
  const row = data as MediaRow;
  await safeLog({
    action: "update",
    entity: "media",
    entityId: id,
    summary: `Replaced file ${existing.name}`,
    meta: { size_bytes: file.size },
  });
  return row;
}

export async function updateMediaAlt(id: string, alt: string): Promise<MediaRow> {
  const { data, error } = await supabase
    .from("media")
    .update({ alt: alt.trim() })
    .eq("id", id)
    .select()
    .single();
  if (error || !data) throw new Error(error?.message ?? "Could not save the alt text.");
  const row = data as MediaRow;
  await safeLog({ action: "update", entity: "media", entityId: id, summary: `Updated alt text for ${row.name}` });
  return row;
}

export async function deleteMedia(id: string): Promise<void> {
  const existing = await fetchMediaRow(id);
  const { error: storageError } = await supabase.storage.from(MEDIA_BUCKET).remove([existing.path]);
  if (storageError) throw new Error(storageError.message);

  const { error } = await supabase.from("media").delete().eq("id", id);
  if (error) throw new Error(error.message);

  replacedAt.delete(id);
  await safeLog({
    action: "delete",
    entity: "media",
    entityId: id,
    summary: `Deleted ${existing.name}`,
    meta: { path: existing.path },
  });
}

function escapeLike(value: string): string {
  return value.replace(/[\\%_]/g, (char) => `\\${char}`);
}

export function useMediaList(query: string, opts?: { kind?: MediaKind | undefined }) {
  const kind: MediaKind = opts?.kind ?? "all";
  const term = query.trim();

  const result = useQuery({
    queryKey: [...MEDIA_QUERY_KEY, term, kind],
    staleTime: 15_000,
    queryFn: async (): Promise<MediaRow[]> => {
      let request = supabase
        .from("media")
        .select("*")
        .order("created_at", { ascending: false })
        .limit(MEDIA_LIST_LIMIT);
      if (term) request = request.ilike("name", `%${escapeLike(term)}%`);
      if (kind === "image") request = request.like("mime", "image/%");
      if (kind === "pdf") request = request.eq("mime", "application/pdf");
      const { data, error } = await request;
      if (error) throw new Error(error.message);
      return (data ?? []) as MediaRow[];
    },
  });

  return {
    data: result.data ?? [],
    loading: result.isLoading,
    error: result.error ? getErrorMessage(result.error) : null,
    refetch: () => {
      void result.refetch();
    },
  };
}

/** Returns a function that refreshes every cached media list. */
export function useInvalidateMedia(): () => Promise<void> {
  const queryClient = useQueryClient();
  return useCallback(() => queryClient.invalidateQueries({ queryKey: MEDIA_QUERY_KEY }), [queryClient]);
}

/* -------------------------------------------------------------------------- */
/* Upload queue hook (shared by the library page and the picker dialog)       */
/* -------------------------------------------------------------------------- */

export type UploadJob = {
  id: string;
  name: string;
  progress: number;
  status: "queued" | "uploading" | "done" | "error";
  error: string | null;
};

const UPLOAD_CONCURRENCY = 3;

export function useMediaUploader() {
  const [jobs, setJobs] = useState<UploadJob[]>([]);
  const invalidate = useInvalidateMedia();

  const patch = useCallback((id: string, changes: Partial<UploadJob>) => {
    setJobs((current) => current.map((job) => (job.id === id ? { ...job, ...changes } : job)));
  }, []);

  const upload = useCallback(
    async (files: File[]): Promise<MediaRow[]> => {
      if (files.length === 0) return [];
      const queued: UploadJob[] = files.map((file) => ({
        id: crypto.randomUUID(),
        name: file.name,
        progress: 0,
        status: "queued",
        error: null,
      }));
      setJobs((current) => [...queued, ...current].slice(0, 25));

      const results: MediaRow[] = [];
      let cursor = 0;

      const worker = async () => {
        while (cursor < files.length) {
          const index = cursor++;
          const file = files[index];
          const job = queued[index];
          if (!file || !job) continue;
          patch(job.id, { status: "uploading" });
          try {
            const row = await uploadMedia(file, {
              onProgress: (percent) => patch(job.id, { progress: percent }),
            });
            results.push(row);
            patch(job.id, { status: "done", progress: 100 });
          } catch (error) {
            const message = getErrorMessage(error);
            patch(job.id, { status: "error", error: message });
            toast.error(`${file.name}: ${message}`);
          }
        }
      };

      await Promise.all(Array.from({ length: Math.min(UPLOAD_CONCURRENCY, files.length) }, worker));

      if (results.length > 0) {
        toast.success(results.length === 1 ? "File uploaded" : `${results.length} files uploaded`);
        await invalidate();
      }
      return results;
    },
    [invalidate, patch],
  );

  const clearFinished = useCallback(() => {
    setJobs((current) => current.filter((job) => job.status === "queued" || job.status === "uploading"));
  }, []);

  return {
    jobs,
    upload,
    clearFinished,
    uploading: jobs.some((job) => job.status === "queued" || job.status === "uploading"),
  };
}
