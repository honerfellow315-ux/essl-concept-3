import { createFileRoute } from "@tanstack/react-router";

import { pageSeoMeta } from "../lib/cms/page-seo";
import { SiteLayout } from "../components/site-layout";
import { PageHero } from "../components/page-parts";
import { COMPANY, CMS_PAGES } from "../lib/site-data";
import { getPage, txt } from "../lib/cms/page-content";
import { getPageSchema } from "../lib/cms/page-content-schemas";

export const Route = createFileRoute("/privacy-policy")({
  head: () => ({ meta: pageSeoMeta("privacy-policy") }),
  component: PrivacyPage,
});

const DEFINITIONS: [string, string][] = [
  ["1.1", "Data Subject is a natural person about whom ESSL possesses information or information based on which it is possible to identify a natural person. For instance, Data Subjects are Customers and drivers (i.e. natural persons) about whom ESSL possesses Personal Data."],
  ["1.2", "Privacy Policy is the present text which stipulates the principles of Personal Data Processing."],
  ["1.3", "Personal Data is any information about an identified or identifiable natural person."],
  ["1.4", "Personal Data Processing is any operation performed with the Personal Data of the Data Subject. For instance, collection, saving, arrangement, preservation, amendment and allowing access, performance of queries and making of extracts, use, forwarding, cross-use, connection, closure, erasing or destruction of data or the combination of several operations indicated above, regardless of the way such operations are performed or the means used for the performance of such operations."],
  ["1.5", "Customer is any natural or legal person who uses or has expressed their wish to use the Services of ESSL."],
  ["1.6", "Agreement is the Service agreement or any other agreement concluded between ESSL and the Client."],
  ["1.7", "General Terms and Conditions establish the general terms which are applied when entering into a contractual relationship with ESSL."],
  ["1.8", "Services are any services and products offered by ESSL including the information society services belonging in the Product Portfolio of ESSL."],
  ["1.9", "User Account is the personal account of the Data Subject, which primarily gives him/her access to the digital products of ESSL, and through which the Customer can identify himself/herself. These defined terms are used in the above-mentioned meaning in the Privacy Policy, Agreement, General Terms and Conditions and in the communication between the parties."],
];

const SECTIONS: { title: string; body: string }[] = [
  {
    title: "Restrictions",
    body: "Without first obtaining the written consent of our products, you may not assign your rights and obligations under this Agreement, or redistribute, encumber, sell, rent, lease, sublicense, or otherwise transfer your rights to the dispatch system.",
  },
  {
    title: "Disclaimer",
    body: "ESSL makes no warranty that the software product will meet your requirements or operate under your specific conditions of use. The user bears sole responsibility and all liability for any loss incurred due to failure of the software product to meet your requirements. Under no circumstances shall ESSL be liable to you or any other party for indirect, consequential, special, incidental, punitive, or exemplary damages of any kind (including lost revenues or profits or loss of business) resulting from this agreement, or from the furnishing, performance, installation, or use of the software product, whether due to a breach of contract, breach of warranty.",
  },
  {
    title: "Governing law",
    body: "This Agreement is governed by the laws of United Kingdom.",
  },
  {
    title: "Severability",
    body: "If any provision of this Agreement shall be held to be invalid or unenforceable, the remainder of this Agreement shall remain in full force and effect. To the extent any express or implied restrictions are not permitted by applicable laws, these express or implied restrictions shall remain in force and effect to the maximum extent permitted by such applicable laws.",
  },
  {
    title: "Apps",
    body: "The driver app collects location data constantly whether the app is on the screen or hidden in the background. The data is provided to driver’s concerned office for his/her whereabouts so that nearest job can be timely sent to the driver. When office get location information, they allocate the nearest job and also notify the customer that driver is available in the surrounding area.",
  },
  {
    title: "Necessary updates",
    body: "From time to time the update is required by a third party (Google, Apple, Payment Providers, etc.). Usually it is due to technology progress and changes to their policy but not limited only to these. We try our best to provide an immediate update to apps.",
  },
  {
    title: "Tracking",
    body: "The app is designed to help office or control system stay informed about whereabouts of guards and if they are safe and moving on the location. The app simply provides a simple yet effective way for control centre to see how often guards are moving and where abouts they are stationary all during work hours.",
  },
  {
    title: "Data retention",
    body: "ESSL Staff retains user data, including location and attendance records, for as long as your account remains active or as needed to provide our services. Location and patrol data is retained for 90 days for operational and audit purposes, after which it is automatically deleted from our servers. Account information is retained until the user requests deletion or the account is terminated by the organisation administrator.",
  },
  {
    title: "Data deletion",
    body: "Users may request deletion of their personal data at any time by contacting us at contact us page. Upon request, we will delete your account data and associated location/patrol records within 30 days, except where retention is required by law. Guards may also request deletion of their data by contacting their organisation administrator, who can submit a deletion request on their behalf.",
  },
];

const slugify = (t: string) => t.toLowerCase().replace(/\s+/g, "-");

/** Staff edit this text in the admin panel, so drop anything that could run code before showing it. */
function cleanHtml(html: string): string {
  return html
    .replace(/<\s*(script|style|iframe|object|embed)[\s\S]*?<\s*\/\s*\1\s*>/gi, "")
    .replace(/<\s*(script|style|iframe|object|embed)[^>]*>/gi, "")
    .replace(/\son[a-z]+\s*=\s*("[^"]*"|'[^']*'|[^\s>]+)/gi, "")
    .replace(/(href|src)\s*=\s*("\s*javascript:[^"]*"|'\s*javascript:[^']*')/gi, "$1=\"#\"");
}

/** Gives every <h2> an id and returns the list for the on-page contents. */
function withHeadingIds(html: string): { html: string; toc: { id: string; title: string }[] } {
  const toc: { id: string; title: string }[] = [];
  const out = html.replace(/<h2([^>]*)>([\s\S]*?)<\/h2>/gi, (_m, attrs: string, inner: string) => {
    const title = inner.replace(/<[^>]+>/g, "").trim();
    const existing = /\bid\s*=\s*"([^"]+)"/i.exec(attrs);
    const id = existing ? existing[1] : slugify(title.replace(/^\d+\.\s*/, ""));
    toc.push({ id, title: title.replace(/^\d+\.\s*/, "") });
    return existing ? `<h2${attrs}>${inner}</h2>` : `<h2${attrs} id="${id}">${inner}</h2>`;
  });
  return { html: out, toc };
}

function PrivacyPage() {
  const c = getPage("privacy-policy");
  const defaultBody = String(getPageSchema("privacy-policy")?.defaults.body ?? "");
  const savedBody = String((CMS_PAGES["privacy-policy"] as Record<string, unknown> | undefined)?.body ?? "");
  // Until staff change the policy text in the admin panel, the built-in layout below is shown.
  const edited = savedBody.trim().length > 0 && savedBody.trim() !== defaultBody.trim();
  const custom = edited ? withHeadingIds(cleanHtml(savedBody)) : null;

  return (
    <SiteLayout>
      <PageHero eyebrow={txt(c.hero.eyebrow)} title={txt(c.hero.title)} crumbs={[{ label: "Privacy policy" }]} />
      <section className="section page-section">
        <div className="shell pv-grid">
          <nav className="pv-toc" aria-label="On this page">
            {custom ? (
              custom.toc.map((t) => (
                <a key={t.id} href={`#${t.id}`}>
                  {t.title}
                </a>
              ))
            ) : (
              <>
                <a href="#definitions">Definitions</a>
                {SECTIONS.map((s) => (
                  <a key={s.title} href={`#${slugify(s.title)}`}>
                    {s.title}
                  </a>
                ))}
              </>
            )}
          </nav>
          <div className="pv-body">
            {custom ? (
              <div className="policy-block" dangerouslySetInnerHTML={{ __html: custom.html }} />
            ) : (
              <>
                <p>
                  This document provides information about the principles of data processing policy of ESSL. When
                  processing personal data, we comply with rules of Data Protection act and the objective of ESSL is to
                  be your reliable partner who respects your rights, and to set an example of others on the market.
                </p>

                <h2 id="definitions">1. Definitions</h2>
                <ol className="policy-defs">
                  {DEFINITIONS.map(([n, t]) => (
                    <li key={n}>
                      <span>{n}</span> {t}
                    </li>
                  ))}
                </ol>

                {SECTIONS.map((s) => (
                  <div key={s.title} className="policy-block">
                    <h2 id={slugify(s.title)}>{s.title}</h2>
                    <p>{s.body}</p>
                  </div>
                ))}
              </>
            )}

            <p className="policy-contact">
              {txt(c.contactNote, "Questions about your data can be sent to")}{" "}
              <a href={`mailto:${COMPANY.email}`}>{COMPANY.email}</a>.
            </p>
          </div>
        </div>
      </section>
    </SiteLayout>
  );
}
