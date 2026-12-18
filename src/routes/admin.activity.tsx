import { Fragment, useEffect, useState } from "react";
import { keepPreviousData, useMutation, useQuery } from "@tanstack/react-query";
import { createFileRoute } from "@tanstack/react-router";
import { ChevronDown, ChevronRight, Download, Search } from "lucide-react";
import Papa from "papaparse";
import { toast } from "sonner";

import { AdminPageHeader } from "@/components/admin/page-header";
import { RequireRole } from "@/components/admin/require-role";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { logActivity } from "@/lib/cms/api";
import type { ActivityLogRow } from "@/lib/cms/types";
import { supabase } from "@/lib/supabase/client";

export const Route = createFileRoute("/admin/activity")({
  head: () => ({ meta: [{ name: "robots", content: "noindex,nofollow" }] }),
  component: ActivityPage,
});

const PAGE_SIZE = 50;
const EXPORT_CHUNK = 1000;
const ALL = "all";
const BASE_ACTIONS = ["create", "update", "delete", "publish", "login", "export"];

interface Filters {
  actor: string;
  action: string;
  entity: string;
  from: string;
  to: string;
  search: string;
}

const NO_FILTERS: Filters = {
  actor: ALL,
  action: ALL,
  entity: ALL,
  from: "",
  to: "",
  search: "",
};

/** Builds a quoted "contains" pattern that is safe inside a PostgREST or() filter. */
function containsPattern(term: string): string {
  const like = term.replace(/\*/g, "").replace(/[\\%_]/g, "\\$&");
  return `"%${like.replace(/[\\"]/g, "\\$&")}%"`;
}

function logQuery(filters: Filters, withCount: boolean) {
  let query = supabase
    .from("activity_logs")
    .select("*", withCount ? { count: "exact" } : {})
    .order("created_at", { ascending: false })
    .order("id", { ascending: false });

  if (filters.actor !== ALL) query = query.eq("actor_email", filters.actor);
  if (filters.action !== ALL) query = query.eq("action", filters.action);
  if (filters.entity !== ALL) query = query.eq("entity", filters.entity);
  // Date inputs are local calendar days; the upper bound includes the whole "to" day.
  if (filters.from) {
    query = query.gte("created_at", new Date(`${filters.from}T00:00:00`).toISOString());
  }
  if (filters.to) {
    query = query.lte("created_at", new Date(`${filters.to}T23:59:59.999`).toISOString());
  }
  const term = filters.search.trim();
  if (term) {
    const pattern = containsPattern(term);
    query = query.or(
      `summary.ilike.${pattern},actor_email.ilike.${pattern},entity_id.ilike.${pattern}`,
    );
  }
  return query;
}

const unique = (values: (string | null | undefined)[]) =>
  [...new Set(values.filter((v): v is string => Boolean(v)))].sort();

/** Filter choices: known staff and actions, plus whatever appears in recent entries. */
async function fetchFilterOptions() {
  const [recent, profiles] = await Promise.all([
    supabase
      .from("activity_logs")
      .select("actor_email, action, entity")
      .order("created_at", { ascending: false })
      .limit(EXPORT_CHUNK),
    supabase.from("profiles").select("email"),
  ]);
  if (recent.error) throw new Error(recent.error.message);
  if (profiles.error) throw new Error(profiles.error.message);
  return {
    actors: unique([
      ...recent.data.map((r) => r.actor_email as string | null),
      ...profiles.data.map((p) => p.email as string | null),
    ]),
    actions: unique([...BASE_ACTIONS, ...recent.data.map((r) => r.action as string)]),
    entities: unique(recent.data.map((r) => r.entity as string)),
  };
}

async function exportCsv(filters: Filters): Promise<number> {
  // Ignore entries written during the export so that offsets do not shift.
  const startedAt = new Date().toISOString();
  const rows: ActivityLogRow[] = [];
  for (;;) {
    const { data, error } = await logQuery(filters, false)
      .lte("created_at", startedAt)
      .range(rows.length, rows.length + EXPORT_CHUNK - 1);
    if (error) throw new Error(error.message);
    if (data.length === 0) break;
    rows.push(...(data as ActivityLogRow[]));
  }
  if (rows.length === 0) throw new Error("There is nothing to export for these filters.");

  const csv = Papa.unparse(
    rows.map((row) => ({
      time: row.created_at,
      user: row.actor_email ?? "",
      action: row.action,
      entity: row.entity,
      entity_id: row.entity_id ?? "",
      summary: row.summary ?? "",
      meta: row.meta ? JSON.stringify(row.meta) : "",
    })),
    { escapeFormulae: true },
  );
  // The BOM makes Excel read the file as UTF-8.
  const url = URL.createObjectURL(new Blob(["\uFEFF", csv], { type: "text/csv;charset=utf-8" }));
  const link = document.createElement("a");
  link.href = url;
  link.download = `essl-activity-${startedAt.slice(0, 10)}.csv`;
  link.click();
  URL.revokeObjectURL(url);

  try {
    await logActivity({
      action: "export",
      entity: "activity_logs",
      summary: `Exported ${rows.length} activity log entries to CSV`,
      meta: { filters: { ...filters } },
    });
  } catch (error) {
    console.error("Activity log failed", error);
  }
  return rows.length;
}

const formatTime = (value: string) =>
  new Date(value).toLocaleString("en-GB", { dateStyle: "medium", timeStyle: "medium" });

function ActivityPage() {
  return (
    <RequireRole role="super_admin">
      <ActivityScreen />
    </RequireRole>
  );
}

function ActivityScreen() {
  const [filters, setFilters] = useState<Filters>(NO_FILTERS);
  const [searchText, setSearchText] = useState("");
  const [page, setPage] = useState(0);
  const [expanded, setExpanded] = useState<string | null>(null);

  const update = (patch: Partial<Filters>) => {
    setFilters((current) => ({ ...current, ...patch }));
    setPage(0);
  };

  useEffect(() => {
    const timer = window.setTimeout(() => {
      setFilters((current) =>
        current.search === searchText ? current : { ...current, search: searchText },
      );
      setPage(0);
    }, 300);
    return () => window.clearTimeout(timer);
  }, [searchText]);

  const options = useQuery({ queryKey: ["activity-options"], queryFn: fetchFilterOptions });

  const logs = useQuery({
    queryKey: ["activity-logs", filters, page],
    queryFn: async () => {
      const from = page * PAGE_SIZE;
      const { data, error, count } = await logQuery(filters, true).range(
        from,
        from + PAGE_SIZE - 1,
      );
      if (error) throw new Error(error.message);
      return { rows: data as ActivityLogRow[], count: count ?? 0 };
    },
    placeholderData: keepPreviousData,
  });

  const exporter = useMutation({
    mutationFn: () => exportCsv(filters),
    onSuccess: (count) => {
      toast.success(`Exported ${count} entries`);
      void logs.refetch();
    },
    onError: (error) => toast.error(error.message),
  });

  const rows = logs.data?.rows ?? [];
  const total = logs.data?.count ?? 0;
  const pageCount = Math.max(1, Math.ceil(total / PAGE_SIZE));
  const filtered = JSON.stringify(filters) !== JSON.stringify(NO_FILTERS);

  const choices = [
    { key: "actor", label: "User", all: "All users", values: options.data?.actors ?? [] },
    { key: "action", label: "Action", all: "All actions", values: options.data?.actions ?? [] },
    { key: "entity", label: "Entity", all: "All entities", values: options.data?.entities ?? [] },
  ] as const;

  return (
    <div className="space-y-6">
      <AdminPageHeader
        title="Activity log"
        description="Who changed what, and when."
        actions={
          <Button variant="outline" disabled={exporter.isPending} onClick={() => exporter.mutate()}>
            <Download className="mr-2 h-4 w-4" />
            {exporter.isPending ? "Exporting…" : "Export CSV"}
          </Button>
        }
      />

      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        <div className="relative">
          <Search className="absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
          <Input
            className="pl-9"
            value={searchText}
            onChange={(e) => setSearchText(e.target.value)}
            placeholder="Search summary, user or ID"
            aria-label="Search activity"
          />
        </div>
        {choices.map((choice) => (
          <Select
            key={choice.key}
            value={filters[choice.key]}
            onValueChange={(value) => update({ [choice.key]: value })}
          >
            <SelectTrigger aria-label={choice.label}>
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value={ALL}>{choice.all}</SelectItem>
              {choice.values.map((value) => (
                <SelectItem key={value} value={value}>
                  {value}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        ))}
        <label className="flex items-center gap-2 text-sm text-slate-600">
          From
          <Input
            type="date"
            value={filters.from}
            max={filters.to || undefined}
            onChange={(e) => update({ from: e.target.value })}
          />
        </label>
        <label className="flex items-center gap-2 text-sm text-slate-600">
          To
          <Input
            type="date"
            value={filters.to}
            min={filters.from || undefined}
            onChange={(e) => update({ to: e.target.value })}
          />
        </label>
      </div>

      {filtered ? (
        <Button
          variant="ghost"
          size="sm"
          onClick={() => {
            setSearchText("");
            setFilters(NO_FILTERS);
            setPage(0);
          }}
        >
          Clear filters
        </Button>
      ) : null}

      {logs.error ? (
        <Alert variant="destructive">
          <AlertTitle>Activity could not be loaded</AlertTitle>
          <AlertDescription className="space-y-3">
            <p>{logs.error.message}</p>
            <Button variant="outline" size="sm" onClick={() => void logs.refetch()}>
              Try again
            </Button>
          </AlertDescription>
        </Alert>
      ) : logs.isPending ? (
        <div className="space-y-2">
          {Array.from({ length: 8 }, (_, i) => (
            <Skeleton key={i} className="h-10 w-full" />
          ))}
        </div>
      ) : rows.length === 0 ? (
        <div className="rounded-lg border border-dashed bg-white p-10 text-center">
          <p className="font-medium">No activity found</p>
          <p className="text-sm text-slate-500">
            {filtered ? "Try changing or clearing the filters." : "Changes will appear here."}
          </p>
        </div>
      ) : (
        <div className="rounded-lg border bg-white">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead className="w-10">
                  <span className="sr-only">Details</span>
                </TableHead>
                <TableHead>Time</TableHead>
                <TableHead>User</TableHead>
                <TableHead>Action</TableHead>
                <TableHead>Entity</TableHead>
                <TableHead>Summary</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {rows.map((row) => {
                const open = expanded === row.id;
                return (
                  <Fragment key={row.id}>
                    <TableRow>
                      <TableCell>
                        <Button
                          variant="ghost"
                          size="icon"
                          aria-expanded={open}
                          aria-label={open ? "Hide details" : "Show details"}
                          onClick={() => setExpanded(open ? null : row.id)}
                        >
                          {open ? (
                            <ChevronDown className="h-4 w-4" />
                          ) : (
                            <ChevronRight className="h-4 w-4" />
                          )}
                        </Button>
                      </TableCell>
                      <TableCell className="whitespace-nowrap">
                        {formatTime(row.created_at)}
                      </TableCell>
                      <TableCell>{row.actor_email ?? "—"}</TableCell>
                      <TableCell className="capitalize">{row.action}</TableCell>
                      <TableCell>{row.entity}</TableCell>
                      <TableCell className="min-w-64">{row.summary}</TableCell>
                    </TableRow>
                    {open ? (
                      <TableRow className="bg-slate-50 hover:bg-slate-50">
                        <TableCell colSpan={6}>
                          <p className="mb-2 text-xs text-slate-500">
                            Record ID: {row.entity_id ?? "—"}
                          </p>
                          <pre className="max-h-72 overflow-auto whitespace-pre-wrap break-all text-xs">
                            {row.meta ? JSON.stringify(row.meta, null, 2) : "No extra details."}
                          </pre>
                        </TableCell>
                      </TableRow>
                    ) : null}
                  </Fragment>
                );
              })}
            </TableBody>
          </Table>
        </div>
      )}

      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-sm text-slate-500">
          {total} entries · page {page + 1} of {pageCount}
        </p>
        <div className="flex gap-2">
          <Button
            variant="outline"
            size="sm"
            disabled={page === 0}
            onClick={() => setPage(page - 1)}
          >
            Previous
          </Button>
          <Button
            variant="outline"
            size="sm"
            disabled={page + 1 >= pageCount || logs.isPlaceholderData}
            onClick={() => setPage(page + 1)}
          >
            Next
          </Button>
        </div>
      </div>
    </div>
  );
}
