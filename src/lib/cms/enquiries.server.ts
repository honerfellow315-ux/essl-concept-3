/**
 * Server-only enquiry handling: rate limiting, insert (service role), email notifications.
 * Never import this file from browser code.
 */
import { getServiceClient } from "@/lib/supabase/server";
import { escapeHtml, renderEmailTemplate, sendEmail } from "./email.server";

export type EnquiryPayload = {
  kind: "contact" | "quote";
  name: string;
  email: string;
  phone: string;
  company?: string;
  service?: string;
  message: string;
  postcode?: string;
  sourcePage: string;
};

export class EnquiryError extends Error {
  readonly code: "rate_limited" | "storage_failed";
  constructor(code: "rate_limited" | "storage_failed", message: string) {
    super(message);
    this.name = "EnquiryError";
    this.code = code;
  }
}

const WINDOW_MS = 10 * 60 * 1000;
const MAX_PER_WINDOW = 5;
const hits = new Map<string, number[]>();

/** In-memory per-IP limiter: max 5 submissions per 10 minutes. */
export function checkRateLimit(ip: string, now = Date.now()): boolean {
  const recent = (hits.get(ip) ?? []).filter((t) => now - t < WINDOW_MS);
  if (recent.length >= MAX_PER_WINDOW) {
    hits.set(ip, recent);
    return false;
  }
  recent.push(now);
  hits.set(ip, recent);

  if (hits.size > 5000) {
    for (const [key, list] of hits) {
      if (list.every((t) => now - t >= WINDOW_MS)) hits.delete(key);
    }
  }
  return true;
}

export function referenceFromId(id: string): string {
  return `ESSL-${id.replace(/-/g, "").slice(0, 8).toUpperCase()}`;
}

export async function createEnquiry(payload: EnquiryPayload): Promise<{ id: string; reference: string }> {
  const supabase = getServiceClient();
  const extra: Record<string, unknown> = {};
  if (payload.postcode) extra.postcode = payload.postcode;

  const { data, error } = await supabase
    .from("enquiries")
    .insert({
      kind: payload.kind,
      name: payload.name,
      email: payload.email,
      phone: payload.phone,
      company: payload.company || null,
      service: payload.service || null,
      message: payload.message,
      extra,
      source_page: payload.sourcePage,
      status: "new",
    })
    .select("id")
    .single();

  if (error || !data) {
    console.error("[enquiry] insert failed", error);
    throw new EnquiryError("storage_failed", "We could not save your enquiry. Please call us or try again shortly.");
  }

  const id = String((data as { id: string }).id);
  const reference = referenceFromId(id);

  // Emails are best-effort: the enquiry is already stored.
  const notifyTo = process.env.ENQUIRY_NOTIFY_EMAIL ?? "";
  const label = payload.kind === "quote" ? "Quote request" : "Contact enquiry";

  const staffMail = notifyTo
    ? sendEmail({
        to: notifyTo.split(",").map((s) => s.trim()),
        replyTo: payload.email,
        subject: `[${reference}] New ${label.toLowerCase()} from ${payload.name}`,
        html: renderEmailTemplate({
          heading: `New ${label.toLowerCase()}`,
          intro: `Reference ${reference}. Reply to this email to answer the sender directly.`,
          rows: [
            { label: "Name", value: payload.name },
            { label: "Email", value: payload.email },
            { label: "Phone", value: payload.phone },
            { label: "Company", value: payload.company ?? "" },
            { label: "Service", value: payload.service ?? "" },
            { label: "Site postcode", value: payload.postcode ?? "" },
            { label: "Source page", value: payload.sourcePage },
            { label: "Message", value: payload.message },
          ],
          footer: "Sent from the ESSL website enquiry form. Manage this enquiry in the admin panel.",
        }),
      })
    : Promise.resolve({ ok: false as const, error: "ENQUIRY_NOTIFY_EMAIL is not set" });

  const ackMail = sendEmail({
    to: payload.email,
    subject: `We have received your enquiry (${reference})`,
    html: renderEmailTemplate({
      heading: "Thank you for contacting ESSL",
      intro: `Hello ${payload.name}, we have received your enquiry and a member of our team will be in touch shortly. We operate 24 hours a day, 7 days a week.`,
      rows: [
        { label: "Reference", value: reference },
        { label: "Service", value: payload.service ?? "" },
        { label: "Your message", value: payload.message },
      ],
    }),
  });

  const [staffRes, ackRes] = await Promise.all([staffMail, ackMail]);
  if (!staffRes.ok) console.error("[enquiry] staff notification failed:", staffRes.error);
  if (!ackRes.ok) console.error("[enquiry] acknowledgement failed:", ackRes.error);

  return { id, reference };
}
