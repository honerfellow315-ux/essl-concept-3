import {
  aboutCompanyImage,
  aboutDetailImage,
  constructionImage,
  doorsImage,
  eventsImage,
  facilitiesImage,
  heroImage,
  insightsImage,
  mannedGuardingImage,
  patrolImage,
  retailImage,
} from "./images";

/** Founded 2003, site launches 2027: 24 years. Client-confirmed. Use this everywhere instead of typing a number. */
export const YEARS_OF_EXPERIENCE = 24;

/** Company-wide facts (from esslondon.com). Edit here until the admin panel takes over. */
export const COMPANY = {
  name: "European Security Services (London) Limited",
  short: "ESSL",
  phone: "0333 305 0012",
  phoneHref: "tel:03333050012",
  salesPhone: "0333 305 0977",
  salesPhoneHref: "tel:03333050977",
  email: "info@esslondon.co.uk",
  reg: "04817379",
  vat: "815 4532 40",
  staffRegisterUrl: "https://protect.tbmslive.org/user_panel/register.php?company_name=ess",
  staffApps: {
    ios: "https://apps.apple.com/cn/app/ess-london-staff/id6478153269",
    android: "https://play.google.com/store/apps/details?id=com.computerfriends.ess.guard",
  },
  clientApps: {
    ios: "https://apps.apple.com/tn/app/ess-client/id6711344418",
    android: "https://play.google.com/store/apps/details?id=com.computerfriends.ess.client",
  },
  siaUrl: "https://www.services.sia.homeoffice.gov.uk/Pages/acs-roac.aspx?contractor=EUSESESC02",
  threatLevel: "SEVERE",
  threatUrl: "https://www.mi5.gov.uk/threats-and-advice/terrorism-threat-levels",
  offices: [
    { label: "Head Office", lines: ["240 York Road, Leeds", "England LS9 9BP"] },
    { label: "Operational Office", lines: ["2A Rostrevor Road, Fulham", "London, SW6 5AD"] },
  ],
} as const;

export const ACCREDITATIONS = [
  { name: "SIA Approved Contractor Scheme", note: "Door Supervision and Security Guarding", href: COMPANY.siaUrl },
  { name: "ISO 9001", note: "Quality management", href: "https://esslondon.com/wp-content/uploads/2026/05/ESS-ISO-9001.pdf" },
  { name: "SafeContractor", note: "Health and safety approved", href: "https://esslondon.com/wp-content/uploads/2026/05/ESS-Safe-Contractor-Certificate-Updated.pdf" },
  { name: "ICO registered", note: "Data protection", href: "https://esslondon.com/wp-content/uploads/2026/05/ICO-CERTIFICATE-ESS-UPDATED.pdf" },
  { name: "Social Value", note: "Certificate of Social Value", href: "https://esslondon.com/wp-content/uploads/2026/05/ESS-Certificate-of-Social-value.pdf" },
] as const;

export const TESTIMONIALS = [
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
] as const;

export const COMMON_WHY = [
  "Highly trained, SIA-licensed and fully vetted officers",
  "Fully insured and backed by our 24/7 operations team",
  "Real-time reporting and GPS tracking",
  "Bespoke service agreements built around your site",
] as const;

export type ServiceItem = {
  slug: string;
  title: string;
  short: string;
  image: string;
  alt: string;
  intro: string[];
  includes: { title: string; text: string }[];
  why: string[];
  faqs: { q: string; a: string }[];
  /** false = copy is a placeholder until the page content is migrated from WordPress */
  migrated: boolean;
  /** shown in the header dropdown and the footer */
  featured: boolean;
};

const draftIntro = (title: string, short: string) => [
  short,
  `${title} is delivered by SIA-licensed, fully vetted officers and supported by ESSL's 24/7 control room. Every service is tailored to the site, with a risk assessment and a plan built around your premises.`,
];

export const SERVICES: ServiceItem[] = [
  {
    slug: "manned-guarding",
    title: "Manned Guarding",
    short: "Trained security officers providing protection for your premises. Ideal for commercial and residential needs.",
    image: mannedGuardingImage.url,
    alt: "Security officer in a contemporary London commercial atrium",
    intro: [
      "At European Security Services (London) Ltd, we offer Manned Guarding services that ensure a visible and effective security presence 24-7. These services ensure the protection of your premises, staff, and assets.",
      "Our officers are highly trained and SIA-licensed to prevent theft, vandalism, and unauthorized access while ensuring a safe environment for everyone on-site. We support you with our 24/7 control room and real-time incident reporting, ensuring that you are always informed and in control.",
    ],
    includes: [
      { title: "Construction Site Security", text: "Our professional guards secure construction sites from theft, trespassing and damage to vehicles and other equipment." },
      { title: "Retail Security", text: "Specially trained officers protect retail stores against theft, shoplifting, and anti-social behavior while providing a welcoming experience for customers." },
      { title: "Warehouse Security", text: "Our guards secure warehouses by preventing unauthorized entry, protecting valuable inventory, and ensuring the smooth operation of logistics." },
    ],
    why: [
      "Uniformed guards with radios and bodycams",
      "Real-time digital check-ins and incident reporting",
      "Fully insured and backed by our 24/7 operations team",
      "Highly trained, SIA-licensed and fully vetted officers",
      "Skilled in conflict resolution and emergency handling",
    ],
    faqs: [
      { q: "Who needs Manned Guarding services?", a: "Manned Guarding is ideal for businesses, construction sites, warehouses, and properties requiring constant physical security to prevent unauthorized access, theft, or damage." },
      { q: "How do your guards ensure site safety?", a: "Our officers follow site-specific protocols, perform routine patrols, and use advanced communication tools to report incidents instantly to our control room, ensuring immediate action." },
      { q: "Can the service be customized to my needs?", a: "Yes, all our services are fully customized. We carry out detailed risk assessments and design a guarding plan that suits your premises and security requirements." },
    ],
    migrated: true,
    featured: true,
  },
  {
    slug: "door-supervisor",
    title: "Door Supervisor",
    short: "Professional door supervisors ensuring safety, access control, and a welcoming environment for your venue.",
    image: doorsImage.url,
    alt: "Door supervisor welcoming guests outside a London venue",
    intro: [
      "At European Security Services (London) Ltd (ESSL), our Door Supervisor service ensures the safety and smooth operation of your venue while creating a welcoming atmosphere for guests. Our licensed door supervisors are professionally trained to balance authority with customer service, handling every situation with confidence and discretion.",
      "From managing access points to resolving conflicts, our team safeguards your premises, ensuring compliance with licensing laws while maintaining a positive experience for visitors. Whether it is a bar, nightclub, corporate function, or private event, our door supervisors are your frontline defense against potential risks.",
    ],
    includes: [
      { title: "Access Control & ID Checks", text: "Monitoring entry points to ensure only authorized individuals gain access." },
      { title: "Conflict Management", text: "Trained in de-escalation techniques to handle disputes quickly and professionally." },
    ],
    why: [
      "Fully licensed and professionally trained staff",
      "Strong security presence with a customer-friendly approach",
      "Experienced in nightlife, corporate, and private event venues",
      "Compliance with UK security and licensing regulations",
    ],
    faqs: [],
    migrated: true,
    featured: true,
  },
  {
    slug: "construction-security",
    title: "Construction Sites & Buildings",
    short: "Protecting valuable equipment, materials, and people across active sites.",
    image: constructionImage.url,
    alt: "Security officer at a London construction site",
    intro: [
      "At European Security Services (London) Ltd (ESSL), we support construction projects of all sizes with tailored manned guarding, mobile patrols, and on-site facilities support. Our teams help you prevent theft, protect staff and visitors, and maintain compliance with health and safety legislation, so your project runs smoothly and securely.",
    ],
    includes: [
      { title: "SIA-licensed Security Guards (static or mobile)", text: "" },
      { title: "Vehicle & Gatehouse Access Control", text: "" },
      { title: "On-Site Facilities Maintenance & Cleaning", text: "" },
      { title: "Builders’ Clean and Final Sparkle Clean", text: "" },
    ],
    why: [
      "Flexible cover for short-term, long-term, or multi-phase projects",
      "All staff CSCS-aware and site safety inducted",
      "Emergency-ready 24/7 operations support team",
      "Transparent service logs, digital check-ins, and daily updates",
      "Fully compliant with site insurance, CDM regulations, and safety standards",
    ],
    faqs: [],
    migrated: true,
    featured: true,
  },
  {
    slug: "event-security",
    title: "Event Security",
    short: "Ensuring safety and control for events of all sizes.",
    image: eventsImage.url,
    alt: "Event security professional welcoming guests at a London venue",
    intro: [
      "At European Security Services (London) Ltd (ESSL), we know that every event is more than just a gathering — it’s an experience that deserves protection. From corporate functions and exhibitions to concerts, festivals, and private celebrations, our tailored event security solutions safeguard your guests, property, and reputation.",
      "Our SIA-licensed event security officers combine professionalism with vigilance, ensuring your event runs smoothly, safely, and in full compliance with all regulations. With ESSL managing security, you can focus on hosting an unforgettable event, while we handle every detail of protection and crowd safety.",
    ],
    includes: [
      { title: "Ticket & ID Verification", text: "" },
    ],
    why: [
      "Experienced in managing large-scale and high-profile events",
      "Fully licensed, uniformed, and professional security officers",
      "Trained in first aid, conflict resolution, and emergency response",
      "Supervisors and team leaders available for on-site coordination",
      "Seamless communication with police, venue staff, and local authorities",
      "Flexible deployment — last-minute, short-term, or long-term coverage",
    ],
    faqs: [],
    migrated: true,
    featured: true,
  },
  {
    slug: "facilities-maintenance",
    title: "Facilities Maintenance",
    short: "Reactive and planned maintenance services from certified professionals.",
    image: facilitiesImage.url,
    alt: "Facilities professional checking a commercial building control panel",
    intro: [
      "At European Security Services (London) Ltd (ESSL), we deliver reliable, contract-based facilities maintenance services to businesses across the UK. From offices to warehouses, retail sites to industrial buildings — we ensure your premises remain safe, compliant, and fully operational, supporting both productivity and peace of mind.",
    ],
    includes: [
      { title: "Routine Building Repairs & General Upkeep", text: "" },
      { title: "Reception & Meeting Room Care", text: "" },
      { title: "Washroom Sanitisation & Consumables", text: "" },
      { title: "Window & Glass Cleaning (internal/external)", text: "" },
      { title: "Kitchen & Staff Area Cleaning", text: "" },
      { title: "Rubbish Removal & Recycling", text: "" },
    ],
    why: [
      "Experienced and fully trained maintenance professionals",
      "Preventative care to reduce costly repairs and downtime",
      "24/7 emergency response and support",
      "Tailored maintenance schedules for every business type",
      "Compliance with health, safety, and environmental standards",
    ],
    faqs: [],
    migrated: true,
    featured: true,
  },
  {
    slug: "retail-security",
    title: "Retail Security",
    short: "At ESSL, we understand the fast-paced, high-risk nature of the retail sector.",
    image: retailImage.url,
    alt: "Security professional in a refined retail environment",
    intro: [
      "Retail Security at European Security Services (London) Ltd (ESSL) is designed to protect your store, staff, and customers while creating a safe and welcoming shopping environment. Our SIA-licensed retail security officers are trained not only to deter theft, shoplifting, and anti-social behavior but also to provide customer assistance, ensuring that security blends seamlessly with service.",
      "With a visible presence and proactive approach, our officers safeguard against losses, protect valuable stock, and maintain order — giving you peace of mind and allowing your staff to focus on customer service and sales.",
    ],
    includes: [
      { title: "Shoplifting Prevention", text: "Highly trained officers monitor activity inside the store, preventing theft and reducing stock loss." },
      { title: "Emergency Response", text: "Quick and effective action during incidents, including fire, medical emergencies, or security threats." },
      { title: "Crowd Management", text: "During peak hours or sales events, our officers help control queues and maintain smooth customer flow." },
      { title: "Customer Assistance", text: "Security personnel offer a welcoming presence, assisting customers with directions and queries while maintaining vigilance." },
    ],
    why: [
      "Licensed, experienced, and approachable retail security officers",
      "Strong visual deterrent to shoplifting and anti-social activity",
      "Seamless integration of customer service and security presence",
      "Real-time incident reporting and communication",
      "Flexible coverage for single stores, shopping centers, and retail chains",
      "24/7 support from our operations control team",
    ],
    faqs: [],
    migrated: true,
    featured: true,
  },
  {
    slug: "mobile-patrols",
    title: "Mobile Patrols",
    short: "Consistent patrols, both scheduled and random, ensuring full incident reporting.",
    image: patrolImage.url,
    alt: "Mobile patrol officer walking a commercial estate at dawn",
    intro: [
      "At European Security Services (London) Ltd (ESSL), our Mobile Patrol service provides a strong, visible security presence to deter crime and protect your premises. Operating 24/7, our patrol officers conduct scheduled and random checks across your property, ensuring that every corner is safe and secure. Whether day or night, our patrol units are fully equipped to respond quickly to alarms, suspicious activity, or emergencies, giving you complete peace of mind.",
      "With Mobile Patrols, you benefit from cost-effective security coverage without the expense of a full-time static guard, while still maintaining a flexible and proactive protective presence.",
    ],
    includes: [
      { title: "Regular and random patrols of premises", text: "" },
      { title: "Locking and unlocking services for buildings", text: "" },
      { title: "Perimeter inspections and access point checks", text: "" },
    ],
    why: [
      "Highly trained, SIA-licensed patrol officers",
      "Marked vehicles providing strong visible deterrence",
      "Real-time digital reporting and incident alerts",
      "Flexible patrol schedules tailored to your needs",
      "24/7 support from our central operations team",
      "Cost-effective solution for businesses of all sizes",
    ],
    faqs: [],
    migrated: true,
    featured: true,
  },
];

/**
 * Not shown on the site for now (live esslondon.com pages for these return 404).
 * To bring one back: move it into SERVICES above and add its text.
 */
export const HIDDEN_SERVICES: ServiceItem[] = [
  {
    slug: "key-holding-alarm-response",
    title: "Key Holding & Alarm Response",
    short: "Key holding and alarm response across 58 postcode areas.",
    image: aboutDetailImage.url,
    alt: "Security officer at a commercial entrance",
    intro: draftIntro("Key holding and alarm response", "Key holding and alarm response across 58 postcode areas."),
    includes: [],
    why: [...COMMON_WHY],
    faqs: [],
    migrated: false,
    featured: false,
  },
  {
    slug: "remote-monitoring",
    title: "Remote Monitoring",
    short: "Remote monitoring supported by ESSL's 24/7 control room.",
    image: insightsImage.url,
    alt: "Security control and monitoring",
    intro: draftIntro("Remote monitoring", "Remote monitoring supported by ESSL's 24/7 control room."),
    includes: [],
    why: [...COMMON_WHY],
    faqs: [],
    migrated: false,
    featured: false,
  },
  {
    slug: "dog-handlers",
    title: "Dog Handlers",
    short: "Professional dog handling as part of a complete security plan.",
    image: heroImage.url,
    alt: "Security professional on patrol",
    intro: draftIntro("Dog handling", "Professional dog handling as part of a complete security plan."),
    includes: [],
    why: [...COMMON_WHY],
    faqs: [],
    migrated: false,
    featured: false,
  },
  {
    slug: "close-protection",
    title: "Close Protection",
    short: "Discreet close protection tailored to the people and places you need protected.",
    image: aboutCompanyImage.url,
    alt: "Close protection officer in an urban setting",
    intro: draftIntro("Close protection", "Discreet close protection tailored to the people and places you need protected."),
    includes: [],
    why: [...COMMON_WHY],
    faqs: [],
    migrated: false,
    featured: false,
  },
];

export const serviceBySlug = (slug: string) => SERVICES.find((s) => s.slug === slug);

export type NewsArticle = {
  slug: string;
  title: string;
  date: string;
  excerpt: string;
  /** flat list of blocks: h = sub-heading, p = paragraph, ul = bullet list (term is the bold lead-in) */
  blocks: ArticleBlock[];
  image: string;
  migrated: boolean;
};

export type ArticleBlock =
  | { type: "h"; text: string }
  | { type: "p"; text: string }
  | { type: "ul"; items: { term?: string; text: string }[] };

export const NEWS: NewsArticle[] = [
  {
    slug: "choosing-the-right-security-approach-mobile-patrols-vs-static-approach",
    title: "Choosing the Right Security Approach: Mobile Patrols vs. Static Security",
    date: "2025-08-18",
    excerpt: "How to decide between mobile patrols and a static guarding presence for your site.",
    blocks: [
      { type: "h", text: "Why This Choice Matters" },
      { type: "p", text: "When it comes to securing your property or business, two proven approaches are front and centre: mobile patrols and static security. Each has clear strengths. The right answer depends on your risks, layout, operating hours, and budget—often a blend of both delivers the best coverage." },
      { type: "h", text: "Mobile Patrols: Dynamic Security on the Move" },
      { type: "h", text: "Pros" },
      { type: "ul", items: [
        { term: "Flexibility & Coverage", text: "Rapidly sweep large sites, perimeters, car parks, and multiple entry points." },
        { term: "Deterrence Through Unpredictability", text: "Irregular routes/timings make it hard for offenders to plan." },
        { term: "Swift Response", text: "Mobile units can reach emerging incidents quickly and liaise with emergency services." },
      ] },
      { type: "h", text: "Cons" },
      { type: "ul", items: [
        { term: "Limited On-the-Spot Presence", text: "A patrol might not be at the exact location when something happens." },
        { term: "Operational Costs", text: "Vehicles, fuel, and maintenance add to the overall spend." },
      ] },
      { type: "h", text: "Static Security: Unwavering Vigilance" },
      { type: "h", text: "Pros" },
      { type: "ul", items: [
        { term: "Consistent Presence", text: "Continuous oversight at high-traffic or high-value posts." },
        { term: "Immediate Deterrence", text: "A visible, trained guard discourages hostile intent." },
        { term: "Post-Specific Expertise", text: "Role-tailored training for receptions, loading bays, control rooms, or checkpoints." },
      ] },
      { type: "h", text: "Cons" },
      { type: "ul", items: [
        { term: "Limited Mobility", text: "Incidents outside the post’s zone may see slower initial response." },
        { term: "Predictability", text: "Fixed positions and routines can be observed and tested by criminals." },
      ] },
      { type: "h", text: "Striking the Right Balance" },
      { type: "p", text: "Consider these factors to decide—or to design a smart hybrid:" },
      { type: "h", text: "Property Size & Layout" },
      { type: "ul", items: [
        { text: "Large, complex sites with multiple entrances → Mobile patrols excel." },
        { text: "Smaller sites or single vulnerable points → Static security shines." },
      ] },
      { type: "h", text: "Risk Nature" },
      { type: "ul", items: [
        { text: "Persistent/high-impact threats (e.g., critical assets, cash handling) → Lean static." },
        { text: "Intermittent or dispersed risks → Lean mobile." },
      ] },
      { type: "h", text: "Operating Hours" },
      { type: "ul", items: [
        { text: "Out-of-hours (nights/weekends) → Mobile patrols for lock/unlock, welfare checks, alarm response." },
        { text: "Peak hours → Static guards for access control and customer service." },
      ] },
      { type: "h", text: "Budget & ROI" },
      { type: "p", text: "Balance total cost of ownership with incident history, insurance requirements, and downtime risk." },
      { type: "h", text: "Technology Integration" },
      { type: "p", text: "CCTV, alarms, access control, and remote monitoring amplify both models—use alerts to trigger targeted patrols." },
    ],
    image: patrolImage.url,
    migrated: true,
  },
];
export const articleBySlug = (slug: string) => NEWS.find((n) => n.slug === slug);

export const MAIN_NAV = [
  { label: "Home", to: "/" },
  { label: "About", to: "/about-us" },
  { label: "Services", to: "/services", children: true },
  { label: "People", to: "/people" },
  { label: "Innovation", to: "/innovation" },
  { label: "Coverage", to: "/coverage" },
  { label: "Contact Us", to: "/contact-us" },
] as const;

/** Postcode area code -> place name, from ESS_Coverage_Area.pdf */
export const AREA_NAMES: Record<string, string> = {
  EH: "Edinburgh", G: "Glasgow", DH: "Durham", NE: "Newcastle", DL: "Darlington", HG: "Harrogate", HU: "Hull",
  WF: "Wakefield", LS: "Leeds", YO: "York", BB: "Blackburn", L: "Liverpool", BD: "Bradford", LA: "Lancaster",
  BL: "Bolton", M: "Manchester", CA: "Carlisle", OL: "Oldham", CH: "Chester", PR: "Preston", CW: "Crewe",
  SK: "Stockport", FY: "Blackpool", WA: "Warrington", HD: "Huddersfield", WN: "Wigan", HX: "Halifax",
  DN: "Doncaster", S: "Sheffield", LE: "Leicester", PE: "Peterborough", B: "Birmingham", ST: "Stoke on Trent",
  CV: "Coventry", TF: "Telford", DY: "Dudley", WR: "Worcester", HR: "Hereford", WS: "Walsall", NN: "Northampton",
  WV: "Wolverhampton", BH: "Bournemouth", BS: "Bristol", GL: "Gloucester", AL: "St. Albans", OX: "Oxford",
  BN: "Brighton", PO: "Portsmouth", CM: "Chelmsford", RG: "Reading", RH: "Redhill", GU: "Guildford",
  SG: "Stevenage", HP: "Hemel Hempstead", SL: "Slough", LU: "Luton", MK: "Milton Keynes", BR: "Bromley",
  NW: "London NW", CR: "Croydon", RM: "Romford", DA: "Dartford", SE: "London SE", E: "London E", SM: "Sutton",
  EC: "London EC", SW: "London SW", EN: "Enfield", TW: "Twickenham", HA: "Harrow", UB: "Southall", IG: "Ilford",
  W: "London W", KT: "Kingston upon Thames", WC: "London WC", N: "London N", WD: "Watford",
};

/** Flip to false before launch to hide the "content is being migrated" badges. */
export const SHOW_DRAFT_NOTES = true;
