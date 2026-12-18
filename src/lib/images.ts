// All imagery lives in /public/images so the site is fully self-contained and
// deploys anywhere (Vercel, Netlify, static hosting). Replace the photo files
// in public/images with final photography using the SAME filenames.
const img = (file: string) => ({ url: `/images/${file}` });

export const heroImage = img("hero-security.jpg");
export const constructionImage = img("service-construction.jpg");
export const eventsImage = img("service-events.jpg");
export const facilitiesImage = img("service-facilities.jpg");
export const retailImage = img("service-retail.jpg");
export const doorsImage = img("service-door-supervision.jpg");
export const patrolImage = img("service-mobile-patrol.jpg");

// Official ESSL brand assets (client-approved originals) live in /public/images/brand
const brand = (file: string) => ({ url: `/images/brand/${file}` });
export const orbitSymbol = brand("essl-emblem.png"); // emblem only, transparent
export const logoColour = brand("essl-logo-colour.png"); // horizontal lockup, for light backgrounds
export const logoRegistered = brand("essl-logo-registered.png"); // horizontal lockup with (R) mark
export const logoWhite = brand("essl-logo-white.png"); // one-colour white, for dark backgrounds
export const logoBlack = brand("essl-logo-black.png"); // one-colour black
export const anniversaryEmblem = brand("essl-24-years-emblem.png"); // 24 Years emblem (used in the next step)
export const mannedGuardingImage = img("service-manned-guarding.jpg");
export const residentialImage = img("industry-residential.jpg");
export const aboutCompanyImage = img("about-company.jpg");
export const aboutDetailImage = img("about-detail.jpg");
export const insightsImage = img("insights-patrol.jpg");
export const commercialImage = img("industry-commercial.jpg");
export const ctaImage = img("cta-london.jpg");
export const industryCommercialImage = img("industry-1-commercial.jpg");
export const industryConstructionImage = img("industry-2-construction.jpg");
export const industryEventsImage = img("industry-3-events.jpg");
export const industryRetailImage = img("industry-4-retail.jpg");
export const industryResidentialImage = img("industry-residential.jpg");
export const industryHospitalityImage = img("industry-6-hospitality.jpg");
export const aboutTeamImage = img("csr-workplace.jpg");

export const founderImage = img("founder-michael-andreou.jpg");
