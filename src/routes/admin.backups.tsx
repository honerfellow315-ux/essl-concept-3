import { useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { differenceInCalendarDays, format } from "date-fns";
import { Download, ExternalLink, LoaderCircle, Save, ShieldAlert, TriangleAlert } from "lucide-react";
import { toast } from "sonner";

import { AdminPageHeader } from "@/components/admin/page-header";
import { Field } from "@/components/admin/field";
import { RequireRole } from "@/components/admin/require-role";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Checkbox } from "@/components/ui/checkbox";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import { logActivity, upsertRow } from "@/lib/cms/api";
import { useAuth } from "@/lib/cms/auth";
import { getErrorMessage } from "@/lib/cms/media";
import type { SiteSettingRow } from "@/lib/cms/types";
import { supabase } from "@/lib/supabase/client";

export const Route = createFileRoute("/admin/backups")({
  head: () => ({
    meta: [{ title: "Backups | ESSL Admin" }, { name: "robots", content: "noindex,nofollow" }],
  }),
  component: BackupsRoute,
});

function BackupsRoute() {
  return (
    <RequireRole role="super_admin">
      <BackupsPage />
    </RequireRole>
  );
}

/* -------------------------------------------------------------------------- */
/* Static information                                                         */
/* -------------------------------------------------------------------------- */

type PlanKey = "unknown" | "free" | "pro" | "team" | "enterprise";
type PitrStatus = "unknown" | "on" | "off";

const PLAN_INFO: Record<PlanKey, { label: string; summary: string }> = {
  unknown: {
    label: "Not sure yet",
    summary: "Open the Supabase dashboard → Settings → Billing to see which plan this project is on, then select it here.",
  },
  free: {
    label: "Free",
    summary:
      "No scheduled backups are included. If the project is lost or data is deleted by mistake, there is nothing to restore from. Download a content export (below) regularly and upgrade before the site depends on this data.",
  },
  pro: {
    label: "Pro",
    summary:
      "Daily database backups, typically kept for 7 days. Point-in-time recovery (PITR) can be added as a paid option for restoring to an exact moment.",
  },
  team: {
    label: "Team",
    summary:
      "Daily database backups, typically kept for 14 days. Point-in-time recovery (PITR) can be added as a paid option.",
  },
  enterprise: {
    label: "Enterprise",
    summary:
      "Daily database backups with longer retention (typically up to 30 days) and optional PITR. Terms are set in your agreement with Supabase.",
  },
};

const CONTENT_TABLES: { name: string; order: string[] }[] = [
  { name: "pages", order: ["slug"] },
  { name: "site_settings", order: ["key"] },
  { name: "services", order: ["id"] },
  { name: "faqs", order: ["id"] },
  { name: "people", order: ["id"] },
  { name: "csr_items", order: ["id"] },
  { name: "accreditations", order: ["id"] },
  { name: "news_posts", order: ["id"] },
  { name: "media", order: ["id"] },
  { name: "coverage_areas", order: ["service", "area_code"] },
  { name: "redirects", order: ["id"] },
];

const PERSONAL_TABLES: { name: string; order: string[] }[] = [
  { name: "enquiries", order: ["id"] },
  { name: "enquiry_notes", order: ["id"] },
];

const PAGE_SIZE = 1000;
const BACKUP_SETTINGS_KEY = "backups";

type BackupSettings = {
  plan: PlanKey;
  daily_backups_on: boolean;
  pitr: PitrStatus;
  restore_tested: boolean;
  originals_kept_elsewhere: boolean;
  confirmed_at: string;
  confirmed_by: string;
};

const DEFAULT_SETTINGS: BackupSettings = {
  plan: "unknown",
  daily_backups_on: false,
  pitr: "unknown",
  restore_tested: false,
  originals_kept_elsewhere: false,
  confirmed_at: "",
  confirmed_by: "",
};

function parseSettings(value: unknown): BackupSettings {
  if (!value || typeof value !== "object" || Array.isArray(value)) return DEFAULT_SETTINGS;
  const source = value as Record<string, unknown>;
  const plan = source["plan"];
  const pitr = source["pitr"];
  return {
    plan: typeof plan === "string" && plan in PLAN_INFO ? (plan as PlanKey) : "unknown",
    daily_backups_on: source["daily_backups_on"] === true,
    pitr: pitr === "on" || pitr === "off" ? pitr : "unknown",
    restore_tested: source["restore_tested"] === true,
    originals_kept_elsewhere: source["originals_kept_elsewhere"] === true,
    confirmed_at: typeof source["confirmed_at"] === "string" ? source["confirmed_at"] : "",
    confirmed_by: typeof source["confirmed_by"] === "string" ? source["confirmed_by"] : "",
  };
}

/* -------------------------------------------------------------------------- */
/* Data access                                                                */
/* -------------------------------------------------------------------------- */

async function fetchAllRows(table: string, order: string[]): Promise<Record<string, unknown>[]> {
  const rows: Record<string, unknown>[] = [];
  const first = order[0] ?? "created_at";
  for (let from = 0; ; from += PAGE_SIZE) {
    let request = supabase.from(table).select("*").order(first, { ascending: true });
    if (order[1]) request = request.order(order[1], { ascending: true });
    const { data, error } = await request.range(from, from + PAGE_SIZE - 1);
    if (error) throw new Error(`${table}: ${error.message}`);
    const page = (data ?? []) as Record<string, unknown>[];
    rows.push(...page);
    if (page.length < PAGE_SIZE) break;
  }
  return rows;
}

function downloadJson(filename: string, payload: unknown) {
  const blob = new Blob([JSON.stringify(payload, null, 2)], { type: "application/json" });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = filename;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 10_000);
}

function useBackupSettings() {
  return useQuery({
    queryKey: ["cms", "backups", "settings"],
    queryFn: async (): Promise<BackupSettings> => {
      const { data, error } = await supabase
        .from("site_settings")
        .select("value")
        .eq("key", BACKUP_SETTINGS_KEY)
        .maybeSingle();
      if (error) throw new Error(error.message);
      return parseSettings(data?.value);
    },
  });
}

function useLastExport() {
  return useQuery({
    queryKey: ["cms", "backups", "last-export"],
    queryFn: async (): Promise<string | null> => {
      const { data, error } = await supabase
        .from("activity_logs")
        .select("created_at")
        .eq("action", "export")
        .eq("entity", "backup")
        .order("created_at", { ascending: false })
        .limit(1)
        .maybeSingle();
      if (error) throw new Error(error.message);
      return (data?.created_at as string | undefined) ?? null;
    },
  });
}

/* -------------------------------------------------------------------------- */
/* Page                                                                       */
/* -------------------------------------------------------------------------- */

function BackupsPage() {
  const settings = useBackupSettings();
  const lastExport = useLastExport();

  return (
    <div className="space-y-6">
      <AdminPageHeader
        title="Backups"
        description="Check what protection is in place for the website data and download your own copy of the content."
      />

      <Alert>
        <ShieldAlert className="h-4 w-4" />
        <AlertTitle>This is not a managed disaster-recovery service</AlertTitle>
        <AlertDescription>
          This page helps you check your Supabase backup settings and download a copy of your content. It does not run
          backups for you and it cannot restore anything automatically. Real protection comes from the backups provided by
          your Supabase plan plus regular exports kept somewhere safe.
        </AlertDescription>
      </Alert>

      {settings.isLoading ? (
        <div className="space-y-4" aria-busy="true">
          <Skeleton className="h-56 w-full rounded-xl" />
          <Skeleton className="h-48 w-full rounded-xl" />
        </div>
      ) : settings.error ? (
        <Alert variant="destructive">
          <TriangleAlert className="h-4 w-4" />
          <AlertTitle>Could not load backup settings</AlertTitle>
          <AlertDescription className="flex flex-wrap items-center gap-3">
            {getErrorMessage(settings.error)}
            <Button variant="outline" size="sm" onClick={() => void settings.refetch()}>
              Try again
            </Button>
          </AlertDescription>
        </Alert>
      ) : (
        <ChecklistCard
          key={settings.data?.confirmed_at ?? "initial"}
          initial={settings.data ?? DEFAULT_SETTINGS}
          lastExportAt={lastExport.data ?? null}
          lastExportLoading={lastExport.isLoading}
        />
      )}

      <ExportCard />
    </div>
  );
}

function ChecklistCard({
  initial,
  lastExportAt,
  lastExportLoading,
}: {
  initial: BackupSettings;
  lastExportAt: string | null;
  lastExportLoading: boolean;
}) {
  const { user, profile } = useAuth();
  const queryClient = useQueryClient();
  const [draft, setDraft] = useState<BackupSettings>(initial);
  const [saving, setSaving] = useState(false);

  const plan = PLAN_INFO[draft.plan];
  const exportAge = lastExportAt ? differenceInCalendarDays(new Date(), new Date(lastExportAt)) : null;
  const dirty = JSON.stringify({ ...draft, confirmed_at: "", confirmed_by: "" }) !==
    JSON.stringify({ ...initial, confirmed_at: "", confirmed_by: "" });

  const save = async () => {
    setSaving(true);
    try {
      const next: BackupSettings = {
        ...draft,
        confirmed_at: new Date().toISOString(),
        confirmed_by: profile?.email ?? user?.email ?? "",
      };
      await upsertRow<SiteSettingRow>(
        "site_settings",
        {
          key: BACKUP_SETTINGS_KEY,
          value: next as unknown as SiteSettingRow["value"],
          ...(user ? { updated_by: user.id } : {}),
        },
        { onConflict: "key" },
      );
      await logActivity({
        action: "update",
        entity: "site_settings",
        entityId: BACKUP_SETTINGS_KEY,
        summary: "Updated the backup checklist",
        meta: { plan: next.plan, pitr: next.pitr },
      });
      await queryClient.invalidateQueries({ queryKey: ["cms", "backups", "settings"] });
      toast.success("Backup checklist saved");
    } catch (error) {
      toast.error(getErrorMessage(error));
    } finally {
      setSaving(false);
    }
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle>Backup checklist</CardTitle>
        <CardDescription>
          Confirm these in the{" "}
          <a
            className="inline-flex items-center gap-1 font-medium text-[#0e8fa8] underline"
            href="https://supabase.com/dashboard/project/_/database/backups/scheduled"
            target="_blank"
            rel="noreferrer"
          >
            Supabase dashboard <ExternalLink className="h-3 w-3" />
          </a>{" "}
          (Database → Backups), then record the result here. Your answers are saved for the team and are not checked
          automatically.
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-6">
        <Field label="Supabase plan for this project">
          <Select value={draft.plan} onValueChange={(value) => setDraft({ ...draft, plan: value as PlanKey })}>
            <SelectTrigger className="sm:w-64" aria-label="Supabase plan">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {(Object.keys(PLAN_INFO) as PlanKey[]).map((key) => (
                <SelectItem key={key} value={key}>
                  {PLAN_INFO[key].label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </Field>

        <div className="rounded-lg border bg-slate-50 p-4 text-sm text-slate-700">
          <p className="font-medium text-slate-900">What the {plan.label} plan provides</p>
          <p className="mt-1">{plan.summary}</p>
          <p className="mt-3 text-xs text-muted-foreground">
            Plan terms change over time. Always confirm the current retention period on the Supabase backups page and in
            Supabase’s documentation.
          </p>
        </div>

        <Alert variant="destructive">
          <TriangleAlert className="h-4 w-4" />
          <AlertTitle>Uploaded files are not part of database backups</AlertTitle>
          <AlertDescription>
            Supabase database backups store the list of media files, not the images and PDFs themselves. Keep the original
            files somewhere else too, for example a shared company drive.
          </AlertDescription>
        </Alert>

        <div className="space-y-4">
          <CheckRow
            id="daily"
            checked={draft.daily_backups_on}
            onChange={(checked) => setDraft({ ...draft, daily_backups_on: checked })}
            label="Daily backups are switched on and visible in the Supabase dashboard"
          />
          <CheckRow
            id="restore"
            checked={draft.restore_tested}
            onChange={(checked) => setDraft({ ...draft, restore_tested: checked })}
            label="A restore has been tested at least once, or the restore steps are documented"
          />
          <CheckRow
            id="originals"
            checked={draft.originals_kept_elsewhere}
            onChange={(checked) => setDraft({ ...draft, originals_kept_elsewhere: checked })}
            label="Original images and PDFs are also stored outside Supabase"
          />

          <Field label="Point-in-time recovery (PITR)">
            <Select value={draft.pitr} onValueChange={(value) => setDraft({ ...draft, pitr: value as PitrStatus })}>
              <SelectTrigger className="sm:w-64" aria-label="PITR status">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="unknown">Not checked yet</SelectItem>
                <SelectItem value="on">Enabled</SelectItem>
                <SelectItem value="off">Not enabled</SelectItem>
              </SelectContent>
            </Select>
          </Field>

          <div className="text-sm">
            <p className="font-medium text-slate-900">Last manual export</p>
            {lastExportLoading ? (
              <Skeleton className="mt-1 h-4 w-48" />
            ) : lastExportAt ? (
              <p className={exportAge !== null && exportAge > 30 ? "text-amber-700" : "text-muted-foreground"}>
                {format(new Date(lastExportAt), "d MMM yyyy, HH:mm")}
                {exportAge !== null ? ` (${exportAge === 0 ? "today" : `${exportAge} days ago`})` : ""}
                {exportAge !== null && exportAge > 30 ? " — consider downloading a fresh copy." : ""}
              </p>
            ) : (
              <p className="text-amber-700">No export has been downloaded yet.</p>
            )}
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-3 border-t pt-4">
          <Button type="button" onClick={() => void save()} disabled={!dirty || saving}>
            {saving ? <LoaderCircle className="mr-2 h-4 w-4 animate-spin" /> : <Save className="mr-2 h-4 w-4" />}
            Save checklist
          </Button>
          {initial.confirmed_at ? (
            <p className="text-xs text-muted-foreground">
              Last updated {format(new Date(initial.confirmed_at), "d MMM yyyy, HH:mm")}
              {initial.confirmed_by ? ` by ${initial.confirmed_by}` : ""}
            </p>
          ) : null}
        </div>
      </CardContent>
    </Card>
  );
}

function CheckRow({
  id,
  checked,
  onChange,
  label,
}: {
  id: string;
  checked: boolean;
  onChange: (checked: boolean) => void;
  label: string;
}) {
  return (
    <div className="flex items-start gap-3">
      <Checkbox id={id} checked={checked} onCheckedChange={(value) => onChange(value === true)} className="mt-0.5" />
      <Label htmlFor={id} className="cursor-pointer text-sm font-normal leading-snug">
        {label}
      </Label>
    </div>
  );
}

function ExportCard() {
  const { profile, user } = useAuth();
  const queryClient = useQueryClient();
  const [includeEnquiries, setIncludeEnquiries] = useState(false);
  const [running, setRunning] = useState(false);
  const [status, setStatus] = useState<string | null>(null);

  const run = async () => {
    setRunning(true);
    setStatus(null);
    try {
      const targets = includeEnquiries ? [...CONTENT_TABLES, ...PERSONAL_TABLES] : CONTENT_TABLES;
      const tables: Record<string, Record<string, unknown>[]> = {};
      const counts: Record<string, number> = {};

      for (const target of targets) {
        setStatus(`Exporting ${target.name}…`);
        const rows = await fetchAllRows(target.name, target.order);
        tables[target.name] = rows;
        counts[target.name] = rows.length;
      }

      const exportedAt = new Date();
      const payload = {
        schema_version: 1,
        exported_at: exportedAt.toISOString(),
        exported_by: profile?.email ?? user?.email ?? "unknown",
        includes_personal_data: includeEnquiries,
        notes:
          "Content export from the ESSL admin panel. Media files (images and PDFs) are not included, only their records and links. User accounts and activity logs are not included.",
        tables,
      };
      const suffix = includeEnquiries ? "-with-enquiries" : "";
      downloadJson(`essl-content-export-${format(exportedAt, "yyyy-MM-dd-HHmm")}${suffix}.json`, payload);

      const totalRows = Object.values(counts).reduce((sum, value) => sum + value, 0);
      await logActivity({
        action: "export",
        entity: "backup",
        summary: `Downloaded content export (${targets.length} tables, ${totalRows} rows${
          includeEnquiries ? ", including enquiries" : ""
        })`,
        meta: { counts, includes_personal_data: includeEnquiries },
      });
      await queryClient.invalidateQueries({ queryKey: ["cms", "backups", "last-export"] });
      toast.success("Export downloaded", {
        description: includeEnquiries ? "It contains personal data. Store it securely." : undefined,
      });
      setStatus(null);
    } catch (error) {
      setStatus(null);
      toast.error(`Export failed: ${getErrorMessage(error)}`);
    } finally {
      setRunning(false);
    }
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle>Download content export</CardTitle>
        <CardDescription>
          One JSON file with pages, services, FAQs, people, CSR, accreditations, news, media records, coverage areas,
          redirects and site settings.
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="flex items-start gap-3">
          <Checkbox
            id="include-enquiries"
            checked={includeEnquiries}
            onCheckedChange={(value) => setIncludeEnquiries(value === true)}
            className="mt-0.5"
          />
          <Label htmlFor="include-enquiries" className="cursor-pointer text-sm font-normal leading-snug">
            Also include enquiries and their notes
            <span className="block text-xs text-muted-foreground">
              Contains names, email addresses and phone numbers. Treat the file as confidential personal data.
            </span>
          </Label>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <Button type="button" onClick={() => void run()} disabled={running}>
            {running ? <LoaderCircle className="mr-2 h-4 w-4 animate-spin" /> : <Download className="mr-2 h-4 w-4" />}
            Download content export (JSON)
          </Button>
          {status ? (
            <p className="text-sm text-muted-foreground" aria-live="polite">
              {status}
            </p>
          ) : null}
        </div>

        <ul className="list-disc space-y-1 pl-5 text-xs text-muted-foreground">
          <li>Images and PDFs themselves are not in the file, only their records and links.</li>
          <li>User accounts and activity logs are not included.</li>
          <li>The file is for safekeeping and reference. Restoring from it needs a developer.</li>
        </ul>
      </CardContent>
    </Card>
  );
}
