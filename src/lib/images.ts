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

export const orbitSymbol = img("essl-orbit-symbol.png");
export const logoLight = img("essl-logo-light.png");
export const logoColour = img("essl-logo-colour.png");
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
