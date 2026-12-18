import { useMemo, useState, type ReactNode } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { AlertTriangle, ArrowDown, ArrowUp, Plus, Save, Trash2 } from "lucide-react";
import { toast } from "sonner";

import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { Switch } from "@/components/ui/switch";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Textarea } from "@/components/ui/textarea";
import { AdminPageHeader } from "@/components/admin/page-header";
import { Field } from "@/components/admin/field";
import { ImageField } from "@/components/admin/image-field";
import { RequireRole } from "@/components/admin/require-role";
import { SeoFields } from "@/components/admin/seo-fields";
import { useAuth } from "@/lib/cms/auth";
import { logActivity, upsertRow, useSupabaseList } from "@/lib/cms/api";
import type { SiteSettingRow } from "@/lib/cms/types";
import { COMPANY, MAIN_NAV } from "@/lib/site-data";

export const Route = createFileRoute("/admin/settings")({
  head: () => ({ meta: [{ title: "Settings | ESSL Admin" }, { name: "robots", content: "noindex,nofollow" }] }),
  component: SettingsRoute,
});

function SettingsRoute() {
  return (
    <RequireRole role="super_admin">
      <SettingsPage />
    </RequireRole>
  );
}

/* ------------------------------------------------------------------ */
/* helpers                                                             */
/* ------------------------------------------------------------------ */

type Obj = Record<string, unknown>;
const asObj = (v: unknown): Obj => (typeof v === "object" && v !== null && !Array.isArray(v) ? (v as Obj) : {});
const asStr = (v: unknown): string => (typeof v === "string" ? v : "");
const asArr = (v: unknown): unknown[] => (Array.isArray(v) ? v : []);
/** First string value found under any of the keys. */
const pick = (o: Obj, ...keys: string[]): string => {
  for (const k of keys) if (typeof o[k] === "string") return o[k] as string;
  return "";
};
/** Write `value` under the camelCase key if the stored object already uses it, otherwise snake_case. */
const withKey = (out: Obj, stored: Obj, snake: string, camel: string, value: unknown) => {
  if (camel in stored && !(snake in stored)) out[camel] = value;
  else out[snake] = value;
};

const LINK_RE = /^(\/\S*|#\S*|https?:\/\/\S+|mailto:\S+|tel:\S+)$/;
const WEB_RE = /^https?:\/\/\S+$/;
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const digits = (s: string) => s.replace(/\D/g, "");

function SettingsCard({
  title,
  description,
  dirty,
  saving,
  onSave,
  errors,
  children,
}: {
  title: string;
  description: string;
  dirty: boolean;
  saving: boolean;
  onSave: () => void;
  errors: string[];
  children: ReactNode;
}) {
  return (
    <div className="space-y-5 rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
      <div>
        <h2 className="text-base font-semibold text-slate-900">{title}</h2>
        <p className="mt-0.5 text-sm text-slate-500">{description}</p>
      </div>
      {errors.length > 0 && (
        <Alert variant="destructive">
          <AlertTriangle className="h-4 w-4" />
          <AlertTitle>Please fix the following</AlertTitle>
          <AlertDescription>
            <ul className="mt-1 list-disc space-y-0.5 pl-5">
              {errors.map((e) => (
                <li key={e}>{e}</li>
              ))}
            </ul>
          </AlertDescription>
        </Alert>
      )}
      {children}
      <div className="flex items-center justify-between border-t border-slate-100 pt-4">
        <span className="text-xs font-medium text-amber-600">{dirty ? "Unsaved changes" : ""}</span>
        <Button onClick={onSave} disabled={saving || !dirty}>
          <Save className="mr-1 h-4 w-4" /> {saving ? "Saving…" : "Save changes"}
        </Button>
      </div>
    </div>
  );
}

/** Persist one `site_settings` key, with activity log + toast. */
function useSetting(key: string, label: string, refetch: () => void) {
  const { user } = useAuth();
  const [saving, setSaving] = useState(false);
  const save = async (value: unknown): Promise<boolean> => {
    setSaving(true);
    try {
      await upsertRow<SiteSettingRow>("site_settings", { key, value, updated_by: user?.id }, { onConflict: "key" });
      await logActivity({ action: "update", entity: "site_settings", entityId: key, summary: `Updated ${label} settings` });
      toast.success(`${label} saved`);
      refetch();
      return true;
    } catch (e) {
      toast.error(`Could not save ${label.toLowerCase()}`, { description: e instanceof Error ? e.message : undefined });
      return false;
    } finally {
      setSaving(false);
    }
  };
  return { saving, save };
}

/** Local form state + dirty tracking against the last saved snapshot. */
function useForm<T>(initial: () => T) {
  const [form, setForm] = useState<T>(initial);
  const [snapshot, setSnapshot] = useState(() => JSON.stringify(initial()));
  const dirty = JSON.stringify(form) !== snapshot;
  const markSaved = (v: T = form) => setSnapshot(JSON.stringify(v));
  return { form, setForm, dirty, markSaved };
}

function Row({ children }: { children: ReactNode }) {
  return <div className="grid gap-4 sm:grid-cols-2">{children}</div>;
}

function Move({ i, n, onMove, onRemove }: { i: number; n: number; onMove: (d: -1 | 1) => void; onRemove: () => void }) {
  return (
    <div className="flex shrink-0 items-center">
      <Button type="button" variant="ghost" size="icon" className="h-8 w-8" disabled={i === 0} onClick={() => onMove(-1)} aria-label="Move up">
        <ArrowUp className="h-4 w-4" />
      </Button>
      <Button type="button" variant="ghost" size="icon" className="h-8 w-8" disabled={i === n - 1} onClick={() => onMove(1)} aria-label="Move down">
        <ArrowDown className="h-4 w-4" />
      </Button>
      <Button type="button" variant="ghost" size="icon" className="h-8 w-8 text-red-600 hover:text-red-700" onClick={onRemove} aria-label="Remove">
        <Trash2 className="h-4 w-4" />
      </Button>
    </div>
  );
}

const moveItem = <T,>(arr: T[], i: number, d: -1 | 1): T[] => {
  const j = i + d;
  if (j < 0 || j >= arr.length) return arr;
  const next = arr.slice();
  [next[i], next[j]] = [next[j], next[i]];
  return next;
};

/* ------------------------------------------------------------------ */
/* Contact                                                             */
/* ------------------------------------------------------------------ */

interface ContactForm {
  phone: string;
  sameWhatsapp: boolean;
  whatsapp: string;
  email: string;
  reg: string;
  vat: string;
  offices: { label: string; line1: string; line2: string }[];
  staffRegisterUrl: string;
  siaUrl: string;
  clientIos: string;
  clientAndroid: string;
  staffIos: string;
  staffAndroid: string;
}

function readContact(stored: Obj): ContactForm {
  const phone = pick(stored, "phone") || COMPANY.phone;
  const wa = pick(stored, "whatsapp", "whatsapp_number");
  const storedOffices = asArr(stored.offices);
  const offices = (storedOffices.length ? storedOffices : COMPANY.offices.map((o) => ({ label: o.label, lines: [...o.lines] }))).map((o) => {
    const ob = asObj(o);
    const lines = asArr(ob.lines).map(String);
    return { label: asStr(ob.label), line1: lines[0] ?? asStr(ob.line1), line2: lines[1] ?? asStr(ob.line2) };
  });
  const cApps = asObj(stored.client_apps ?? stored.clientApps);
  const sApps = asObj(stored.staff_apps ?? stored.staffApps);
  return {
    phone,
    sameWhatsapp: !wa || digits(wa) === digits(phone),
    whatsapp: wa || digits(phone),
    email: pick(stored, "email") || COMPANY.email,
    reg: pick(stored, "reg", "company_reg") || COMPANY.reg,
    vat: pick(stored, "vat") || COMPANY.vat,
    offices,
    staffRegisterUrl: pick(stored, "staff_register_url", "staffRegisterUrl") || COMPANY.staffRegisterUrl,
    siaUrl: pick(stored, "sia_url", "siaUrl") || COMPANY.siaUrl,
    clientIos: asStr(cApps.ios) || COMPANY.clientApps.ios,
    clientAndroid: asStr(cApps.android) || COMPANY.clientApps.android,
    staffIos: asStr(sApps.ios) || COMPANY.staffApps.ios,
    staffAndroid: asStr(sApps.android) || COMPANY.staffApps.android,
  };
}

function ContactTab({ stored, refetch }: { stored: Obj; refetch: () => void }) {
  const { form, setForm, dirty, markSaved } = useForm(() => readContact(stored));
  const { saving, save } = useSetting("contact", "Contact details", refetch);
  const [errors, setErrors] = useState<string[]>([]);
  const patch = (p: Partial<ContactForm>) => setForm((f) => ({ ...f, ...p }));

  const onSave = async () => {
    const errs: string[] = [];
    const d = digits(form.phone);
    if (d.length < 10 || d.length > 15) errs.push("Phone number must contain 10 to 15 digits, including the country code.");
    const wa = form.sameWhatsapp ? d : digits(form.whatsapp);
    if (wa.length < 10 || wa.length > 15) errs.push("WhatsApp number must contain 10 to 15 digits, including the country code.");
    if (!EMAIL_RE.test(form.email.trim())) errs.push("Enter a valid email address.");
    form.offices.forEach((o, i) => {
      if (!o.label.trim() || !o.line1.trim()) errs.push(`Office ${i + 1}: name and first address line are required.`);
    });
    for (const [label, v] of [
      ["Staff register link", form.staffRegisterUrl],
      ["SIA register link", form.siaUrl],
      ["Client app (iOS) link", form.clientIos],
      ["Client app (Android) link", form.clientAndroid],
      ["Staff app (iOS) link", form.staffIos],
      ["Staff app (Android) link", form.staffAndroid],
    ] as const) {
      if (v.trim() && !WEB_RE.test(v.trim())) errs.push(`${label} must start with https://`);
    }
    setErrors(errs);
    if (errs.length) return toast.error("Some fields need attention");

    const out: Obj = { ...stored };
    out.phone = form.phone.trim();
    out.phone_href = `tel:+${d}`;
    out.whatsapp = wa;
    out.whatsapp_href = `https://wa.me/${wa}`;
    out.email = form.email.trim();
    out.reg = form.reg.trim();
    out.vat = form.vat.trim();
    out.offices = form.offices.map((o) => ({
      label: o.label.trim(),
      lines: [o.line1.trim(), o.line2.trim()].filter(Boolean),
    }));
    withKey(out, stored, "staff_register_url", "staffRegisterUrl", form.staffRegisterUrl.trim());
    withKey(out, stored, "sia_url", "siaUrl", form.siaUrl.trim());
    withKey(out, stored, "client_apps", "clientApps", { ios: form.clientIos.trim(), android: form.clientAndroid.trim() });
    withKey(out, stored, "staff_apps", "staffApps", { ios: form.staffIos.trim(), android: form.staffAndroid.trim() });
    if (await save(out)) markSaved();
  };

  return (
    <SettingsCard
      title="Contact details"
      description="One phone number is used everywhere: call links, the footer, the contact page and WhatsApp."
      dirty={dirty}
      saving={saving}
      onSave={onSave}
      errors={errors}
    >
      <Row>
        <Field label="Phone number *" hint="Include the country code, e.g. +44 7719 194293.">
          <Input value={form.phone} onChange={(e) => patch({ phone: e.target.value })} inputMode="tel" />
        </Field>
        <Field label="Email address *">
          <Input type="email" value={form.email} onChange={(e) => patch({ email: e.target.value })} />
        </Field>
      </Row>

      <div className="space-y-3 rounded-lg border border-slate-200 p-4">
        <div className="flex items-center justify-between gap-4">
          <div>
            <div className="text-sm font-medium text-slate-900">WhatsApp uses the same number</div>
            <div className="text-xs text-slate-500">
              WhatsApp link: https://wa.me/{form.sameWhatsapp ? digits(form.phone) : digits(form.whatsapp)}
            </div>
          </div>
          <Switch checked={form.sameWhatsapp} onCheckedChange={(v) => patch({ sameWhatsapp: v })} aria-label="WhatsApp uses the same number" />
        </div>
        {!form.sameWhatsapp && (
          <Field label="WhatsApp number" hint="Digits only with country code, e.g. 447719194293.">
            <Input value={form.whatsapp} onChange={(e) => patch({ whatsapp: e.target.value })} inputMode="tel" />
          </Field>
        )}
      </div>

      <Row>
        <Field label="Company registration number">
          <Input value={form.reg} onChange={(e) => patch({ reg: e.target.value })} />
        </Field>
        <Field label="VAT number">
          <Input value={form.vat} onChange={(e) => patch({ vat: e.target.value })} />
        </Field>
      </Row>

      <div className="space-y-3">
        <div className="text-sm font-semibold text-slate-700">Offices</div>
        {form.offices.map((o, i) => (
          <div key={i} className="flex items-start gap-2 rounded-lg border border-slate-200 p-3">
            <div className="grid flex-1 gap-3 sm:grid-cols-3">
              <Field label="Name *">
                <Input value={o.label} onChange={(e) => patch({ offices: form.offices.map((x, k) => (k === i ? { ...x, label: e.target.value } : x)) })} />
              </Field>
              <Field label="Address line 1 *">
                <Input value={o.line1} onChange={(e) => patch({ offices: form.offices.map((x, k) => (k === i ? { ...x, line1: e.target.value } : x)) })} />
              </Field>
              <Field label="Address line 2">
                <Input value={o.line2} onChange={(e) => patch({ offices: form.offices.map((x, k) => (k === i ? { ...x, line2: e.target.value } : x)) })} />
              </Field>
            </div>
            <Move
              i={i}
              n={form.offices.length}
              onMove={(d) => patch({ offices: moveItem(form.offices, i, d) })}
              onRemove={() => patch({ offices: form.offices.filter((_, k) => k !== i) })}
            />
          </div>
        ))}
        <Button type="button" variant="outline" size="sm" onClick={() => patch({ offices: [...form.offices, { label: "", line1: "", line2: "" }] })}>
          <Plus className="mr-1 h-4 w-4" /> Add office
        </Button>
      </div>

      <div className="space-y-3">
        <div className="text-sm font-semibold text-slate-700">Links and apps</div>
        <Row>
          <Field label="Staff registration link">
            <Input value={form.staffRegisterUrl} onChange={(e) => patch({ staffRegisterUrl: e.target.value })} />
          </Field>
          <Field label="SIA approved contractor register link">
            <Input value={form.siaUrl} onChange={(e) => patch({ siaUrl: e.target.value })} />
          </Field>
          <Field label="Client app · iOS">
            <Input value={form.clientIos} onChange={(e) => patch({ clientIos: e.target.value })} />
          </Field>
          <Field label="Client app · Android">
            <Input value={form.clientAndroid} onChange={(e) => patch({ clientAndroid: e.target.value })} />
          </Field>
          <Field label="Staff app · iOS">
            <Input value={form.staffIos} onChange={(e) => patch({ staffIos: e.target.value })} />
          </Field>
          <Field label="Staff app · Android">
            <Input value={form.staffAndroid} onChange={(e) => patch({ staffAndroid: e.target.value })} />
          </Field>
        </Row>
      </div>
    </SettingsCard>
  );
}

/* ------------------------------------------------------------------ */
/* Social                                                              */
/* ------------------------------------------------------------------ */

const SOCIAL_FIELDS = [
  { key: "linkedin", label: "LinkedIn", placeholder: "https://www.linkedin.com/company/…" },
  { key: "facebook", label: "Facebook", placeholder: "https://www.facebook.com/…" },
  { key: "instagram", label: "Instagram", placeholder: "https://www.instagram.com/…" },
  { key: "x", label: "X (Twitter)", placeholder: "https://x.com/…" },
] as const;

function SocialTab({ stored, refetch }: { stored: Obj; refetch: () => void }) {
  const { form, setForm, dirty, markSaved } = useForm<Record<string, string>>(() => {
    const o: Record<string, string> = {};
    for (const f of SOCIAL_FIELDS) {
      const v = pick(stored, f.key) || (f.key === "x" ? pick(stored, "twitter") : "");
      o[f.key] = v === "#" ? "" : v;
    }
    return o;
  });
  const { saving, save } = useSetting("social", "Social links", refetch);
  const [errors, setErrors] = useState<string[]>([]);

  const onSave = async () => {
    const errs = SOCIAL_FIELDS.filter((f) => form[f.key].trim() && !WEB_RE.test(form[f.key].trim())).map(
      (f) => `${f.label} link must start with https://`,
    );
    setErrors(errs);
    if (errs.length) return toast.error("Some fields need attention");
    const out: Obj = { ...stored };
    for (const f of SOCIAL_FIELDS) out[f.key] = form[f.key].trim();
    if (await save(out)) markSaved();
  };

  return (
    <SettingsCard
      title="Social links"
      description="Leave a field empty to hide that icon in the website footer."
      dirty={dirty}
      saving={saving}
      onSave={onSave}
      errors={errors}
    >
      <Row>
        {SOCIAL_FIELDS.map((f) => (
          <Field key={f.key} label={f.label}>
            <Input value={form[f.key]} placeholder={f.placeholder} onChange={(e) => setForm((s) => ({ ...s, [f.key]: e.target.value }))} />
          </Field>
        ))}
      </Row>
    </SettingsCard>
  );
}

/* ------------------------------------------------------------------ */
/* Navigation                                                          */
/* ------------------------------------------------------------------ */

interface NavItem {
  label: string;
  path: string;
  visible: boolean;
  dropdown: boolean;
}

function NavTab({ raw, refetch }: { raw: unknown; refetch: () => void }) {
  // `nav` may be stored as a bare array of items or as { items: [...] }; the saved shape follows the stored one.
  const wasArray = Array.isArray(raw);
  const stored = asObj(raw);
  const storedItems = wasArray ? (raw as unknown[]) : asArr(stored.items ?? stored.main);
  const usesTo = storedItems.some((i) => "to" in asObj(i)) && !storedItems.some((i) => "path" in asObj(i));
  const { form, setForm, dirty, markSaved } = useForm<NavItem[]>(() => {
    const src = storedItems.length ? storedItems : MAIN_NAV.map((n) => ({ label: n.label, to: n.to, children: "children" in n }));
    return src.map((i) => {
      const o = asObj(i);
      return {
        label: asStr(o.label),
        path: pick(o, "path", "to", "href"),
        visible: o.visible !== false && o.hidden !== true,
        dropdown: Boolean(o.children),
      };
    });
  });
  const { saving, save } = useSetting("nav", "Navigation", refetch);
  const [errors, setErrors] = useState<string[]>([]);
  const update = (i: number, p: Partial<NavItem>) => setForm((f) => f.map((x, k) => (k === i ? { ...x, ...p } : x)));

  const onSave = async () => {
    const errs: string[] = [];
    form.forEach((n, i) => {
      if (!n.label.trim()) errs.push(`Item ${i + 1}: label is required.`);
      if (!LINK_RE.test(n.path.trim())) errs.push(`Item ${i + 1}: the link must start with / or https://`);
    });
    if (!form.some((n) => n.visible)) errs.push("At least one menu item must be visible.");
    setErrors(errs);
    if (errs.length) return toast.error("Some fields need attention");
    const pathKey = usesTo ? "to" : "path";
    const items = form.map((n, order) => ({
      label: n.label.trim(),
      [pathKey]: n.path.trim(),
      visible: n.visible,
      order,
      ...(n.dropdown ? { children: true } : {}),
    }));
    if (await save(wasArray ? items : { ...stored, items })) markSaved();
  };

  return (
    <SettingsCard
      title="Main navigation"
      description="The menu in the website header. Order here is the order on the site."
      dirty={dirty}
      saving={saving}
      onSave={onSave}
      errors={errors}
    >
      <div className="space-y-3">
        {form.map((n, i) => (
          <div key={i} className="flex flex-wrap items-end gap-3 rounded-lg border border-slate-200 p-3 sm:flex-nowrap">
            <div className="grid min-w-0 flex-1 gap-3 sm:grid-cols-2">
              <Field label="Label *">
                <Input value={n.label} onChange={(e) => update(i, { label: e.target.value })} />
              </Field>
              <Field label="Link *" hint="e.g. /about-us">
                <Input value={n.path} onChange={(e) => update(i, { path: e.target.value })} />
              </Field>
            </div>
            <label className="flex items-center gap-2 pb-2 text-xs text-slate-600">
              <Switch checked={n.dropdown} onCheckedChange={(v) => update(i, { dropdown: v })} aria-label="Show services dropdown" />
              Services dropdown
            </label>
            <label className="flex items-center gap-2 pb-2 text-xs text-slate-600">
              <Switch checked={n.visible} onCheckedChange={(v) => update(i, { visible: v })} aria-label={`Show ${n.label}`} />
              Visible
            </label>
            <Move i={i} n={form.length} onMove={(d) => setForm((f) => moveItem(f, i, d))} onRemove={() => setForm((f) => f.filter((_, k) => k !== i))} />
          </div>
        ))}
        <Button type="button" variant="outline" size="sm" onClick={() => setForm((f) => [...f, { label: "", path: "/", visible: true, dropdown: false }])}>
          <Plus className="mr-1 h-4 w-4" /> Add menu item
        </Button>
      </div>
    </SettingsCard>
  );
}

/* ------------------------------------------------------------------ */
/* Footer                                                              */
/* ------------------------------------------------------------------ */

interface FooterColumn {
  title: string;
  links: { label: string; path: string }[];
}
interface FooterForm {
  columns: FooterColumn[];
  legal: string;
}

const DEFAULT_FOOTER: FooterForm = {
  columns: [
    {
      title: "Company",
      links: [
        { label: "About ESSL", path: "/about-us" },
        { label: "People", path: "/people" },
        { label: "Coverage areas", path: "/coverage" },
        { label: "Innovation", path: "/innovation" },
        { label: "Impact", path: "/impact" },
        { label: "News", path: "/news" },
      ],
    },
    {
      title: "Useful links",
      links: [
        { label: "Request a quote", path: "/contact-us" },
        { label: "Register as Staff", path: COMPANY.staffRegisterUrl },
        { label: "SIA approved register", path: COMPANY.siaUrl },
        { label: "Social responsibility", path: "/corporate-social-responsibility" },
        { label: "Privacy policy", path: "/privacy-policy" },
      ],
    },
  ],
  legal: `© 2027 ${COMPANY.name} · Company Reg. ${COMPANY.reg} · VAT ${COMPANY.vat}`,
};

function FooterTab({ stored, refetch }: { stored: Obj; refetch: () => void }) {
  const { form, setForm, dirty, markSaved } = useForm<FooterForm>(() => {
    const cols = asArr(stored.columns);
    return {
      columns: cols.length
        ? cols.map((c) => {
            const co = asObj(c);
            return {
              title: asStr(co.title),
              links: asArr(co.links).map((l) => {
                const lo = asObj(l);
                return { label: asStr(lo.label), path: pick(lo, "path", "to", "href") };
              }),
            };
          })
        : DEFAULT_FOOTER.columns,
      legal: pick(stored, "legal_text", "legal", "copyright") || DEFAULT_FOOTER.legal,
    };
  });
  const { saving, save } = useSetting("footer", "Footer", refetch);
  const [errors, setErrors] = useState<string[]>([]);

  const setCol = (i: number, p: Partial<FooterColumn>) =>
    setForm((f) => ({ ...f, columns: f.columns.map((c, k) => (k === i ? { ...c, ...p } : c)) }));

  const onSave = async () => {
    const errs: string[] = [];
    form.columns.forEach((c, i) => {
      if (!c.title.trim()) errs.push(`Column ${i + 1}: title is required.`);
      c.links.forEach((l, j) => {
        if (!l.label.trim()) errs.push(`Column ${i + 1}, link ${j + 1}: label is required.`);
        if (!LINK_RE.test(l.path.trim())) errs.push(`Column ${i + 1}, link ${j + 1}: the link must start with / or https://`);
      });
    });
    setErrors(errs);
    if (errs.length) return toast.error("Some fields need attention");
    const out: Obj = {
      ...stored,
      columns: form.columns.map((c) => ({
        title: c.title.trim(),
        links: c.links.map((l) => ({ label: l.label.trim(), path: l.path.trim() })),
      })),
      legal_text: form.legal.trim(),
    };
    if (await save(out)) markSaved();
  };

  return (
    <SettingsCard
      title="Footer"
      description="Link columns and the legal line at the bottom of every page. The Services column, contact block and app portals are filled automatically from Services and Contact details."
      dirty={dirty}
      saving={saving}
      onSave={onSave}
      errors={errors}
    >
      <div className="space-y-4">
        {form.columns.map((c, i) => (
          <div key={i} className="space-y-3 rounded-lg border border-slate-200 bg-slate-50/50 p-4">
            <div className="flex items-end gap-2">
              <div className="flex-1">
                <Field label="Column title *">
                  <Input value={c.title} onChange={(e) => setCol(i, { title: e.target.value })} />
                </Field>
              </div>
              <Move
                i={i}
                n={form.columns.length}
                onMove={(d) => setForm((f) => ({ ...f, columns: moveItem(f.columns, i, d) }))}
                onRemove={() => setForm((f) => ({ ...f, columns: f.columns.filter((_, k) => k !== i) }))}
              />
            </div>
            {c.links.map((l, j) => (
              <div key={j} className="flex items-end gap-2">
                <div className="grid flex-1 gap-3 sm:grid-cols-2">
                  <Field label={j === 0 ? "Link label" : ""}>
                    <Input
                      aria-label="Link label"
                      value={l.label}
                      onChange={(e) => setCol(i, { links: c.links.map((x, k) => (k === j ? { ...x, label: e.target.value } : x)) })}
                    />
                  </Field>
                  <Field label={j === 0 ? "Link address" : ""}>
                    <Input
                      aria-label="Link address"
                      value={l.path}
                      onChange={(e) => setCol(i, { links: c.links.map((x, k) => (k === j ? { ...x, path: e.target.value } : x)) })}
                    />
                  </Field>
                </div>
                <Move
                  i={j}
                  n={c.links.length}
                  onMove={(d) => setCol(i, { links: moveItem(c.links, j, d) })}
                  onRemove={() => setCol(i, { links: c.links.filter((_, k) => k !== j) })}
                />
              </div>
            ))}
            <Button type="button" variant="outline" size="sm" onClick={() => setCol(i, { links: [...c.links, { label: "", path: "/" }] })}>
              <Plus className="mr-1 h-4 w-4" /> Add link
            </Button>
          </div>
        ))}
        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={() => setForm((f) => ({ ...f, columns: [...f.columns, { title: "", links: [] }] }))}
        >
          <Plus className="mr-1 h-4 w-4" /> Add column
        </Button>
      </div>
      <Field label="Legal text" hint="Shown at the very bottom of the footer.">
        <Textarea rows={2} value={form.legal} onChange={(e) => setForm((f) => ({ ...f, legal: e.target.value }))} />
      </Field>
    </SettingsCard>
  );
}

/* ------------------------------------------------------------------ */
/* Global SEO                                                          */
/* ------------------------------------------------------------------ */

function SeoTab({ stored, refetch }: { stored: Obj; refetch: () => void }) {
  const { form, setForm, dirty, markSaved } = useForm(() => ({
    siteName: pick(stored, "site_name", "siteName") || COMPANY.short,
    template: pick(stored, "title_template", "titleTemplate") || "%s | ESSL",
    title: pick(stored, "default_title", "defaultTitle"),
    description: pick(stored, "default_description", "defaultDescription"),
    ogImage: pick(stored, "default_og_image", "defaultOgImage", "og_image"),
  }));
  const { saving, save } = useSetting("seo_defaults", "Global SEO", refetch);
  const [errors, setErrors] = useState<string[]>([]);
  const patch = (p: Partial<typeof form>) => setForm((f) => ({ ...f, ...p }));

  const onSave = async () => {
    const errs: string[] = [];
    if (!form.template.includes("%s")) errs.push("The title template must contain %s where the page title goes, e.g. “%s | ESSL”.");
    if (form.description.length > 200) errs.push("The default description is too long (200 characters max, 160 recommended).");
    setErrors(errs);
    if (errs.length) return toast.error("Some fields need attention");
    const out: Obj = { ...stored };
    withKey(out, stored, "site_name", "siteName", form.siteName.trim());
    withKey(out, stored, "title_template", "titleTemplate", form.template.trim());
    withKey(out, stored, "default_title", "defaultTitle", form.title.trim());
    withKey(out, stored, "default_description", "defaultDescription", form.description.trim());
    withKey(out, stored, "default_og_image", "defaultOgImage", form.ogImage.trim());
    if (await save(out)) markSaved();
  };

  return (
    <SettingsCard
      title="Global SEO defaults"
      description="Used for any page that has no SEO title, description or sharing image of its own."
      dirty={dirty}
      saving={saving}
      onSave={onSave}
      errors={errors}
    >
      <Row>
        <Field label="Site name">
          <Input value={form.siteName} onChange={(e) => patch({ siteName: e.target.value })} />
        </Field>
        <Field label="Site title template *" hint="%s is replaced by the page title, e.g. “%s | ESSL”.">
          <Input value={form.template} onChange={(e) => patch({ template: e.target.value })} />
        </Field>
      </Row>
      <SeoFields
        title={form.title}
        description={form.description}
        onTitleChange={(v) => patch({ title: v })}
        onDescriptionChange={(v) => patch({ description: v })}
        slugPreview="/"
      />
      <ImageField label="Default social sharing image (Open Graph)" value={form.ogImage} onChange={(url) => patch({ ogImage: url })} />
    </SettingsCard>
  );
}

/* ------------------------------------------------------------------ */
/* Analytics                                                           */
/* ------------------------------------------------------------------ */

function AnalyticsTab({ stored, refetch }: { stored: Obj; refetch: () => void }) {
  const { form, setForm, dirty, markSaved } = useForm(() => ({ id: pick(stored, "ga4_measurement_id") }));
  const { saving, save } = useSetting("analytics", "Analytics", refetch);
  const [errors, setErrors] = useState<string[]>([]);

  const onSave = async () => {
    const id = form.id.trim().toUpperCase();
    if (id && !/^G-[A-Z0-9]{6,}$/.test(id)) {
      setErrors(["The measurement ID looks like G-XXXXXXXXXX. Find it in Google Analytics → Admin → Data streams."]);
      return toast.error("Invalid measurement ID");
    }
    setErrors([]);
    // Preserve any other analytics keys (e.g. the Looker Studio report URL managed on the Analytics page).
    const next = { ...stored, ga4_measurement_id: id };
    if (await save(next)) {
      setForm({ id });
      markSaved({ id });
    }
  };

  return (
    <SettingsCard
      title="Analytics"
      description="Connect Google Analytics 4. Leave empty to turn tracking off."
      dirty={dirty}
      saving={saving}
      onSave={onSave}
      errors={errors}
    >
      <Field label="GA4 measurement ID" hint="Format: G-XXXXXXXXXX">
        <Input
          className="max-w-xs"
          value={form.id}
          placeholder="G-XXXXXXXXXX"
          onChange={(e) => setForm({ id: e.target.value })}
        />
      </Field>
    </SettingsCard>
  );
}

/* ------------------------------------------------------------------ */
/* Page                                                                */
/* ------------------------------------------------------------------ */

function SettingsPage() {
  const { data, loading, error, refetch } = useSupabaseList<SiteSettingRow>("site_settings");
  const rawByKey = useMemo(() => {
    const m = new Map<string, unknown>();
    for (const r of data) m.set(r.key, r.value);
    return m;
  }, [data]);
  const byKey = useMemo(() => {
    const m = new Map<string, Obj>();
    for (const [k, v] of rawByKey) m.set(k, asObj(v));
    return m;
  }, [rawByKey]);

  return (
    <div className="space-y-6">
      <AdminPageHeader
        title="Website settings"
        description="Contact details, social links, navigation, footer, search defaults and analytics. Changes apply to the whole website."
      />

      {error && (
        <Alert variant="destructive">
          <AlertTriangle className="h-4 w-4" />
          <AlertTitle>Could not load settings</AlertTitle>
          <AlertDescription className="flex flex-wrap items-center gap-3">
            {error}
            <Button size="sm" variant="outline" onClick={refetch}>Try again</Button>
          </AlertDescription>
        </Alert>
      )}

      {loading ? (
        <div className="space-y-4">
          <Skeleton className="h-10 w-full max-w-xl" />
          <Skeleton className="h-96 w-full" />
        </div>
      ) : error ? null : (
        <Tabs defaultValue="contact" className="space-y-4">
          <TabsList className="h-auto flex-wrap justify-start">
            <TabsTrigger value="contact">Contact details</TabsTrigger>
            <TabsTrigger value="social">Social links</TabsTrigger>
            <TabsTrigger value="nav">Navigation</TabsTrigger>
            <TabsTrigger value="footer">Footer</TabsTrigger>
            <TabsTrigger value="seo">Global SEO</TabsTrigger>
            <TabsTrigger value="analytics">Analytics</TabsTrigger>
          </TabsList>
          {/* forceMount keeps unsaved edits when switching tabs */}
          <TabsContent value="contact" forceMount className="data-[state=inactive]:hidden">
            <ContactTab stored={byKey.get("contact") ?? {}} refetch={refetch} />
          </TabsContent>
          <TabsContent value="social" forceMount className="data-[state=inactive]:hidden">
            <SocialTab stored={byKey.get("social") ?? {}} refetch={refetch} />
          </TabsContent>
          <TabsContent value="nav" forceMount className="data-[state=inactive]:hidden">
            <NavTab raw={rawByKey.get("nav")} refetch={refetch} />
          </TabsContent>
          <TabsContent value="footer" forceMount className="data-[state=inactive]:hidden">
            <FooterTab stored={byKey.get("footer") ?? {}} refetch={refetch} />
          </TabsContent>
          <TabsContent value="seo" forceMount className="data-[state=inactive]:hidden">
            <SeoTab stored={byKey.get("seo_defaults") ?? {}} refetch={refetch} />
          </TabsContent>
          <TabsContent value="analytics" forceMount className="data-[state=inactive]:hidden">
            <AnalyticsTab stored={byKey.get("analytics") ?? {}} refetch={refetch} />
          </TabsContent>
        </Tabs>
      )}
    </div>
  );
}
