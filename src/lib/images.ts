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
