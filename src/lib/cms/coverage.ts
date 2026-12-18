import { useQuery, type UseQueryResult } from "@tanstack/react-query";

import { logActivity } from "@/lib/cms/api";
import type { CoverageAreaRow, ServiceKey } from "@/lib/cms/types";
import { supabase } from "@/lib/supabase/client";

export const SERVICE_LABELS: Record<ServiceKey, string> = {
  manned_guarding: "Manned Guarding",
  stewards: "Stewards",
  key_holding: "Key Holding",
};

export const coverageQueryKey = (service: ServiceKey) => ["coverage", service] as const;

async function fetchCoverageRows(service: ServiceKey): Promise<CoverageAreaRow[]> {
  const { data, error } = await supabase.from("coverage_areas").select("*").eq("service", service);
  if (error) throw new Error(error.message);
  return data as CoverageAreaRow[];
}

/** All coverage rows of one service. An area without a row counts as disabled. */
export function useCoverage(service: ServiceKey): UseQueryResult<CoverageAreaRow[], Error> {
  return useQuery({
    queryKey: coverageQueryKey(service),
    queryFn: () => fetchCoverageRows(service),
  });
}

async function writeAreas(
  service: ServiceKey,
  areaCodes: string[],
  enabled: boolean,
): Promise<void> {
  const rows = areaCodes.map((area_code) => ({ service, area_code, enabled }));
  const { error } = await supabase
    .from("coverage_areas")
    .upsert(rows, { onConflict: "service,area_code" });
  if (error) throw new Error(error.message);
}

/** The change is already saved here, so a logging failure must not be reported as a failed save. */
async function logCoverage(
  service: ServiceKey,
  areaCodes: string[],
  enabled: boolean,
): Promise<void> {
  const verb = enabled ? "Enabled" : "Disabled";
  const target = areaCodes.length === 1 ? areaCodes[0] : `${areaCodes.length} areas`;
  try {
    await logActivity({
      action: "update",
      entity: "coverage_areas",
      entityId: areaCodes.length === 1 ? `${service}:${areaCodes[0]}` : service,
      summary: `${verb} ${target} for ${SERVICE_LABELS[service]}`,
      meta: { service, enabled, area_codes: areaCodes },
    });
  } catch (error) {
    console.error("Activity log failed", error);
  }
}

export async function setAreaEnabled(
  service: ServiceKey,
  areaCode: string,
  enabled: boolean,
): Promise<void> {
  await writeAreas(service, [areaCode], enabled);
  await logCoverage(service, [areaCode], enabled);
}

export async function bulkSetAreas(
  service: ServiceKey,
  areaCodes: string[],
  enabled: boolean,
): Promise<void> {
  if (areaCodes.length === 0) return;
  await writeAreas(service, areaCodes, enabled);
  await logCoverage(service, areaCodes, enabled);
}

/** Enabled area codes per service, for the public site. */
export async function fetchCoverageMap(): Promise<Record<ServiceKey, string[]>> {
  const { data, error } = await supabase
    .from("coverage_areas")
    .select("service, area_code")
    .eq("enabled", true)
    .order("area_code");
  if (error) throw new Error(error.message);

  const map: Record<ServiceKey, string[]> = {
    manned_guarding: [],
    stewards: [],
    key_holding: [],
  };
  for (const row of data as Pick<CoverageAreaRow, "service" | "area_code">[]) {
    map[row.service].push(row.area_code);
  }
  return map;
}
