import { useState, type FormEvent } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { ArrowUpRight, Loader2, Mail, Phone } from "lucide-react";

import { SiteLayout } from "@/components/site-layout";
import { PageHero } from "@/components/page-parts";
import { COMPANY, SERVICES } from "@/lib/site-data";
import { enquiryInputSchema, submitEnquiry } from "@/lib/cms/enquiries.functions";

export const Route = createFileRoute("/contact-us")({
  head: () => ({
    meta: [
      { title: "Contact Us & Request a Quote | ESSL" },
      {
        name: "description",
        content: `Request a free, no-obligation security quote from ESSL, or call ${COMPANY.phone}. Offices in Leeds and London.`,
      },
    ],
  }),
  component: ContactPage,
});

type Status = { state: "idle" } | { state: "pending" } | { state: "success"; reference: string } | { state: "error"; message: string };

function ContactPage() {
  const [status, setStatus] = useState<Status>({ state: "idle" });

  const onSubmit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (status.state === "pending") return;
    const form = e.currentTarget;
    const f = new FormData(form);
    const get = (k: string) => String(f.get(k) ?? "").trim();

    const service = get("service");
    const parsed = enquiryInputSchema.safeParse({
      kind: service ? "quote" : "contact",
      name: get("name"),
      email: get("email"),
      phone: get("phone"),
      company: get("company") || undefined,
      service: service || undefined,
      postcode: get("postcode") || undefined,
      message: get("message"),
      sourcePage: "/contact-us",
      website: get("website"),
    });

    if (!parsed.success) {
      setStatus({ state: "error", message: parsed.error.issues[0]?.message ?? "Please check the form and try again." });
      return;
    }

    setStatus({ state: "pending" });
    try {
      const res = await submitEnquiry({ data: parsed.data });
      setStatus({ state: "success", reference: res.reference });
      form.reset();
    } catch (err) {
      const message =
        err instanceof Error && err.message && !err.message.trim().startsWith("[")
          ? err.message
          : "Something went wrong while sending your enquiry. Please try again or call us.";
      setStatus({ state: "error", message });
    }
  };

  const pending = status.state === "pending";

  return (
    <SiteLayout>
      <PageHero
        eyebrow="Contact us"
        title={<>Get your free, <em>no-obligation quote.</em></>}
        lead="We operate 24 hours a day, 7 days a week, including public holidays."
        crumbs={[{ label: "Contact us" }]}
      />
      <section className="section page-section">
        <div className="shell ct-grid">
          <form className="contact-form" onSubmit={onSubmit}>
            <div className="field-row">
              <label>
                Name
                <input name="name" required autoComplete="name" disabled={pending} />
              </label>
              <label>
                Company
                <input name="company" autoComplete="organization" disabled={pending} />
              </label>
            </div>
            <div className="field-row">
              <label>
                Email
                <input name="email" type="email" required autoComplete="email" disabled={pending} />
              </label>
              <label>
                Phone
                <input name="phone" type="tel" required autoComplete="tel" disabled={pending} />
              </label>
            </div>
            <div className="field-row">
              <label>
                Service
                <select name="service" defaultValue="" disabled={pending}>
                  <option value="">Select a service</option>
                  {SERVICES.map((s) => (
                    <option key={s.slug} value={s.title}>
                      {s.title}
                    </option>
                  ))}
                </select>
              </label>
              <label>
                Site postcode
                <input name="postcode" autoComplete="postal-code" disabled={pending} />
              </label>
            </div>
            <label>
              How can we help?
              <textarea name="message" rows={5} required minLength={10} disabled={pending} />
            </label>
            {/* Honeypot: hidden from people, visible to bots */}
            <div aria-hidden="true" style={{ position: "absolute", left: "-10000px", width: 1, height: 1, overflow: "hidden" }}>
              <label>
                Website
                <input name="website" type="text" tabIndex={-1} autoComplete="off" />
              </label>
            </div>
            <p className="form-lead">Whenever you need us, we&rsquo;re here for you.</p>
            <button className="button button-primary" type="submit" disabled={pending}>
              {pending ? (
                <>
                  Sending <Loader2 size={15} className="animate-spin" />
                </>
              ) : (
                <>
                  Send enquiry <ArrowUpRight size={15} />
                </>
              )}
            </button>
            <div aria-live="polite">
              {status.state === "success" && (
                <p className="form-note">
                  Thank you. Your enquiry has been received (reference <strong>{status.reference}</strong>). We will be in touch shortly, and a
                  confirmation email is on its way.
                </p>
              )}
              {status.state === "error" && (
                <p className="form-note" role="alert" style={{ color: "#b42318" }}>
                  {status.message}
                </p>
              )}
            </div>
          </form>

          <aside className="ct-side">
            <h2>Quick response</h2>
            <p>
              We have highly trained staff available that implement security measures around any Retail, Commercial or
              Industrial Site.
            </p>
            <a className="contact-line" href={COMPANY.phoneHref}>
              <Phone size={18} /> <span>Call us: {COMPANY.phone}</span> <small>24/7</small>
            </a>
            <a className="contact-line" href={`mailto:${COMPANY.email}`}>
              <Mail size={18} /> {COMPANY.email}
            </a>
            {COMPANY.offices.map((o) => (
              <div key={o.label} className="ct-office">
                <h3>{o.label}</h3>
                <p>
                  {o.lines[0]}
                  <br />
                  {o.lines[1]}
                </p>
              </div>
            ))}
          </aside>
        </div>
      </section>
      <section className="section page-section">
        <div className="shell">
          <h2>Find our head office</h2>
          <div className="contact-map">
            <iframe
              title="ESSL head office, 240 York Road, Leeds"
              src="https://www.google.com/maps/embed?pb=!1m18!1m12!1m3!1d4713.019380824939!2d-1.5152177189542084!3d53.798213679882004!2m3!1f0!2f0!3f0!3m2!1i1024!2i768!4f13.1!3m3!1m2!1s0x48795c660a58d6ad%3A0xb6a5d80b1d692942!2s240%20York%20Rd%2C%20Leeds%20LS9%209BP%2C%20UK!5e0!3m2!1sen!2sus!4v1756632245274!5m2!1sen!2sus"
              loading="lazy"
              referrerPolicy="no-referrer-when-downgrade"
              allowFullScreen
            />
          </div>
        </div>
      </section>
    </SiteLayout>
  );
}
