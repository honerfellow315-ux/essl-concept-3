import { useMemo, useState } from "react";
import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { keepPreviousData, useQuery, useQueryClient } from "@tanstack/react-query";
import Papa from "papaparse";
import { toast } from "sonner";
import { AlertCircle, ChevronLeft, ChevronRight, Download, Search } from "lucide-react";

import { AdminPageHeader } from "@/components/admin/page-header";
import { DataTable } from "@/components/admin/data-table";
import { StatusBadge } from "@/components/admin/status-badge";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { supabase } from "@/lib/supabase/client";
import { logActivity, useSupabaseList } from "@/lib/cms/api";
import { enquiryReference } from "@/lib/cms/enquiries.functions";
import type { EnquiryRow, EnquiryStatus, ProfileRow } from "@/lib/cms/types";
import { SERVICES } from "@/lib/site-data";

export const Route = createFileRoute("/admin/enquiries/")({
  component: EnquiriesPage,
});

const PAGE_SIZE = 25;
const STATUSES: { value: EnquiryStatus; label: string }[] = [
  { value: "new", label: "New" },
  { value: "in_progress", label: "In progress" },
  { value: "contacted", label: "Contacted" },
  { value: "completed", label: "Completed" },
];

type Filters = {
  search: string;
  status: string;
  kind: string;
  service: string;
  from: string;
  to: string;
};

const EMPTY_FILTERS: Filters = { search: "", status: "all", kind: "all", service: "all", from: "", to: "" };

function buildQuery(f: Filters) {
  let q = supabase.from("enquiries").select("*", { count: "exact" }).order("created_at", { ascending: false });
  if (f.status !== "all") q = q.eq("status", f.status);
  if (f.kind !== "all") q = q.eq("kind", f.kind);
  if (f.service !== "all") q = q.eq("service", f.service);
  if (f.from) q = q.gte("created_at", new Date(`${f.from}T00:00:00`).toISOString());
  if (f.to) q = q.lte("created_at", new Date(`${f.to}T23:59:59.999`).toISOString());
  const term = f.search.replace(/[,()%*\\]/g, " ").trim();
  if (term) {
    q = q.or(`name.ilike.%${term}%,email.ilike.%${term}%,company.ilike.%${term}%,message.ilike.%${term}%`);
  }
  return q;
}

function formatDate(iso: string): string {
  const d = new Date(iso);
  return d.toLocaleString("en-GB", { day: "2-digit", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" });
}

function EnquiriesPage() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [filters, setFilters] = useState<Filters>(EMPTY_FILTERS);
  const [page, setPage] = useState(0);
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [exporting, setExporting] = useState(false);
  const [bulkStatus, setBulkStatus] = useState<string>("");

  const { data: profiles } = useSupabaseList<ProfileRow>("profiles");
  const staffName = useMemo(() => {
    const m = new Map<string, string>();
    profiles.forEach((p) => m.set(p.id, p.full_name || p.email || ""));
    return m;
  }, [profiles]);

  const { data, isLoading, error, refetch } = useQuery({
    queryKey: ["admin-enquiries", filters, page],
    placeholderData: keepPreviousData,
    queryFn: async () => {
      const { data: rows, error: err, count } = await buildQuery(filters).range(page * PAGE_SIZE, page * PAGE_SIZE + PAGE_SIZE - 1);
      if (err) throw new Error(err.message);
      return { rows: (rows ?? []) as EnquiryRow[], count: count ?? 0 };
    },
  });

  const rows = data?.rows ?? [];
  const total = data?.count ?? 0;
  const pageCount = Math.max(1, Math.ceil(total / PAGE_SIZE));

  const setFilter = (patch: Partial<Filters>) => {
    setFilters((prev) => ({ ...prev, ...patch }));
    setPage(0);
    setSelected(new Set());
  };

  const invalidate = () => queryClient.invalidateQueries({ queryKey: ["admin-enquiries"] });

  const changeStatus = async (row: EnquiryRow, status: EnquiryStatus) => {
    if (row.status === status) return;
    const { error: err } = await supabase.from("enquiries").update({ status }).eq("id", row.id);
    if (err) {
      toast.error(`Could not update status: ${err.message}`);
      return;
    }
    await logActivity({
      action: "update",
      entity: "enquiries",
      entityId: row.id,
      summary: `Enquiry ${enquiryReference(row.id)} status ${row.status} → ${status}`,
      meta: { from: row.status, to: status },
    });
    toast.success("Status updated");
    invalidate();
  };

  const bulkChange = async (status: EnquiryStatus) => {
    const ids = Array.from(selected);
    if (ids.length === 0) return;
    const { error: err } = await supabase.from("enquiries").update({ status }).in("id", ids);
    if (err) {
      toast.error(`Bulk update failed: ${err.message}`);
      return;
    }
    await logActivity({
      action: "update",
      entity: "enquiries",
      summary: `Bulk set ${ids.length} enquiries to ${status}`,
      meta: { ids, status },
    });
    toast.success(`${ids.length} enquiries marked as ${status.replace("_", " ")}`);
    setSelected(new Set());
    setBulkStatus("");
    invalidate();
  };

  const exportCsv = async () => {
    setExporting(true);
    try {
      const all: EnquiryRow[] = [];
      const step = 1000;
      for (let from = 0; from < 20000; from += step) {
        const { data: chunk, error: err } = await buildQuery(filters).range(from, from + step - 1);
        if (err) throw new Error(err.message);
        const list = (chunk ?? []) as EnquiryRow[];
        all.push(...list);
        if (list.length < step) break;
      }
      const csv = Papa.unparse(
        all.map((r) => ({
          reference: enquiryReference(r.id),
          created_at: r.created_at,
          kind: r.kind,
          status: r.status,
          name: r.name,
          email: r.email,
          phone: r.phone,
          company: r.company ?? "",
          service: r.service ?? "",
          postcode: String((r.extra as Record<string, unknown> | null)?.postcode ?? ""),
          source_page: r.source_page ?? "",
          assigned_to: r.assigned_to ? staffName.get(r.assigned_to) ?? r.assigned_to : "",
          message: r.message,
        })),
      );
      const blob = new Blob(["\ufeff", csv], { type: "text/csv;charset=utf-8" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `essl-enquiries-${new Date().toISOString().slice(0, 10)}.csv`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
      await logActivity({ action: "export", entity: "enquiries", summary: `Exported ${all.length} enquiries to CSV`, meta: { filters, count: all.length } });
      toast.success(`Exported ${all.length} enquiries`);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Export failed");
    } finally {
      setExporting(false);
    }
  };

  const allOnPageSelected = rows.length > 0 && rows.every((r) => selected.has(r.id));
  const togglePage = (checked: boolean) => {
    setSelected((prev) => {
      const next = new Set(prev);
      rows.forEach((r) => (checked ? next.add(r.id) : next.delete(r.id)));
      return next;
    });
  };
  const toggleOne = (id: string, checked: boolean) => {
    setSelected((prev) => {
      const next = new Set(prev);
      if (checked) next.add(id);
      else next.delete(id);
      return next;
    });
  };

  const hasFilters = JSON.stringify(filters) !== JSON.stringify(EMPTY_FILTERS);

  return (
    <div className="space-y-5">
      <AdminPageHeader
        title="Enquiries"
        description="Contact and quote requests submitted through the website."
        actions={
          <Button variant="outline" onClick={exportCsv} disabled={exporting || total === 0}>
            <Download className="mr-2 h-4 w-4" />
            {exporting ? "Exporting…" : "Export CSV"}
          </Button>
        }
      />

      <div className="grid gap-3 rounded-xl border bg-white p-4 sm:grid-cols-2 lg:grid-cols-6">
        <div className="relative sm:col-span-2 lg:col-span-2">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <Input
            aria-label="Search enquiries"
            placeholder="Search name, email, company, message"
            className="pl-9"
            value={filters.search}
            onChange={(e) => setFilter({ search: e.target.value })}
          />
        </div>
        <Select value={filters.status} onValueChange={(v) => setFilter({ status: v })}>
          <SelectTrigger aria-label="Filter by status">
            <SelectValue placeholder="Status" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All statuses</SelectItem>
            {STATUSES.map((s) => (
              <SelectItem key={s.value} value={s.value}>
                {s.label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        <Select value={filters.kind} onValueChange={(v) => setFilter({ kind: v })}>
          <SelectTrigger aria-label="Filter by kind">
            <SelectValue placeholder="Kind" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All kinds</SelectItem>
            <SelectItem value="contact">Contact</SelectItem>
            <SelectItem value="quote">Quote</SelectItem>
          </SelectContent>
        </Select>
        <Select value={filters.service} onValueChange={(v) => setFilter({ service: v })}>
          <SelectTrigger aria-label="Filter by service">
            <SelectValue placeholder="Service" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All services</SelectItem>
            {SERVICES.map((s) => (
              <SelectItem key={s.slug} value={s.title}>
                {s.title}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        <div className="flex items-center gap-2 sm:col-span-2 lg:col-span-3">
          <Input type="date" aria-label="From date" value={filters.from} onChange={(e) => setFilter({ from: e.target.value })} />
          <span className="text-sm text-slate-500">to</span>
          <Input type="date" aria-label="To date" value={filters.to} onChange={(e) => setFilter({ to: e.target.value })} />
        </div>
        {hasFilters && (
          <div className="flex items-center lg:col-span-3">
            <Button variant="ghost" size="sm" onClick={() => setFilter(EMPTY_FILTERS)}>
              Clear filters
            </Button>
          </div>
        )}
      </div>

      {error ? (
        <div role="alert" className="flex items-center justify-between gap-3 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-800">
          <span className="flex items-center gap-2">
            <AlertCircle className="h-4 w-4" /> Could not load enquiries: {error instanceof Error ? error.message : "Unknown error"}
          </span>
          <Button size="sm" variant="outline" onClick={() => refetch()}>
            Retry
          </Button>
        </div>
      ) : (
        <>
          <div className="flex flex-wrap items-center gap-3 text-sm">
            <label className="flex items-center gap-2">
              <Checkbox checked={allOnPageSelected} onCheckedChange={(c) => togglePage(c === true)} aria-label="Select all on this page" />
              Select page
            </label>
            {selected.size > 0 && (
              <>
                <span className="text-slate-600">{selected.size} selected</span>
                <Select
                  value={bulkStatus}
                  onValueChange={(v) => {
                    setBulkStatus(v);
                    void bulkChange(v as EnquiryStatus);
                  }}
                >
                  <SelectTrigger className="h-8 w-44" aria-label="Mark selected as">
                    <SelectValue placeholder="Mark selected as…" />
                  </SelectTrigger>
                  <SelectContent>
                    {STATUSES.map((s) => (
                      <SelectItem key={s.value} value={s.value}>
                        {s.label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                <Button variant="ghost" size="sm" onClick={() => setSelected(new Set())}>
                  Clear selection
                </Button>
              </>
            )}
            <span className="ml-auto text-slate-500">{total} total</span>
          </div>

          <DataTable<EnquiryRow>
            loading={isLoading}
            rows={rows}
            emptyTitle="No enquiries found"
            emptyText={hasFilters ? "Try changing or clearing the filters." : "New website enquiries will appear here."}
            onRowClick={(row) => navigate({ to: "/admin/enquiries/$id", params: { id: row.id } })}
            columns={[
              {
                key: "select",
                header: "",
                className: "w-10",
                render: (r) => (
                  <div onClick={(e) => e.stopPropagation()}>
                    <Checkbox checked={selected.has(r.id)} onCheckedChange={(c) => toggleOne(r.id, c === true)} aria-label={`Select ${enquiryReference(r.id)}`} />
                  </div>
                ),
              },
              { key: "ref", header: "Reference", render: (r) => <span className="font-mono text-xs">{enquiryReference(r.id)}</span> },
              { key: "date", header: "Date", render: (r) => <span className="whitespace-nowrap">{formatDate(r.created_at)}</span> },
              {
                key: "name",
                header: "Name",
                render: (r) => (
                  <div>
                    <div className="font-medium">{r.name}</div>
                    <div className="text-xs text-slate-500">{r.company || r.email}</div>
                  </div>
                ),
              },
              { key: "kind", header: "Kind", render: (r) => <span className="capitalize">{r.kind}</span> },
              { key: "service", header: "Service", render: (r) => r.service || "—" },
              {
                key: "status",
                header: "Status",
                render: (r) => (
                  <div className="flex flex-col items-start gap-1" onClick={(e) => e.stopPropagation()}>
                    <StatusBadge status={r.status} />
                    <Select value={r.status} onValueChange={(v) => void changeStatus(r, v as EnquiryStatus)}>
                      <SelectTrigger className="h-7 w-32 text-xs" aria-label={`Change status of ${enquiryReference(r.id)}`}>
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        {STATUSES.map((s) => (
                          <SelectItem key={s.value} value={s.value}>
                            {s.label}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                ),
              },
              { key: "assigned", header: "Assigned", render: (r) => (r.assigned_to ? staffName.get(r.assigned_to) ?? "Unknown" : "Unassigned") },
            ]}
          />

          <div className="flex items-center justify-between">
            <span className="text-sm text-slate-500">
              Page {page + 1} of {pageCount}
            </span>
            <div className="flex gap-2">
              <Button variant="outline" size="sm" disabled={page === 0} onClick={() => setPage((p) => Math.max(0, p - 1))}>
                <ChevronLeft className="mr-1 h-4 w-4" /> Previous
              </Button>
              <Button variant="outline" size="sm" disabled={page + 1 >= pageCount} onClick={() => setPage((p) => p + 1)}>
                Next <ChevronRight className="ml-1 h-4 w-4" />
              </Button>
            </div>
          </div>
        </>
      )}
    </div>
  );
}
