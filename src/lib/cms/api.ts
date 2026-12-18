import { useCallback } from "react";
import { useQuery } from "@tanstack/react-query";

import { supabase } from "@/lib/supabase/client";

const EMPTY_LIST: never[] = [];

/** Turns any thrown value (Error, PostgrestError, string) into a readable message. */
export function getErrorMessage(
  e: unknown,
  fallback = "Something went wrong. Please try again.",
): string {
  if (e instanceof Error && e.message) return e.message;
  if (
    e &&
    typeof e === "object" &&
    "message" in e &&
    typeof (e as { message: unknown }).message === "string"
  ) {
    return (e as { message: string }).message || fallback;
  }
  if (typeof e === "string" && e) return e;
  return fallback;
}

/** URL-safe slug: lowercase ASCII, words joined by single hyphens, no leading/trailing hyphen. */
export function slugify(text: string): string {
  return text
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/&/g, " and ")
    .replace(/['\u2019]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 80)
    .replace(/-+$/g, "");
}

/**
 * Writes an activity log row for the current user. Never throws: a logging
 * failure must not break the action that was just performed.
 */
export async function logActivity(a: {
  action: string;
  entity: string;
  entityId?: string;
  summary: string;
  meta?: Record<string, unknown>;
}): Promise<void> {
  try {
    const { data } = await supabase.auth.getSession();
    const user = data.session?.user;
    if (!user) return;
    const { error } = await supabase.from("activity_logs").insert({
      actor_id: user.id,
      actor_email: user.email ?? null,
      action: a.action,
      entity: a.entity,
      entity_id: a.entityId ?? null,
      summary: a.summary,
      meta: a.meta ?? {},
    });
    if (error) console.warn("[cms] activity log failed:", error.message);
  } catch (e) {
    console.warn("[cms] activity log failed:", getErrorMessage(e));
  }
}

type ListOptions = {
  orderBy?: string;
  ascending?: boolean;
  filters?: Record<string, unknown>;
};

/**
 * Loads rows from a table. `null` filter values match IS NULL, arrays match IN (...),
 * `undefined` filters are ignored. Data is not cached between mounts, so a list is
 * always fresh when a screen opens; call `refetch()` after a mutation.
 */
export function useSupabaseList<T>(
  table: string,
  opts?: ListOptions,
): { data: T[]; loading: boolean; error: string | null; refetch(): void } {
  const optionsKey = JSON.stringify(opts ?? {});

  const query = useQuery({
    queryKey: ["cms", table, optionsKey],
    gcTime: 0,
    queryFn: async (): Promise<T[]> => {
      let q = supabase.from(table).select("*");
      for (const [column, value] of Object.entries(opts?.filters ?? {})) {
        if (value === undefined) continue;
        if (value === null) q = q.is(column, null);
        else if (Array.isArray(value)) q = q.in(column, value);
        else q = q.eq(column, value as string | number | boolean);
      }
      const ordered = opts?.orderBy
        ? q.order(opts.orderBy, { ascending: opts.ascending ?? true })
        : q;
      const { data, error } = await ordered;
      if (error) throw new Error(error.message);
      return (data ?? []) as T[];
    },
  });

  const { refetch: queryRefetch } = query;
  const refetch = useCallback(() => {
    void queryRefetch();
  }, [queryRefetch]);

  return {
    data: query.data ?? (EMPTY_LIST as T[]),
    loading: query.isLoading,
    error: query.error ? getErrorMessage(query.error) : null,
    refetch,
  };
}

/** Insert or update one row and return the saved row. Throws an Error with a readable message. */
export async function upsertRow<T>(
  table: string,
  row: Partial<T>,
  opts?: { onConflict?: string },
): Promise<T> {
  const { data, error } = await supabase
    .from(table)
    .upsert(
      row as Record<string, unknown>,
      opts?.onConflict ? { onConflict: opts.onConflict } : undefined,
    )
    .select()
    .single();
  if (error) throw new Error(error.message);
  return data as T;
}

/** Delete one row. Throws if nothing was deleted (missing row or not permitted by RLS). */
export async function deleteRow(table: string, id: string, idColumn = "id"): Promise<void> {
  const { data, error } = await supabase.from(table).delete().eq(idColumn, id).select(idColumn);
  if (error) throw new Error(error.message);
  if (!data || data.length === 0) {
    throw new Error(
      "Nothing was deleted. The item may no longer exist, or you may not have permission.",
    );
  }
}
