import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";

/** Pure helper (safe in browser code): human-friendly reference for an enquiry id. */
export function enquiryReference(id: string): string {
  return `ESSL-${id.replace(/-/g, "").slice(0, 8).toUpperCase()}`;
}

export const enquiryInputSchema = z.object({
  kind: z.enum(["contact", "quote"]),
  name: z.string().trim().min(2, "Please enter your name").max(120),
  email: z.string().trim().email("Please enter a valid email address").max(200),
  phone: z.string().trim().min(6, "Please enter a phone number").max(40),
  company: z.string().trim().max(160).optional(),
  service: z.string().trim().max(160).optional(),
  postcode: z.string().trim().max(16).optional(),
  message: z.string().trim().min(10, "Please tell us a little more (at least 10 characters)").max(5000),
  sourcePage: z.string().trim().max(200).default("/contact-us"),
  /** Honeypot: real visitors never fill this in. */
  website: z.string().max(500).optional(),
});

export type EnquiryInput = z.input<typeof enquiryInputSchema>;

export const submitEnquiry = createServerFn({ method: "POST" })
  .inputValidator((data: unknown) => enquiryInputSchema.parse(data))
  .handler(async ({ data }): Promise<{ ok: true; reference: string }> => {
    const { getRequest } = await import("@tanstack/react-start/server");
    const { checkRateLimit, createEnquiry, EnquiryError } = await import("./enquiries.server");

    // Honeypot: pretend success so bots learn nothing.
    if (data.website && data.website.trim().length > 0) {
      return { ok: true, reference: "ESSL-00000000" };
    }

    const headers = getRequest().headers;
    const forwarded = headers.get("x-forwarded-for")?.split(",")[0]?.trim();
    const ip = forwarded || headers.get("cf-connecting-ip") || headers.get("x-real-ip") || "unknown";

    if (!checkRateLimit(ip)) {
      throw new EnquiryError(
        "rate_limited",
        "You have sent several enquiries recently. Please wait a few minutes or call us directly.",
      );
    }

    const { reference } = await createEnquiry({
      kind: data.kind,
      name: data.name,
      email: data.email,
      phone: data.phone,
      company: data.company || undefined,
      service: data.service || undefined,
      postcode: data.postcode || undefined,
      message: data.message,
      sourcePage: data.sourcePage,
    });

    return { ok: true, reference };
  });
