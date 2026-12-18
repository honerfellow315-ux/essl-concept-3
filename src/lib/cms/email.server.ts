/**
 * Transactional email via the Resend HTTP API.
 * Server-only. Never throws: callers get `{ ok, error }`.
 */

export type SendEmailInput = {
  to: string | string[];
  subject: string;
  html: string;
  replyTo?: string;
};

export type SendEmailResult = { ok: true } | { ok: false; error: string };

export function escapeHtml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

/** Branded HTML wrapper shared by every ESSL email. */
export function renderEmailTemplate(opts: { heading: string; intro?: string; rows?: { label: string; value: string }[]; body?: string; footer?: string }): string {
  const rows = (opts.rows ?? [])
    .filter((r) => r.value.trim().length > 0)
    .map(
      (r) =>
        `<tr><td style="padding:8px 12px;border-bottom:1px solid #e6eaf2;color:#5b6785;font-size:13px;width:140px;vertical-align:top">${escapeHtml(r.label)}</td><td style="padding:8px 12px;border-bottom:1px solid #e6eaf2;color:#101b3d;font-size:14px;vertical-align:top">${escapeHtml(r.value).replace(/\n/g, "<br>")}</td></tr>`,
    )
    .join("");

  return `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${escapeHtml(opts.heading)}</title></head>
<body style="margin:0;padding:0;background:#f3f5fa;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#f3f5fa;padding:24px 12px"><tr><td align="center">
<table role="presentation" width="600" cellpadding="0" cellspacing="0" style="max-width:600px;width:100%;background:#ffffff;border-radius:14px;overflow:hidden">
<tr><td style="background:#0a1128;padding:22px 28px"><span style="color:#21c7e9;font-size:12px;letter-spacing:2px;font-weight:700">ESSL</span><br><span style="color:#ffffff;font-size:18px;font-weight:600">European Security Services (London) Limited</span></td></tr>
<tr><td style="padding:28px">
<h1 style="margin:0 0 12px;font-size:20px;color:#101b3d">${escapeHtml(opts.heading)}</h1>
${opts.intro ? `<p style="margin:0 0 18px;font-size:14px;line-height:1.6;color:#33405f">${escapeHtml(opts.intro)}</p>` : ""}
${rows ? `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="border:1px solid #e6eaf2;border-radius:8px;margin:0 0 18px">${rows}</table>` : ""}
${opts.body ?? ""}
</td></tr>
<tr><td style="padding:16px 28px;background:#f8f9fc;color:#7a85a0;font-size:12px;line-height:1.5">${escapeHtml(opts.footer ?? "European Security Services (London) Limited. This is an automated message.")}</td></tr>
</table></td></tr></table></body></html>`;
}

export async function sendEmail(input: SendEmailInput): Promise<SendEmailResult> {
  try {
    const apiKey = process.env.RESEND_API_KEY;
    const from = process.env.EMAIL_FROM;
    if (!apiKey) return { ok: false, error: "RESEND_API_KEY is not set" };
    if (!from) return { ok: false, error: "EMAIL_FROM is not set" };

    const to = Array.isArray(input.to) ? input.to : [input.to];
    const recipients = to.map((t) => t.trim()).filter(Boolean);
    if (recipients.length === 0) return { ok: false, error: "No recipient" };

    const res = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        from,
        to: recipients,
        subject: input.subject,
        html: input.html,
        ...(input.replyTo ? { reply_to: input.replyTo } : {}),
      }),
    });

    if (!res.ok) {
      const text = await res.text().catch(() => "");
      return { ok: false, error: `Resend ${res.status}: ${text.slice(0, 300)}` };
    }
    return { ok: true };
  } catch (err) {
    return { ok: false, error: err instanceof Error ? err.message : "Unknown email error" };
  }
}
