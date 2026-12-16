import { useState, type FormEvent } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { ArrowUpRight, Mail, Phone } from "lucide-react";

import { SiteLayout } from "../components/site-layout";
import { Eyebrow, PageHero } from "../components/page-parts";
import { COMPANY, SERVICES } from "../lib/site-data";

export const Route = createFileRoute("/contact-us")({
  head: () => ({
    meta: [
      { title: "Contact Us & Request a Quote | ESSL" },
      { name: "description", content: "Request a free, no-obligation security quote from ESSL, or call 0333 305 0012. Offices in Leeds and London." },
    ],
  }),
  component: ContactPage,
});

function ContactPage() {
  const [sent, setSent] = useState(false);

  // Phase 1: opens the visitor's mail app with the enquiry filled in.
  // Phase 2 replaces this with a server action that stores the enquiry and emails ESSL.
  const onSubmit = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    const get = (k: string) => String(f.get(k) ?? "").trim();
    const body = [
      `Name: ${get("name")}`,
      `Company: ${get("company")}`,
      `Phone: ${get("phone")}`,
      `Email: ${get("email")}`,
      `Service: ${get("service")}`,
      `Site postcode: ${get("postcode")}`,
      "",
      get("message"),
    ].join("\n");
    window.location.href = `mailto:${COMPANY.email}?subject=${encodeURIComponent("Quote request from esslondon.com")}&body=${encodeURIComponent(body)}`;
    setSent(true);
  };

  return (
    <SiteLayout>
      <PageHero
        eyebrow="Contact us"
        title={<>Get your free, <em>no-obligation quote.</em></>}
        lead="Tell us about your site and we will come back with a tailored security plan."
        crumbs={[{ label: "Contact us" }]}
      />
      <section className="section page-section">
        <div className="shell contact-grid">
          <form className="contact-form" onSubmit={onSubmit}>
            <div className="field-row">
              <label>
                Name
                <input name="name" required autoComplete="name" />
              </label>
              <label>
                Company
                <input name="company" autoComplete="organization" />
              </label>
            </div>
            <div className="field-row">
              <label>
                Email
                <input name="email" type="email" required autoComplete="email" />
              </label>
              <label>
                Phone
                <input name="phone" type="tel" autoComplete="tel" />
              </label>
            </div>
            <div className="field-row">
              <label>
                Service
                <select name="service" defaultValue="">
                  <option value="" disabled>
                    Select a service
                  </option>
                  {SERVICES.map((s) => (
                    <option key={s.slug}>{s.title}</option>
                  ))}
                </select>
              </label>
              <label>
                Site postcode
                <input name="postcode" autoComplete="postal-code" />
              </label>
            </div>
            <label>
              How can we help?
              <textarea name="message" rows={5} />
            </label>
            <button className="button button-primary" type="submit">
              Send enquiry <ArrowUpRight size={15} />
            </button>
            {sent && <p className="form-note">Thank you. Your email app should have opened with the enquiry ready to send.</p>}
          </form>

          <aside className="contact-side">
            <Eyebrow>Speak to us directly</Eyebrow>
            <a className="contact-line" href={COMPANY.phoneHref}>
              <Phone size={18} /> {COMPANY.phone}
            </a>
            <a className="contact-line" href={COMPANY.salesPhoneHref}>
              <Phone size={18} /> {COMPANY.salesPhone} <small>24/7</small>
            </a>
            <a className="contact-line" href={`mailto:${COMPANY.email}`}>
              <Mail size={18} /> {COMPANY.email}
            </a>
            {COMPANY.offices.map((o) => (
              <div key={o.label} className="info-card">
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
    </SiteLayout>
  );
}
