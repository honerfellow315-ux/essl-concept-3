import { useMemo, useState } from "react";
import { Link, createFileRoute } from "@tanstack/react-router";
import { CircleCheck, CircleX, ExternalLink, Info, LoaderCircle, Save, TriangleAlert } from "lucide-react";
import { toast } from "sonner";

import { AdminPageHeader } from "@/components/admin/page-header";
import { Field } from "@/components/admin/field";
import { RequireRole } from "@/components/admin/require-role";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { logActivity, upsertRow, useSupabaseList } from "@/lib/cms/api";
import { useAuth } from "@/lib/cms/auth";
import { getErrorMessage } from "@/lib/cms/media";
import type { SiteSettingRow } from "@/lib/cms/types";
import { supabase } from "@/lib/supabase/client";

export const Route = createFileRoute("/admin/analytics")({
  head: () => ({
    meta: [{ title: "Analytics | ESSL Admin" }, { name: "robots", content: "noindex,nofollow" }],
  }),
  component: AnalyticsRoute,
});

function AnalyticsRoute() {
  return (
    <RequireRole role="super_admin">
      <AnalyticsPage />
    </RequireRole>
  );
}

/* -------------------------------------------------------------------------- */
/* Helpers                                                                    */
/* -------------------------------------------------------------------------- */

const GA4_ID_PATTERN = /^G-[A-Z0-9]{6,12}$/;
const LOOKER_HOSTS = ["lookerstudio.google.com", "datastudio.google.com"];

function readString(source: Record<string, unknown>, key: string): string {
  const value = source[key];
  return typeof value === "string" ? value : "";
}

/** Accepts a Looker Studio share link and returns an embeddable URL, or an error message. */
function toEmbedUrl(raw: string): { url: string; error: null } | { url: null; error: string } {
  const trimmed = raw.trim();
  if (!trimmed) return { url: null, error: "Enter a Looker Studio report link." };
  let parsed: URL;
  try {
    parsed = new URL(trimmed);
  } catch {
    return { url: null, error: "That does not look like a valid link." };
  }
  if (parsed.protocol !== "https:") return { url: null, error: "The link must start with https://" };
  if (!LOOKER_HOSTS.includes(parsed.hostname)) {
    return { url: null, error: "Only Looker Studio links (lookerstudio.google.com) can be embedded." };
  }
  if (!parsed.pathname.startsWith("/embed/")) {
    parsed.pathname = parsed.pathname.replace(/^\/(reporting|u\/\d+\/reporting)\//, "/embed/reporting/");
  }
  if (!parsed.pathname.startsWith("/embed/")) {
    return { url: null, error: "Use the report link from Looker Studio: Share → Embed report." };
  }
  return { url: parsed.toString(), error: null };
}

type TestStatus = "pass" | "warn" | "fail";
type TestResult = { label: string; status: TestStatus; detail: string };

async function runTrackingTest(measurementId: string): Promise<TestResult[]> {
  const results: TestResult[] = [];

  results.push(
    GA4_ID_PATTERN.test(measurementId)
      ? { label: "Measurement ID format", status: "pass", detail: `${measurementId} looks valid.` }
      : {
          label: "Measurement ID format",
          status: "fail",
          detail: "GA4 IDs look like G-XXXXXXXXXX. Check the value in Settings → Analytics.",
        },
  );

  try {
    await fetch(`https://www.googletagmanager.com/gtag/js?id=${encodeURIComponent(measurementId)}`, {
      mode: "no-cors",
      cache: "no-store",
    });
    results.push({
      label: "Google tag servers reachable",
      status: "pass",
      detail: "This browser can reach Google Tag Manager.",
    });
  } catch {
    results.push({
      label: "Google tag servers reachable",
      status: "warn",
      detail: "The request was blocked. An ad blocker or privacy extension may stop tracking in this browser.",
    });
  }

  try {
    const response = await fetch("/", { cache: "no-store", headers: { accept: "text/html" } });
    const html = await response.text();
    const hasLoader = html.includes("googletagmanager.com/gtag/js");
    const hasId = html.includes(measurementId);
    results.push(
      hasLoader && hasId
        ? { label: "Tracking code on the homepage", status: "pass", detail: "The GA4 snippet with your ID is in the page source." }
        : {
            label: "Tracking code on the homepage",
            status: "warn",
            detail:
              "The snippet was not found in the server-rendered page. If it only loads after a visitor accepts cookies, this is expected. Otherwise ask your developer to enable the GA4 snippet.",
          },
    );
  } catch {
    results.push({
      label: "Tracking code on the homepage",
      status: "warn",
      detail: "Could not load the homepage to inspect it.",
    });
  }

  return results;
}

/* -------------------------------------------------------------------------- */
/* Page                                                                       */
/* -------------------------------------------------------------------------- */

function AnalyticsPage() {
  const { user } = useAuth();
  const { data, loading, error, refetch } = useSupabaseList<SiteSettingRow>("site_settings", {
    filters: { key: "analytics" },
  });

  const stored = useMemo<Record<string, unknown>>(() => {
    const value = data[0]?.value;
    return value && typeof value === "object" && !Array.isArray(value) ? (value as Record<string, unknown>) : {};
  }, [data]);

  const measurementId = readString(stored, "ga4_measurement_id").trim();
  const reportUrl = readString(stored, "report_url").trim();

  return (
    <div className="space-y-6">
      <AdminPageHeader
        title="Analytics"
        description="Connect Google Analytics 4 and view website traffic without leaving the admin panel."
      />

      {loading ? (
        <div className="space-y-4" aria-busy="true">
          <Skeleton className="h-40 w-full rounded-xl" />
          <Skeleton className="h-64 w-full rounded-xl" />
        </div>
      ) : error ? (
        <Alert variant="destructive">
          <TriangleAlert className="h-4 w-4" />
          <AlertTitle>Could not load analytics settings</AlertTitle>
          <AlertDescription className="flex flex-wrap items-center gap-3">
            {error}
            <Button variant="outline" size="sm" onClick={refetch}>
              Try again
            </Button>
          </AlertDescription>
        </Alert>
      ) : measurementId ? (
        <>
          <ConnectedCard measurementId={measurementId} />
          <ReportCard
            key={reportUrl}
            savedUrl={reportUrl}
            userId={user?.id ?? null}
            onSaved={refetch}
          />
          <TestCard measurementId={measurementId} />
        </>
      ) : (
        <>
          <SetupCard />
          <ReportCard key={reportUrl} savedUrl={reportUrl} userId={user?.id ?? null} onSaved={refetch} />
        </>
      )}
    </div>
  );
}

function SetupCard() {
  return (
    <Card>
      <CardHeader>
        <div className="flex items-center gap-2">
          <CardTitle>Connect Google Analytics</CardTitle>
          <Badge variant="secondary">Not connected</Badge>
        </div>
        <CardDescription>
          Follow these steps once. Visitor numbers then appear in Google Analytics, and a summary report can be shown
          below.
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-4 text-sm">
        <ol className="list-decimal space-y-2 pl-5 text-slate-700">
          <li>
            Sign in at{" "}
            <a className="font-medium text-[#0e8fa8] underline" href="https://analytics.google.com/" target="_blank" rel="noreferrer">
              analytics.google.com
            </a>{" "}
            with the Google account that owns the ESSL analytics (or create one for the company).
          </li>
          <li>Create a GA4 property for the ESSL website and add a Web data stream for the website address.</li>
          <li>
            Copy the <strong>Measurement ID</strong> from the data stream details. It looks like <code>G-XXXXXXXXXX</code>.
          </li>
          <li>
            Paste it into{" "}
            <Link to="/admin/settings" className="font-medium text-[#0e8fa8] underline">
              Settings → Analytics
            </Link>{" "}
            and save.
          </li>
          <li>Come back to this page and use “Test tracking” to confirm everything is working.</li>
        </ol>
        <Alert>
          <Info className="h-4 w-4" />
          <AlertTitle>Cookie consent</AlertTitle>
          <AlertDescription>
            In the UK, analytics cookies normally need visitor consent. Make sure the privacy policy and cookie notice
            reflect your GA4 setup before switching tracking on.
          </AlertDescription>
        </Alert>
      </CardContent>
    </Card>
  );
}

function ConnectedCard({ measurementId }: { measurementId: string }) {
  return (
    <Card>
      <CardHeader>
        <div className="flex items-center gap-2">
          <CardTitle>Google Analytics 4</CardTitle>
          <Badge className="bg-emerald-100 text-emerald-800 hover:bg-emerald-100">Connected</Badge>
        </div>
        <CardDescription>Website visits are reported to this GA4 data stream.</CardDescription>
      </CardHeader>
      <CardContent className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <p className="text-xs uppercase tracking-wide text-muted-foreground">Measurement ID</p>
          <p className="font-mono text-lg font-semibold text-[#101b3d]">{measurementId}</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button asChild>
            <a href="https://analytics.google.com/" target="_blank" rel="noreferrer">
              Open Google Analytics <ExternalLink className="ml-2 h-4 w-4" />
            </a>
          </Button>
          <Button variant="outline" asChild>
            <Link to="/admin/settings">Change ID</Link>
          </Button>
        </div>
      </CardContent>
    </Card>
  );
}

function ReportCard({
  savedUrl,
  userId,
  onSaved,
}: {
  savedUrl: string;
  userId: string | null;
  onSaved: () => void;
}) {
  const [draft, setDraft] = useState(savedUrl);
  const [saving, setSaving] = useState(false);
  const [fieldError, setFieldError] = useState<string | null>(null);

  const embed = savedUrl ? toEmbedUrl(savedUrl) : null;
  const changed = draft.trim() !== savedUrl;

  const save = async () => {
    const value = draft.trim();
    if (value) {
      const check = toEmbedUrl(value);
      if (check.error !== null) {
        setFieldError(check.error);
        return;
      }
    }
    setFieldError(null);
    setSaving(true);
    try {
      // Re-read the row so the GA4 ID saved from the Settings page is never overwritten.
      const { data: current, error } = await supabase
        .from("site_settings")
        .select("value")
        .eq("key", "analytics")
        .maybeSingle();
      if (error) throw new Error(error.message);
      const existing =
        current?.value && typeof current.value === "object" && !Array.isArray(current.value)
          ? (current.value as Record<string, unknown>)
          : {};
      const next = { ...existing, report_url: value };

      await upsertRow<SiteSettingRow>(
        "site_settings",
        {
          key: "analytics",
          value: next as SiteSettingRow["value"],
          ...(userId ? { updated_by: userId } : {}),
        },
        { onConflict: "key" },
      );
      await logActivity({
        action: "update",
        entity: "site_settings",
        entityId: "analytics",
        summary: value ? "Updated the analytics report link" : "Removed the analytics report link",
      });
      toast.success("Report link saved");
      onSaved();
    } catch (error) {
      toast.error(getErrorMessage(error));
    } finally {
      setSaving(false);
    }
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle>Traffic overview</CardTitle>
        <CardDescription>
          Show a Looker Studio report here. In Looker Studio open the report, choose Share → Embed report, switch on
          “Enable embedding” and paste the link below.
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        <Field label="Looker Studio report link" {...(fieldError ? { error: fieldError } : {})}>
          <div className="flex flex-col gap-2 sm:flex-row">
            <Input
              value={draft}
              onChange={(event) => setDraft(event.target.value)}
              placeholder="https://lookerstudio.google.com/embed/reporting/…"
              inputMode="url"
            />
            <Button type="button" onClick={() => void save()} disabled={!changed || saving}>
              {saving ? <LoaderCircle className="mr-2 h-4 w-4 animate-spin" /> : <Save className="mr-2 h-4 w-4" />}
              Save
            </Button>
          </div>
        </Field>

        {embed && embed.url ? (
          <div className="space-y-2">
            <iframe
              title="Website traffic report"
              src={embed.url}
              loading="lazy"
              allowFullScreen
              sandbox="allow-scripts allow-same-origin allow-popups allow-popups-to-escape-sandbox allow-forms"
              className="h-[720px] w-full rounded-lg border bg-white"
            />
            <p className="text-xs text-muted-foreground">
              Blank or showing an error? Check that embedding is enabled and the report is shared with your Google
              account.{" "}
              <a className="font-medium text-[#0e8fa8] underline" href={savedUrl} target="_blank" rel="noreferrer">
                Open the report in a new tab
              </a>
              .
            </p>
          </div>
        ) : (
          <div className="rounded-lg border border-dashed bg-slate-50 px-6 py-10 text-center">
            <p className="font-medium text-slate-900">No traffic report connected</p>
            <p className="mx-auto mt-1 max-w-md text-sm text-muted-foreground">
              Until a report link is added, open Google Analytics directly to see visitors, top pages and where traffic
              comes from.
            </p>
          </div>
        )}
      </CardContent>
    </Card>
  );
}

function TestCard({ measurementId }: { measurementId: string }) {
  const [running, setRunning] = useState(false);
  const [results, setResults] = useState<TestResult[] | null>(null);

  const run = async () => {
    setRunning(true);
    try {
      setResults(await runTrackingTest(measurementId));
    } finally {
      setRunning(false);
    }
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle>Test tracking</CardTitle>
        <CardDescription>Quick checks that your measurement ID is valid and the website is set up to report visits.</CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        <Button type="button" variant="outline" onClick={() => void run()} disabled={running}>
          {running ? <LoaderCircle className="mr-2 h-4 w-4 animate-spin" /> : null}
          Run checks
        </Button>

        {results ? (
          <ul className="space-y-3" aria-live="polite">
            {results.map((result) => (
              <li key={result.label} className="flex items-start gap-3 text-sm">
                {result.status === "pass" ? (
                  <CircleCheck className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" aria-label="Passed" />
                ) : result.status === "warn" ? (
                  <TriangleAlert className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" aria-label="Warning" />
                ) : (
                  <CircleX className="mt-0.5 h-4 w-4 shrink-0 text-red-600" aria-label="Failed" />
                )}
                <div>
                  <p className="font-medium text-slate-900">{result.label}</p>
                  <p className="text-muted-foreground">{result.detail}</p>
                </div>
              </li>
            ))}
          </ul>
        ) : null}

        <p className="border-t pt-4 text-xs text-muted-foreground">
          To confirm a real visit: open the website in a private window with extensions off, then in Google Analytics go
          to Reports → Realtime. Your visit should appear within about a minute.
        </p>
      </CardContent>
    </Card>
  );
}
