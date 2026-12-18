import { z } from "zod";

/**
 * Editable content definition for every row in `pages`.
 * - `fields`   drives the admin form (field metadata)
 * - `schema`   zod schema generated from the same metadata (validation on save)
 * - `defaults` the text currently hard-coded in the public route files, used when
 *              a page row is missing or has missing keys.
 */

type Base = { name: string; label: string; hint?: string; required?: boolean };

export type FieldDef =
  | (Base & { kind: "text" | "textarea" | "richtext" | "url" | "number"; placeholder?: string; rows?: number })
  | (Base & { kind: "image"; altName?: string })
  | (Base & { kind: "stringList" })
  | (Base & { kind: "group"; fields: FieldDef[] })
  | (Base & {
      kind: "repeater";
      itemLabel: string;
      titleField?: string;
      fields: FieldDef[];
      minItems?: number;
      maxItems?: number;
    });

export type PageContent = Record<string, unknown>;

export interface PageSchemaDef {
  slug: string;
  label: string;
  description: string;
  /** Public URL of the page on the website. */
  publicPath: string;
  fields: FieldDef[];
  schema: z.ZodType<Record<string, unknown>>;
  defaults: PageContent;
  defaultTitle: string;
  defaultSeoTitle: string;
  defaultSeoDescription: string;
}

/* ---------- field constructors ---------- */

type Opts = { hint?: string; required?: boolean; placeholder?: string; rows?: number };
const t = (name: string, label: string, o: Opts = {}): FieldDef => ({ kind: "text", name, label, ...o });
const ta = (name: string, label: string, o: Opts = {}): FieldDef => ({ kind: "textarea", name, label, rows: 4, ...o });
const rich = (name: string, label: string, o: Opts = {}): FieldDef => ({ kind: "richtext", name, label, ...o });
const url = (name: string, label: string, o: Opts = {}): FieldDef => ({ kind: "url", name, label, ...o });
const num = (name: string, label: string, o: Opts = {}): FieldDef => ({ kind: "number", name, label, ...o });
const img = (name: string, label: string, altName?: string, o: Opts = {}): FieldDef => ({
  kind: "image",
  name,
  label,
  altName,
  ...o,
});
const list = (name: string, label: string, o: Opts = {}): FieldDef => ({ kind: "stringList", name, label, ...o });
const grp = (name: string, label: string, fields: FieldDef[], o: Opts = {}): FieldDef => ({
  kind: "group",
  name,
  label,
  fields,
  ...o,
});
const rep = (
  name: string,
  label: string,
  itemLabel: string,
  fields: FieldDef[],
  o: Opts & { titleField?: string; minItems?: number; maxItems?: number } = {},
): FieldDef => ({ kind: "repeater", name, label, itemLabel, fields, ...o });

/** Standard hero banner used by most pages. */
const hero = (o: { image?: boolean } = {}): FieldDef =>
  grp("hero", "Hero banner", [
    t("eyebrow", "Eyebrow label", { hint: "Small label above the title." }),
    t("title", "Title", { required: true }),
    t("titleEm", "Highlighted ending", {
      hint: "Shown in italic after the title. Leave empty if the title has no highlighted part.",
    }),
    ta("lead", "Lead paragraph", { rows: 3 }),
    ...(o.image ? [img("image", "Hero image", "imageAlt")] : []),
  ]);

const section = (name: string, label: string, extra: FieldDef[] = []): FieldDef =>
  grp(name, label, [
    t("eyebrow", "Eyebrow label"),
    t("title", "Heading"),
    t("titleEm", "Highlighted ending", { hint: "Shown in italic after the heading." }),
    ...extra,
  ]);

/* ---------- zod generation from metadata ---------- */

const URL_RE = /^(|\/.*|#.*|https?:\/\/\S+|tel:\S+|mailto:\S+)$/;

function zodFor(f: FieldDef): z.ZodType {
  switch (f.kind) {
    case "text":
    case "textarea":
    case "richtext":
      return f.required ? z.string().trim().min(1, `${f.label} is required`) : z.string();
    case "url":
      return z
        .string()
        .trim()
        .refine((v) => URL_RE.test(v), `${f.label} must be a path (/page), a full https:// link, tel: or mailto:`);
    case "number":
      return z.number({ message: `${f.label} must be a number` }).min(0, `${f.label} cannot be negative`);
    case "image":
      return z.string();
    case "stringList":
      return z.array(z.string());
    case "group":
      return buildObject(f.fields);
    case "repeater": {
      let arr = z.array(buildObject(f.fields));
      if (f.minItems) arr = arr.min(f.minItems, `${f.label}: add at least ${f.minItems}`);
      if (f.maxItems) arr = arr.max(f.maxItems, `${f.label}: at most ${f.maxItems}`);
      return arr;
    }
  }
}

function buildObject(fields: FieldDef[]): z.ZodObject<Record<string, z.ZodType>> {
  const shape: Record<string, z.ZodType> = {};
  for (const f of fields) {
    shape[f.name] = zodFor(f);
    if (f.kind === "image" && f.altName) shape[f.altName] = z.string();
  }
  return z.object(shape);
}

/* ---------- merge helpers (tolerate older / differently shaped saved content) ---------- */

const isRecord = (v: unknown): v is Record<string, unknown> =>
  typeof v === "object" && v !== null && !Array.isArray(v);

/** Deep-merge saved content over defaults. Unknown saved keys are kept. Wrong-typed values fall back to defaults. */
export function mergeContent(defaults: unknown, saved: unknown): unknown {
  if (Array.isArray(defaults)) {
    if (!Array.isArray(saved)) return defaults;
    const sample = defaults[0];
    if (isRecord(sample)) {
      return saved.map((item) => (isRecord(item) ? mergeContent(sample, item) : sample));
    }
    return saved;
  }
  if (isRecord(defaults)) {
    const savedObj = isRecord(saved) ? saved : {};
    const out: Record<string, unknown> = { ...savedObj };
    for (const key of Object.keys(defaults)) {
      out[key] = mergeContent(defaults[key], savedObj[key]);
    }
    return out;
  }
  if (typeof defaults === "number") return typeof saved === "number" ? saved : defaults;
  if (typeof defaults === "string") return typeof saved === "string" ? saved : defaults;
  return saved ?? defaults;
}

/** Blank item for a repeater field (every key empty / zero / []). */
export function blankItem(fields: FieldDef[]): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  for (const f of fields) {
    switch (f.kind) {
      case "number":
        out[f.name] = 0;
        break;
      case "stringList":
        out[f.name] = [];
        break;
      case "group":
        out[f.name] = blankItem(f.fields);
        break;
      case "repeater":
        out[f.name] = [];
        break;
      case "image":
        out[f.name] = "";
        if (f.altName) out[f.altName] = "";
        break;
      default:
        out[f.name] = "";
    }
  }
  return out;
}

/* ---------- long default copy ---------- */

const PRIVACY_DEFINITIONS: [string, string][] = [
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

const PRIVACY_SECTIONS: [string, string][] = [
  ["Restrictions", "Without first obtaining the written consent of our products, you may not assign your rights and obligations under this Agreement, or redistribute, encumber, sell, rent, lease, sublicense, or otherwise transfer your rights to the dispatch system."],
  ["Disclaimer", "ESSL makes no warranty that the software product will meet your requirements or operate under your specific conditions of use. The user bears sole responsibility and all liability for any loss incurred due to failure of the software product to meet your requirements. Under no circumstances shall ESSL be liable to you or any other party for indirect, consequential, special, incidental, punitive, or exemplary damages of any kind (including lost revenues or profits or loss of business) resulting from this agreement, or from the furnishing, performance, installation, or use of the software product, whether due to a breach of contract, breach of warranty."],
  ["Governing law", "This Agreement is governed by the laws of United Kingdom."],
  ["Severability", "If any provision of this Agreement shall be held to be invalid or unenforceable, the remainder of this Agreement shall remain in full force and effect. To the extent any express or implied restrictions are not permitted by applicable laws, these express or implied restrictions shall remain in force and effect to the maximum extent permitted by such applicable laws."],
  ["Apps", "The driver app collects location data constantly whether the app is on the screen or hidden in the background. The data is provided to driver’s concerned office for his/her whereabouts so that nearest job can be timely sent to the driver. When office get location information, they allocate the nearest job and also notify the customer that driver is available in the surrounding area."],
  ["Necessary updates", "From time to time the update is required by a third party (Google, Apple, Payment Providers, etc.). Usually it is due to technology progress and changes to their policy but not limited only to these. We try our best to provide an immediate update to apps."],
  ["Tracking", "The app is designed to help office or control system stay informed about whereabouts of guards and if they are safe and moving on the location. The app simply provides a simple yet effective way for control centre to see how often guards are moving and where abouts they are stationary all during work hours."],
  ["Data retention", "ESSL Staff retains user data, including location and attendance records, for as long as your account remains active or as needed to provide our services. Location and patrol data is retained for 90 days for operational and audit purposes, after which it is automatically deleted from our servers. Account information is retained until the user requests deletion or the account is terminated by the organisation administrator."],
  ["Data deletion", "Users may request deletion of their personal data at any time by contacting us at contact us page. Upon request, we will delete your account data and associated location/patrol records within 30 days, except where retention is required by law. Guards may also request deletion of their data by contacting their organisation administrator, who can submit a deletion request on their behalf."],
];

const slugifyHeading = (s: string) => s.toLowerCase().replace(/\s+/g, "-");

const PRIVACY_HTML = [
  "<p>This document provides information about the principles of data processing policy of ESSL. When processing personal data, we comply with rules of Data Protection act and the objective of ESSL is to be your reliable partner who respects your rights, and to set an example of others on the market.</p>",
  "<h2>1. Definitions</h2>",
  ...PRIVACY_DEFINITIONS.map(([n, text]) => `<p><strong>${n}</strong> ${text}</p>`),
  ...PRIVACY_SECTIONS.flatMap(([title, body]) => [`<h2 id="${slugifyHeading(title)}">${title}</h2>`, `<p>${body}</p>`]),
].join("\n");

/* ---------- page definitions ---------- */

type Def = Omit<PageSchemaDef, "schema">;

const defs: Def[] = [
  /* ===== HOME ===== */
  {
    slug: "home",
    label: "Homepage",
    description: "Hero, about, services intro, principles, app features, industries, testimonials, call to action and FAQ intro.",
    publicPath: "/",
    defaultTitle: "Homepage",
    defaultSeoTitle: "ESSL Atelier — Professional Security, Considered.",
    defaultSeoDescription:
      "Professional security services built around experience, accountability and a commitment to protecting businesses, properties and people across the United Kingdom.",
    fields: [
      grp("hero", "Hero banner", [
        t("title", "Headline (first line)", { required: true }),
        t("accent", "Headline (second line, highlighted)"),
        t("subtitle", "Subtitle"),
        ta("description", "Description", { rows: 3 }),
        t("primaryCtaLabel", "Primary button label"),
        url("primaryCtaLink", "Primary button link"),
        t("secondaryCtaLabel", "Secondary button label"),
        url("secondaryCtaLink", "Secondary button link"),
        img("image", "Hero image", "imageAlt"),
      ]),
      rep(
        "stats",
        "Hero key facts (accreditation cards)",
        "Card",
        [t("value", "Headline value", { required: true }), t("label", "Caption"), url("href", "Link (optional)")],
        { titleField: "value", maxItems: 8 },
      ),
      grp("about", "About section", [
        t("eyebrow", "Eyebrow label"),
        t("title", "Heading"),
        t("titleEm", "Highlighted ending"),
        ta("lead", "Lead paragraph", { rows: 4 }),
        ta("body", "Second paragraph", { rows: 4 }),
        rep("facts", "Key facts", "Fact", [t("term", "Label"), t("value", "Value")], { titleField: "term", maxItems: 4 }),
        t("callLabel", "Phone card label"),
        t("moreLabel", "“More” link label"),
      ]),
      section("servicesIntro", "Services section", [
        ta("text", "Intro text", { rows: 3 }),
        t("linkLabel", "Link label"),
      ]),
      section("difference", "“The ESSL difference” section", [ta("text", "Intro text", { rows: 3 })]),
      rep(
        "principles",
        "Principles",
        "Principle",
        [t("title", "Title", { required: true }), ta("description", "Description", { rows: 2 })],
        { titleField: "title", maxItems: 6 },
      ),
      grp("experience", "Experience stats", [
        t("caption", "Caption"),
        t("text", "Text"),
        num("teamCount", "Professional team (number)"),
        t("teamLabel", "Team label"),
        num("projectsCount", "Projects complete (number)"),
        t("projectsLabel", "Projects label"),
      ]),
      section("app", "Client app section", [ta("lead", "Lead paragraph", { rows: 4 })]),
      rep(
        "appFeatures",
        "Client app features",
        "Feature",
        [t("title", "Title", { required: true }), t("description", "Description")],
        { titleField: "title", maxItems: 8 },
      ),
      section("industriesIntro", "Industries section", [ta("text", "Intro text", { rows: 2 })]),
      rep(
        "industries",
        "Industries",
        "Industry",
        [t("title", "Title", { required: true }), ta("blurb", "Short description", { rows: 2 }), img("image", "Image")],
        { titleField: "title", maxItems: 8 },
      ),
      grp("insights", "Latest insights heading", [
        t("eyebrow", "Eyebrow label"),
        t("title", "Heading"),
        t("titleEm", "Highlighted ending"),
      ]),
      rep(
        "testimonials",
        "Testimonials",
        "Testimonial",
        [t("name", "Name", { required: true }), t("role", "Role"), ta("quote", "Quote", { rows: 4 })],
        { titleField: "name" },
      ),
      grp("details", "“The details matter” section", [
        t("eyebrow", "Eyebrow label"),
        t("title", "Heading"),
        t("titleEm", "Highlighted ending"),
        ta("text", "Intro text", { rows: 2 }),
        list("checklist", "Checklist items"),
      ]),
      grp("clientExperience", "Client experience section", [
        t("eyebrow", "Eyebrow label"),
        t("title", "Heading"),
        t("titleEm", "Highlighted ending"),
        ta("text", "Intro text", { rows: 2 }),
        rep("cards", "Cards", "Card", [t("title", "Title", { required: true }), ta("text", "Text", { rows: 2 })], {
          titleField: "title",
          maxItems: 6,
        }),
      ]),
      grp("cta", "Call-to-action band", [
        t("eyebrow", "Eyebrow label"),
        t("title", "Heading (first part)"),
        t("titleEm", "Highlighted ending"),
        ta("text", "Text", { rows: 2 }),
        t("primaryLabel", "Primary button label"),
        t("secondaryLabel", "Secondary button label"),
        t("kicker", "Panel kicker"),
        t("foot", "Panel footer line"),
      ]),
      grp("faq", "FAQ section", [
        ta("intro", "FAQ intro text", {
          rows: 2,
          hint: "The questions themselves are managed under Content → FAQs.",
        }),
      ]),
    ],
    defaults: {
      hero: {
        title: "Protection is not an option.",
        accent: "It’s a standard.",
        subtitle: "Advanced security solutions for every space.",
        description:
          "Professional security services built around experience, accountability and a commitment to protecting businesses, properties and people across the United Kingdom.",
        primaryCtaLabel: "Explore our services",
        primaryCtaLink: "/services",
        secondaryCtaLabel: "Request a free quote",
        secondaryCtaLink: "/contact-us",
        image: "/images/hero-security.jpg",
        imageAlt: "Security officer walking past London commercial buildings at dusk",
      },
      stats: [
        { value: "EST. 2003", label: "Established in London", href: "#about" },
        { value: "SIA ACS", label: "Approved Contractor Scheme", href: "" },
        { value: "ISO 9001", label: "Quality management", href: "" },
        { value: "SafeContractor", label: "Accredited", href: "" },
        { value: "ICO", label: "Registered", href: "" },
        { value: "Social Value", label: "Certificate", href: "" },
      ],
      about: {
        eyebrow: "Who we are",
        title: "Protecting homes,",
        titleEm: "businesses and peace.",
        lead: "ESSL is a trusted name in security across London and beyond. With 24 years of industry expertise, we are committed to delivering tailored security solutions not only within London but also in surrounding regions including Leeds, Bradford, Darlington, Newcastle, Middlesbrough, Hull, York, and more.",
        body: "From the bustling streets of Central London to the quiet surroundings of Hyde Park, our experienced team ensures safety with professionalism and precision. At ESSL, our mission is to provide peace of mind through dependable, responsive, and high-quality security services.",
        facts: [
          { term: "Founded", value: "2003" },
          { term: "Coverage", value: "UK-wide" },
          { term: "Support", value: "24/7" },
        ],
        callLabel: "Call directly 24/7",
        moreLabel: "More about ESSL",
      },
      servicesIntro: {
        eyebrow: "What we do",
        title: "Expertise across",
        titleEm: "every environment.",
        text: "From dedicated security personnel to specialist support services, ESSL delivers solutions tailored to the needs of modern businesses and properties.",
        linkLabel: "Talk to our team",
      },
      difference: {
        eyebrow: "The ESSL difference",
        title: "Built on experience.",
        titleEm: "Driven by standards.",
        text: "A considered approach to professional protection: responsive support, clear communication and the right people for every place.",
      },
      principles: [
        { title: "Founded in 2003", description: "Established security operations and professional experience." },
        { title: "Nationwide Coverage", description: "Supporting locations from London to Leeds and beyond." },
        { title: "24/7 Support", description: "Operational support designed around client requirements." },
        { title: "Client Application", description: "Digital tools that support visibility and communication." },
      ],
      experience: {
        caption: "Experience, at a glance",
        text: "Professional capability, backed by an established team.",
        teamCount: 250,
        teamLabel: "Professional team",
        projectsCount: 250,
        projectsLabel: "Projects complete",
      },
      app: {
        eyebrow: "Digital innovation",
        title: "Complete site control with the",
        titleEm: "ESSL client app.",
        lead: "Stay informed, connected, and in control of your security operations anytime, anywhere. The ESSL Client App is built to provide transparency, efficiency, and real-time access to essential site activities, all from your fingertips.",
      },
      appFeatures: [
        { title: "Staff Schedule", description: "See who is assigned to your site." },
        { title: "Access Call Records", description: "Review staff check calls and monitoring records." },
        { title: "Direct Messaging", description: "Stay connected with on-site staff and managers." },
        { title: "Book-On / Off", description: "Check attendance with timestamps and selfie confirmation." },
        { title: "NFC Patrol Logs", description: "Review patrol scans with time, date and location." },
        { title: "View Timesheets", description: "Access hours worked and completed shifts." },
      ],
      industriesIntro: {
        eyebrow: "Who we protect",
        title: "Security tailored to",
        titleEm: "every industry.",
        text: "A thoughtful security approach begins with understanding the place, its people and how it works.",
      },
      industries: [
        { title: "Commercial Properties", blurb: "Front-of-house officers and access control for offices and business parks.", image: "/images/industry-1-commercial.jpg" },
        { title: "Construction & Development", blurb: "Site protection for equipment, materials and the people working on them.", image: "/images/industry-2-construction.jpg" },
        { title: "Events & Venues", blurb: "Entry, crowd and safety management for events of any size.", image: "/images/industry-3-events.jpg" },
        { title: "Retail Environments", blurb: "A visible, reassuring presence that helps reduce loss and keep staff safe.", image: "/images/industry-4-retail.jpg" },
        { title: "Residential Properties", blurb: "Discreet patrols and attentive on-site security for residents.", image: "/images/industry-residential.jpg" },
        { title: "Hospitality & Leisure", blurb: "Welcoming door and floor security for hotels, bars and leisure venues.", image: "/images/industry-6-hospitality.jpg" },
      ],
      insights: {
        eyebrow: "Latest insights",
        title: "Perspectives on",
        titleEm: "professional security.",
      },
      testimonials: [
        {
          name: "John",
          role: "Site Manager",
          quote:
            "ESSL provided security guarding for our construction project, and they were excellent from start to finish: competitive pricing, punctual guards, clear reporting, and seamless invoicing. Their control team was proactive and supported us throughout. Highly recommended.",
        },
        {
          name: "Ben",
          role: "Contract Manager",
          quote:
            "We have been using manned guarding services from ESSL and have always found them reliable and quick to respond, no matter the time or day.",
        },
      ],
      details: {
        eyebrow: "The details matter",
        title: "Dependable solutions.",
        titleEm: "Professional standards.",
        text: "Thoughtful site support, built around clear expectations and professional people.",
        checklist: [
          "Fully Insured & Vetted Staff",
          "SIA-Approved Officers",
          "Nationwide Rapid Response",
          "Real-Time Reporting & GPS Tracking",
          "Bespoke Service Agreements",
          "Available 24 Hours",
        ],
      },
      clientExperience: {
        eyebrow: "Client experience",
        title: "Trust is built through",
        titleEm: "every detail.",
        text: "A set of working principles for professional protection—clear, considered and accountable.",
        cards: [
          { title: "Communication, made clear.", text: "Keep the right people informed with timely, useful updates." },
          { title: "Built around your site.", text: "Shape the service around the environment and its daily needs." },
          { title: "Accountability in detail.", text: "Support visibility with reporting and digital site information." },
        ],
      },
      cta: {
        eyebrow: "Get in touch",
        title: "Ready for a higher standard of",
        titleEm: "security?",
        text: "Discover how ESSL can safeguard and streamline your business.",
        primaryLabel: "Quote now",
        secondaryLabel: "Contact our team",
        kicker: "Control room open 24/7",
        foot: "Professional protection, across the UK.",
      },
      faq: { intro: "Find an answer to a few common questions about ESSL and its services." },
    },
  },

  /* ===== ABOUT ===== */
  {
    slug: "about-us",
    label: "About us",
    description: "Hero, company story, founder block, mission / vision / goal, commitments and reasons to choose ESSL.",
    publicPath: "/about-us",
    defaultTitle: "About us",
    defaultSeoTitle: "About ESSL | European Security Services (London)",
    defaultSeoDescription:
      "ESSL is a trusted name in security across London, Leeds and the north of England: dependable, responsive, high-quality security services since 2003.",
    fields: [
      hero({ image: true }),
      grp("story", "Company story", [
        t("title", "Heading"),
        ta("lead", "Lead paragraph", { rows: 3 }),
        list("paragraphs", "Story paragraphs"),
        t("callLabel", "Phone card label"),
        img("photo", "Photo", "photoAlt"),
        ta("caption", "Photo caption", { rows: 3 }),
      ]),
      grp("founder", "Founder block", [
        t("eyebrow", "Eyebrow label"),
        t("heading", "Heading"),
        t("name", "Founder name", { required: true }),
        t("roleLabel", "Role / caption"),
        img("photo", "Founder photo", "photoAlt"),
        list("paragraphs", "Founder story paragraphs"),
      ]),
      grp("purpose", "Mission, vision and goal", [
        t("heading", "Section heading"),
        ta("mission", "Our mission", { rows: 4 }),
        ta("vision", "Our vision", { rows: 4 }),
        ta("goal", "Our goal", { rows: 4 }),
      ]),
      grp("commitments", "Commitments", [
        t("heading", "Section heading"),
        rep(
          "items",
          "Commitment cards",
          "Commitment",
          [t("title", "Title", { required: true }), ta("text", "Text", { rows: 3 }), img("image", "Image")],
          { titleField: "title", maxItems: 4 },
        ),
      ]),
      grp("reasons", "Why choose ESSL", [
        t("heading", "Section heading"),
        rep("items", "Reasons", "Reason", [t("title", "Title", { required: true }), t("text", "Text")], {
          titleField: "title",
          maxItems: 8,
        }),
      ]),
      grp("offices", "Offices", [t("heading", "Section heading")], {
        hint: "Office addresses are edited in Settings → Contact details.",
      }),
    ],
    defaults: {
      hero: {
        eyebrow: "About us",
        title: "Protecting homes, businesses",
        titleEm: "and peace.",
        lead: "ESSL is a trusted name in security across London and beyond, founded in 2003.",
        image: "/images/about-company.jpg",
        imageAlt: "",
      },
      story: {
        title: "Built on 24 years of security experience",
        lead: "ESSL was founded to provide specialist security services tailored to ensure the safety of people and property.",
        paragraphs: [
          "ESSL is committed to delivering tailored security solutions not only within London but also in surrounding regions including Leeds, Bradford, Darlington, Newcastle, Middlesbrough, Hull, York and more.",
          "From the bustling streets of Central London to the quiet surroundings of Hyde Park, our experienced team ensures safety with professionalism and precision. Our mission is to provide peace of mind through dependable, responsive, and high-quality security services, making us a reliable partner in today’s ever-evolving security environment.",
        ],
        callLabel: "Call directly, 24/7",
        photo: "/images/about-detail.jpg",
        photoAlt: "ESSL security professional",
        caption:
          "Our foundation and strength of our business is the very people that protect our clients daily. Our staff are experienced, and tailor trained to meet client standards. As a business we emphasise on innovative solutions and technology to support our services.",
      },
      founder: {
        eyebrow: "Our founder",
        heading: "A career built in security",
        name: "Michael Andreou",
        roleLabel: "Founder, ESSL",
        photo: "/images/founder-michael-andreou.jpg",
        photoAlt: "Michael Andreou, founder of ESSL",
        paragraphs: [
          "Michael Andreou established European Security Services London Ltd in 2003.",
          "With over 25 years of experience before founding the business, Michael’s passion and expertise have always been within the security sector.",
          "With a reputable name in the West End of London, ESSL grew steadily across the capital and then into the home counties.",
          "After serving countless clients and supporting many businesses over the years, a decision was made to open a second office in Leeds. This has rapidly accelerated growth and created a support network across the country.",
          "Significant investment in technology is a testament to Michael’s commitment to the business.",
        ],
      },
      purpose: {
        heading: "What we work towards",
        mission:
          "At ESSL, our mission is to deliver innovative and dependable security solutions that protect people, property, and peace of mind. We are dedicated to excellence, continual improvement, and earning the trust of our clients through integrity and performance.",
        vision:
          "To be a leading force in the security industry by setting new standards in reliability, technology, and customer satisfaction. ESSL envisions a safer environment for all, driven by smart solutions and trusted service.",
        goal: "To consistently provide reliable, tailored, and forward-thinking security services that meet evolving challenges. We strive to safeguard communities and businesses while building lasting partnerships based on trust and results.",
      },
      commitments: {
        heading: "Delivering security with excellence",
        items: [
          {
            title: "People-driven culture",
            text: "Our team is our greatest asset. We foster an environment of respect, recognition, and open communication, ensuring every team member feels empowered.",
            image: "/images/csr-workplace.jpg",
          },
          {
            title: "Trusted partnerships",
            text: "We don’t just provide a service—we build lasting relationships. ESSL is dedicated to cultivating long-term partnerships founded on trust, transparency, and mutual growth.",
            image: "/images/industry-commercial.jpg",
          },
        ],
      },
      reasons: {
        heading: "Why choose ESSL",
        items: [
          { title: "Founded in 2003", text: "24 years of professional protection." },
          { title: "Nationwide coverage", text: "Postcode-area coverage across the UK, from London to Leeds and beyond." },
          { title: "24/7 support", text: "Our control room and operations team work around the clock." },
          { title: "Client application", text: "Schedules, book-on/off, patrol logs and timesheets in your pocket." },
        ],
      },
      offices: { heading: "Our offices" },
    },
  },

  /* ===== INNOVATION ===== */
  {
    slug: "innovation",
    label: "Innovation",
    description: "The ESSL Client App page: hero, feature cards and real-time visibility block.",
    publicPath: "/innovation",
    defaultTitle: "Innovation",
    defaultSeoTitle: "Innovation: The ESSL Client App | ESSL",
    defaultSeoDescription:
      "Complete site control with the ESSL Client App: staff schedules, book-on/off with selfie, NFC patrol logs, timesheets and direct messaging.",
    fields: [
      hero({ image: true }),
      grp("features", "App features", [
        t("eyebrow", "Eyebrow label"),
        rep(
          "items",
          "Feature cards",
          "Feature",
          [t("title", "Title", { required: true }), ta("text", "Text", { rows: 2 })],
          { titleField: "title", maxItems: 9 },
        ),
      ]),
      grp("realtime", "Real-time visibility block", [
        t("eyebrow", "Eyebrow label"),
        t("title", "Heading"),
        ta("text", "Text", { rows: 4 }),
      ]),
      grp("apps", "Official apps card", [
        t("title", "Card title"),
      ], { hint: "App store links are edited in Settings → Contact details." }),
    ],
    defaults: {
      hero: {
        eyebrow: "Innovation",
        title: "Complete site control with the",
        titleEm: "ESSL Client App.",
        lead: "Stay informed, connected, and in control of your security operations anytime, anywhere. Built to provide transparency, efficiency, and real-time access to essential site activities.",
        image: "/images/insights-patrol.jpg",
        imageAlt: "",
      },
      features: {
        eyebrow: "What the app gives you",
        items: [
          { title: "Staff Schedule", text: "Quickly check which security personnel are assigned to your site at any time." },
          { title: "Access Call Records", text: "Review all staff check calls to ensure proper monitoring and accountability across your site." },
          { title: "Direct Messaging", text: "Stay connected with on-site staff, managers, or admin for instant communication." },
          { title: "Monitor Staff Book-On/Off", text: "Verify staff attendance with accurate timestamps and selfie confirmation." },
          { title: "NFC Patrol Logs", text: "Track patrols with detailed NFC scans showing time, date, and location." },
          { title: "View Timesheets", text: "Access staff timesheets anytime, including hours worked and completed shifts." },
        ],
      },
      realtime: {
        eyebrow: "Real-time visibility",
        title: "View scheduled staff. Monitor book-on and book-off.",
        text: "See which security personnel are assigned to your site at any time for complete transparency, and verify attendance with exact date and time stamps plus selfie verification for identity confirmation.",
      },
      apps: { title: "Official apps" },
    },
  },

  /* ===== PRIVACY ===== */
  {
    slug: "privacy-policy",
    label: "Privacy policy",
    description: "Legal page: a single rich-text body.",
    publicPath: "/privacy-policy",
    defaultTitle: "Privacy policy",
    defaultSeoTitle: "Privacy Policy | ESSL",
    defaultSeoDescription:
      "How European Security Services (London) Limited handles personal data, apps, data retention and deletion.",
    fields: [
      grp("hero", "Page heading", [t("eyebrow", "Eyebrow label"), t("title", "Title", { required: true })]),
      rich("body", "Policy text", {
        hint: "Use Heading 2 for each section; the on-page contents list is built from them.",
      }),
      t("contactNote", "Contact line", { hint: "Shown at the end. The email address comes from Settings." }),
    ],
    defaults: {
      hero: { eyebrow: "Legal", title: "Privacy policy" },
      body: PRIVACY_HTML,
      contactNote: "Questions about your data can be sent to",
    },
  },

  /* ===== CONTACT ===== */
  {
    slug: "contact-us",
    label: "Contact us",
    description: "Hero and intro text for the quote / contact form page.",
    publicPath: "/contact-us",
    defaultTitle: "Contact us",
    defaultSeoTitle: "Contact Us & Request a Quote | ESSL",
    defaultSeoDescription: "Request a free, no-obligation security quote from ESSL, or call +44 7719 194293. Offices in Leeds and London.",
    fields: [
      hero(),
      grp("form", "Form panel", [
        ta("intro", "Form intro text", { rows: 2 }),
      ]),
    ],
    defaults: {
      hero: {
        eyebrow: "Contact us",
        title: "Get your free,",
        titleEm: "no-obligation quote.",
        lead: "We operate 24 hours a day, 7 days a week, including public holidays.",
      },
      form: {
        intro: "Whenever you need us, we’re here for you.",
      },
    },
  },

  /* ===== IMPACT ===== */
  {
    slug: "impact",
    label: "Impact",
    description: "Hero and the three impact pillars (sustainability, wellbeing, diversity).",
    publicPath: "/impact",
    defaultTitle: "Impact",
    defaultSeoTitle: "Impact | ESSL",
    defaultSeoDescription:
      "Our impact: sustainability and Net Zero, health and wellbeing, and diversity and inclusion at European Security Services (London) Limited.",
    fields: [
      hero({ image: true }),
      rep(
        "pillars",
        "Impact pillars",
        "Pillar",
        [
          t("title", "Title", { required: true }),
          ta("lead", "Lead sentence", { rows: 2 }),
          list("points", "Bullet points"),
          t("promiseLabel", "Promise label", { hint: "e.g. “Our promise” or “Our vision”." }),
          ta("promise", "Promise text", { rows: 2 }),
          img("image", "Image", "imageAlt"),
        ],
        { titleField: "title", maxItems: 6 },
      ),
    ],
    defaults: {
      hero: {
        eyebrow: "Impact",
        title: "Our impact: building a safer, sustainable future",
        titleEm: "",
        lead: "Our work at European Security Services London (ESSL) is not just about protecting property—it’s also about safeguarding the world, caring for our people, and building a more inclusive society. By prioritizing sustainability, health and wellbeing, and diversity and inclusion, we strive to leave a positive contribution for our clients, our employees, and the communities we operate in.",
        image: "/images/about-detail.jpg",
        imageAlt: "",
      },
      pillars: [
        {
          title: "Sustainability / Net Zero",
          lead: "We are committed to reducing our environmental footprint and contributing to a cleaner, greener future.",
          points: [
            "Shifting towards low-emission patrol cars and streamlining travel routes to minimize carbon emissions.",
            "Investing in low-energy technologies for our operations and incentivizing clients to embrace sustainable security solutions.",
            "Working with environmentally sound suppliers and striving towards Net Zero emissions targets.",
          ],
          promiseLabel: "Our promise",
          promise: "Each service we provide is in line with practices that care for the environment.",
          image: "/images/service-mobile-patrol.jpg",
          imageAlt: "Sustainability / Net Zero",
        },
        {
          title: "Health and Wellbeing",
          lead: "Safety and welfare of our clients and team members is at the center of all our work.",
          points: [
            "Delivering extensive training which not only boosts security abilities but also helps foster mental toughness and stress control.",
            "Providing safe work environments supported by 24/7 operational assistance.",
            "Fostering an open culture where staff feel encouraged to have their physical and mental health requirements taken care of.",
          ],
          promiseLabel: "Our promise",
          promise: "We secure those securing you.",
          image: "/images/about-company.jpg",
          imageAlt: "Health and Wellbeing",
        },
        {
          title: "Diversity and Inclusion",
          lead: "We value that diversity is the key to innovation and success.",
          points: [
            "Building a culture where all are valued, respected, and treated equally.",
            "Hiring from diverse pools and developing careers for underrepresented groups.",
            "Fostering cultural awareness and sensitivity throughout our service delivery.",
          ],
          promiseLabel: "Our vision",
          promise: "A diverse team which mirrors the communities we protect.",
          image: "/images/service-door-supervision.jpg",
          imageAlt: "Diversity and Inclusion",
        },
      ],
    },
  },

  /* ===== CSR ===== */
  {
    slug: "csr",
    label: "Corporate social responsibility",
    description: "Hero and section headings. The commitment cards are managed under Content → CSR.",
    publicPath: "/corporate-social-responsibility",
    defaultTitle: "Corporate social responsibility",
    defaultSeoTitle: "Corporate Social Responsibility | ESSL",
    defaultSeoDescription:
      "Corporate Social Responsibility at European Security Services (London) Limited: charities, employee fundraising, environment and workplace.",
    fields: [
      hero({ image: true }),
      grp("commitments", "Commitments section", [t("eyebrow", "Eyebrow label")], {
        hint: "The cards themselves are managed under Content → CSR.",
      }),
      grp("certificates", "Certificates section", [
        t("eyebrow", "Eyebrow label"),
        t("title", "Heading"),
        ta("text", "Text", { rows: 2, hint: "The list comes from Content → Accreditations." }),
      ]),
    ],
    defaults: {
      hero: {
        eyebrow: "Corporate social responsibility",
        title: "A responsible security partner.",
        titleEm: "",
        lead: "Corporate Social Responsibility is more than a policy. It’s our promise to care for communities, protect environment, and support people.",
        image: "/images/about-detail.jpg",
        imageAlt: "",
      },
      commitments: { eyebrow: "Our commitments" },
      certificates: {
        eyebrow: "Certificates",
        title: "Accreditations and certifications",
        text: "Our certificates are available to view below.",
      },
    },
  },

  /* ===== PEOPLE ===== */
  {
    slug: "people",
    label: "People / careers",
    description: "Careers page: hero, careers intro, “where people make the difference” and “your role” text.",
    publicPath: "/people",
    defaultTitle: "People / careers",
    defaultSeoTitle: "Careers & People | ESSL",
    defaultSeoDescription:
      "Careers at ESSL: a culture of support, training and growth where your skills are recognised, your voice is heard and your future is invested in.",
    fields: [
      grp("hero", "Hero banner", [
        t("eyebrow", "Eyebrow label"),
        t("title", "Title", { required: true }),
        t("titleEm", "Highlighted ending"),
        ta("lead", "Lead paragraph", { rows: 4 }),
        img("image", "Hero image", "imageAlt"),
        t("ctaLabel", "Button label", { hint: "The link is the staff register URL in Settings." }),
      ]),
      grp("careers", "Careers block", [t("eyebrow", "Eyebrow label"), t("title", "Heading"), list("paragraphs", "Paragraphs")]),
      grp("difference", "“Where people make the difference”", [
        t("eyebrow", "Eyebrow label"),
        t("title", "Heading"),
        list("paragraphs", "Paragraphs"),
      ]),
      grp("role", "“Your role in our future”", [
        t("eyebrow", "Eyebrow label"),
        t("title", "Heading"),
        list("paragraphs", "Paragraphs"),
        t("linkLabel", "Link label"),
      ]),
    ],
    defaults: {
      hero: {
        eyebrow: "Careers at ESSL",
        title: "Join ESSL that protects, supports,",
        titleEm: "and grows together.",
        lead: "At ESSL, we believe great security is about more than presence. It’s about people. Our colleagues play a vital role in safeguarding communities while building trust, respect, and lasting relationships.",
        image: "/images/about-company.jpg",
        imageAlt: "",
        ctaLabel: "Register now",
      },
      careers: {
        eyebrow: "Careers",
        title: "Begin your path with us today!",
        paragraphs: [
          "Join us and become part of a company that values every individual, encourages development, and creates opportunities to make a real difference every day.",
          "We offer a culture of support, training, and growth, where your skills are recognised, your voice is heard, and your future is invested in.",
        ],
      },
      difference: {
        eyebrow: "Where people make the difference",
        title: "Where People Make the Difference",
        paragraphs: [
          "Our people are the foundation of our success at European Security Services London (ESSL). We were founded with a simple idea: great security is provided by people who are motivated, trained, and looked after. This remains the driving force behind how we work today.",
          "We offer our staff extensive training, opportunities for development, and clear career progression—enabling each employee to advance while providing excellent service to our clients. In addition to training, we strive to build a culture where diligence is rewarded, equitable pay is valued, and individual wellbeing is respected.",
        ],
      },
      role: {
        eyebrow: "Your role",
        title: "Your Role in Our Future",
        paragraphs: [
          "When you become a part of ESSL, you’re joining a team of professionals who serve and protect what is most important. All positions, from front-line officer to operations support, are instrumental in building our reputation for excellence.",
        ],
        linkLabel: "Corporate social responsibility",
      },
    },
  },

  /* ===== SERVICES (listing page) ===== */
  {
    slug: "services",
    label: "Services (listing page)",
    description: "Hero of the /services overview. Individual services are managed under Content → Services.",
    publicPath: "/services",
    defaultTitle: "Services",
    defaultSeoTitle: "Security Services | ESSL",
    defaultSeoDescription:
      "Manned guarding, door supervision, construction, event and retail security, mobile patrols, key holding, remote monitoring, dog handlers and close protection across the UK.",
    fields: [hero({ image: true })],
    defaults: {
      hero: {
        eyebrow: "Our services",
        title: "Advanced security solutions",
        titleEm: "for every space.",
        lead: "From a single door supervisor to full site security, every ESSL service is tailored to your premises, your people and your level of risk.",
        image: "/images/hero-security.jpg",
        imageAlt: "",
      },
    },
  },

  /* ===== NEWS (listing page) ===== */
  {
    slug: "news",
    label: "News (listing page)",
    description: "Hero of the /news overview. Posts are managed under Content → News.",
    publicPath: "/news",
    defaultTitle: "News",
    defaultSeoTitle: "News & Insights | ESSL",
    defaultSeoDescription: "News and insights from European Security Services (London) Limited.",
    fields: [hero({ image: true })],
    defaults: {
      hero: {
        eyebrow: "News & insights",
        title: "Security,",
        titleEm: "considered.",
        lead: "Guidance and updates from the ESSL team.",
        image: "/images/insights-patrol.jpg",
        imageAlt: "",
      },
    },
  },

  /* ===== COVERAGE ===== */
  {
    slug: "coverage",
    label: "Coverage",
    description: "Coverage map page. Postcode areas are managed under Website → Coverage.",
    publicPath: "/coverage",
    defaultTitle: "Coverage",
    defaultSeoTitle: "Coverage Areas | ESSL",
    defaultSeoDescription:
      "ESSL covers 77 UK postcode areas for manned guarding and stewards, and 58 for key holding, from London to Leeds and across the UK. Check your site postcode.",
    fields: [t("ctaTitle", "Bottom call-to-action title")],
    defaults: { ctaTitle: "Check availability for your site" },
  },
];

export const PAGE_SCHEMAS: PageSchemaDef[] = defs.map((d) => ({
  ...d,
  schema: buildObject(d.fields) as unknown as z.ZodType<Record<string, unknown>>,
}));

export const PAGE_SCHEMA_BY_SLUG: Record<string, PageSchemaDef> = Object.fromEntries(
  PAGE_SCHEMAS.map((p) => [p.slug, p]),
);

export const getPageSchema = (slug: string): PageSchemaDef | undefined => PAGE_SCHEMA_BY_SLUG[slug];
