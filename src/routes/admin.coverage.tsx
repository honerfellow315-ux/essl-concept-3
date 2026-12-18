import { useMemo, useState } from "react";
import { useIsMutating, useMutation, useQueryClient } from "@tanstack/react-query";
import { createFileRoute } from "@tanstack/react-router";
import { Loader2, Search } from "lucide-react";
import { toast } from "sonner";

import { AdminPageHeader } from "@/components/admin/page-header";
import { RequireRole } from "@/components/admin/require-role";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { Switch } from "@/components/ui/switch";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  SERVICE_LABELS,
  bulkSetAreas,
  coverageQueryKey,
  setAreaEnabled,
  useCoverage,
} from "@/lib/cms/coverage";
import type { CoverageAreaRow, ServiceKey } from "@/lib/cms/types";
import { AREA_NAMES } from "@/lib/site-data";
import { AREAS, COAST, COVERAGE_W, REGION_COUNTS } from "@/lib/uk-coverage";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/admin/coverage")({
  head: () => ({ meta: [{ name: "robots", content: "noindex,nofollow" }] }),
  component: CoveragePage,
});

const SERVICES = Object.keys(SERVICE_LABELS) as ServiceKey[];
const OTHER_REGION = "Outside listed regions";

const AREA_LIST = Object.entries(AREAS)
  .map(([code, area]) => ({
    code,
    d: area.d,
    name: AREA_NAMES[code] ?? "",
    region: area.r || OTHER_REGION,
  }))
  .sort((a, b) => a.code.localeCompare(b.code));

const REGIONS = [...Object.keys(REGION_COUNTS), OTHER_REGION].map((region) => ({
  region,
  codes: AREA_LIST.filter((a) => a.region === region).map((a) => a.code),
}));

/** The map data reaches slightly above y = 0 (Northern Isles). */
const MAP_VIEW_BOX = `0 -45 ${COVERAGE_W} 895`;

interface Change {
  service: ServiceKey;
  codes: string[];
  enabled: boolean;
}

function applyChange(rows: CoverageAreaRow[], { service, codes, enabled }: Change) {
  const byCode = new Map(rows.map((row) => [row.area_code, row]));
  for (const code of codes) {
    byCode.set(code, { ...byCode.get(code), service, area_code: code, enabled } as CoverageAreaRow);
  }
  return [...byCode.values()];
}

function useSaveCoverage() {
  const client = useQueryClient();
  return useMutation({
    mutationKey: ["coverage-write"],
    // Writes run one at a time so quick successive toggles land in click order.
    scope: { id: "coverage-write" },
    mutationFn: ({ service, codes, enabled }: Change) => {
      const [first] = codes;
      return codes.length === 1 && first
        ? setAreaEnabled(service, first, enabled)
        : bulkSetAreas(service, codes, enabled);
    },
    onMutate: async (change: Change) => {
      const key = coverageQueryKey(change.service);
      await client.cancelQueries({ queryKey: key });
      const previous = client.getQueryData<CoverageAreaRow[]>(key) ?? [];
      client.setQueryData<CoverageAreaRow[]>(key, applyChange(previous, change));
      return { previous };
    },
    onSuccess: (_result, { codes, enabled }) => {
      const target = codes.length === 1 ? codes[0] : `${codes.length} areas`;
      toast.success(`${target} ${enabled ? "enabled" : "disabled"}`, { id: "coverage-save" });
    },
    onError: (error, change, context) => {
      // Roll back only the areas of this change, keeping other pending toggles.
      const before = new Map(context?.previous.map((row) => [row.area_code, row.enabled]));
      client.setQueryData<CoverageAreaRow[]>(coverageQueryKey(change.service), (rows = []) =>
        rows.map((row) =>
          change.codes.includes(row.area_code)
            ? { ...row, enabled: before.get(row.area_code) ?? false }
            : row,
        ),
      );
      toast.error(`Could not save coverage: ${error.message}`);
    },
    onSettled: (_result, _error, { service }) => {
      if (client.isMutating({ mutationKey: ["coverage-write"] }) === 1) {
        void client.invalidateQueries({ queryKey: coverageQueryKey(service) });
      }
    },
  });
}

function CoveragePage() {
  return (
    <RequireRole role="super_admin">
      <CoverageScreen />
    </RequireRole>
  );
}

function CoverageScreen() {
  const [service, setService] = useState<ServiceKey>("manned_guarding");
  const saving = useIsMutating({ mutationKey: ["coverage-write"] }) > 0;

  return (
    <div className="space-y-6">
      <AdminPageHeader
        title="Coverage"
        description="Choose which UK postcode areas each service covers. Changes save immediately."
        actions={
          saving ? (
            <span role="status" className="flex items-center gap-2 text-sm text-slate-500">
              <Loader2 className="h-4 w-4 animate-spin" /> Saving…
            </span>
          ) : null
        }
      />
      <Tabs value={service} onValueChange={(value) => setService(value as ServiceKey)}>
        <TabsList className="h-auto flex-wrap justify-start">
          {SERVICES.map((key) => (
            <TabsTrigger key={key} value={key}>
              {SERVICE_LABELS[key]}
            </TabsTrigger>
          ))}
        </TabsList>
        {SERVICES.map((key) => (
          <TabsContent key={key} value={key}>
            <ServiceCoverage service={key} />
          </TabsContent>
        ))}
      </Tabs>
    </div>
  );
}

function ServiceCoverage({ service }: { service: ServiceKey }) {
  const { data, isPending, error, refetch } = useCoverage(service);
  const save = useSaveCoverage();
  const [query, setQuery] = useState("");
  const [selected, setSelected] = useState<ReadonlySet<string>>(new Set());

  const enabled = useMemo(
    () => new Set((data ?? []).filter((row) => row.enabled).map((row) => row.area_code)),
    [data],
  );
  const visible = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return AREA_LIST;
    return AREA_LIST.filter((a) => `${a.code} ${a.name} ${a.region}`.toLowerCase().includes(q));
  }, [query]);

  if (isPending) {
    return (
      <div className="grid gap-6 lg:grid-cols-[1fr_380px]">
        <Skeleton className="h-[520px]" />
        <Skeleton className="h-[520px]" />
      </div>
    );
  }
  if (error && !data) {
    return (
      <Alert variant="destructive">
        <AlertTitle>Coverage could not be loaded</AlertTitle>
        <AlertDescription className="space-y-3">
          <p>{error.message}</p>
          <Button variant="outline" size="sm" onClick={() => void refetch()}>
            Try again
          </Button>
        </AlertDescription>
      </Alert>
    );
  }

  const total = AREA_LIST.length;
  const enabledCount = AREA_LIST.filter((a) => enabled.has(a.code)).length;
  const allShownSelected = visible.length > 0 && visible.every((a) => selected.has(a.code));

  /** Saves only the areas whose state actually differs. */
  const change = (codes: string[], next: boolean) => {
    const changed = codes.filter((code) => enabled.has(code) !== next);
    if (changed.length > 0) save.mutate({ service, codes: changed, enabled: next });
  };
  const bulk = (next: boolean) => {
    change([...selected], next);
    setSelected(new Set());
  };
  const toggleSelected = (codes: string[], on: boolean) => {
    const next = new Set(selected);
    for (const code of codes) {
      if (on) next.add(code);
      else next.delete(code);
    }
    setSelected(next);
  };

  return (
    <div className="space-y-4">
      <p className="text-lg font-semibold text-[#101b3d]" aria-live="polite">
        {enabledCount} of {total} areas enabled
      </p>

      <div className="grid items-start gap-6 lg:grid-cols-[1fr_380px]">
        <div className="min-w-0 space-y-6">
          <Card>
            <CardHeader>
              <CardTitle className="text-base">Regions</CardTitle>
            </CardHeader>
            <CardContent className="divide-y">
              {REGIONS.map(({ region, codes }) => {
                const on = codes.filter((code) => enabled.has(code)).length;
                return (
                  <div key={region} className="flex flex-wrap items-center gap-2 py-2">
                    <span className="min-w-40 flex-1 text-sm font-medium">{region}</span>
                    <span className="text-sm text-slate-500">
                      {on}/{codes.length}
                    </span>
                    <Button
                      variant="outline"
                      size="sm"
                      disabled={on === codes.length}
                      onClick={() => change(codes, true)}
                      aria-label={`Enable all areas in ${region}`}
                    >
                      Enable all
                    </Button>
                    <Button
                      variant="outline"
                      size="sm"
                      disabled={on === 0}
                      onClick={() => change(codes, false)}
                      aria-label={`Disable all areas in ${region}`}
                    >
                      Disable all
                    </Button>
                  </div>
                );
              })}
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="space-y-3">
              <CardTitle className="text-base">Postcode areas</CardTitle>
              <div className="relative">
                <Search className="absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
                <Input
                  className="pl-9"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder="Search code, place or region"
                  aria-label="Search postcode areas"
                />
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <label className="flex flex-1 items-center gap-2 text-sm">
                  <Checkbox
                    checked={allShownSelected}
                    onCheckedChange={(on) =>
                      toggleSelected(
                        visible.map((a) => a.code),
                        on === true,
                      )
                    }
                  />
                  Select all shown ({selected.size} selected)
                </label>
                <Button size="sm" disabled={selected.size === 0} onClick={() => bulk(true)}>
                  Enable selected
                </Button>
                <Button
                  size="sm"
                  variant="outline"
                  disabled={selected.size === 0}
                  onClick={() => bulk(false)}
                >
                  Disable selected
                </Button>
              </div>
            </CardHeader>
            <CardContent>
              {visible.length === 0 ? (
                <p className="py-8 text-center text-sm text-slate-500">
                  No postcode areas match “{query}”.
                </p>
              ) : (
                <ul className="max-h-[560px] divide-y overflow-y-auto">
                  {visible.map((area) => (
                    <li key={area.code} className="flex items-center gap-3 py-2 pr-2">
                      <Checkbox
                        checked={selected.has(area.code)}
                        onCheckedChange={(on) => toggleSelected([area.code], on === true)}
                        aria-label={`Select ${area.code}`}
                      />
                      <span className="w-10 text-sm font-semibold">{area.code}</span>
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-sm">{area.name || "—"}</span>
                        <span className="block truncate text-xs text-slate-500">{area.region}</span>
                      </span>
                      <Switch
                        checked={enabled.has(area.code)}
                        onCheckedChange={(on) => change([area.code], on)}
                        aria-label={`Coverage for ${area.code}`}
                      />
                    </li>
                  ))}
                </ul>
              )}
            </CardContent>
          </Card>
        </div>

        <Card className="order-first lg:sticky lg:top-4 lg:order-none">
          <CardContent className="p-4">
            <svg
              viewBox={MAP_VIEW_BOX}
              className="mx-auto max-h-[75vh] w-full"
              role="img"
              aria-label={`Map preview: ${enabledCount} of ${total} areas enabled. Use the list to change areas with a keyboard.`}
            >
              {AREA_LIST.map((area) => (
                <path
                  key={area.code}
                  d={area.d}
                  strokeWidth={0.8}
                  className={cn(
                    "cursor-pointer stroke-white transition-colors hover:opacity-70",
                    enabled.has(area.code) ? "fill-[#21c7e9]" : "fill-slate-300",
                  )}
                  onClick={() => change([area.code], !enabled.has(area.code))}
                >
                  <title>{`${area.code} ${area.name} (${enabled.has(area.code) ? "enabled" : "disabled"})`}</title>
                </path>
              ))}
              <path d={COAST} className="pointer-events-none fill-none stroke-[#101b3d]/40" />
            </svg>
            <div className="mt-3 flex justify-center gap-4 text-xs text-slate-600">
              <span className="flex items-center gap-1.5">
                <span className="h-3 w-3 rounded-sm bg-[#21c7e9]" /> Enabled
              </span>
              <span className="flex items-center gap-1.5">
                <span className="h-3 w-3 rounded-sm bg-slate-300" /> Disabled
              </span>
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
