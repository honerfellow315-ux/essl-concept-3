import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import {
  Outlet,
  Link,
  createRootRouteWithContext,
  useRouter,
  HeadContent,
  Scripts,
  type ErrorComponentProps,
} from "@tanstack/react-router";
import { useEffect, useMemo, type ReactNode } from "react";

import { SiteLayout } from "../components/site-layout";
import { applyCmsContent, getCmsJson, parseCms } from "../lib/cms/public-content";

import appCss from "../styles.css?url";

function NotFoundComponent() {
  return (
    <SiteLayout>
      <section className="section page-section" style={{ minHeight: "70vh", display: "grid", alignItems: "center" }}>
        <div className="shell" style={{ textAlign: "center", paddingTop: "120px" }}>
          <p style={{ letterSpacing: "0.2em", textTransform: "uppercase", color: "#21c7e9", fontSize: "0.8rem" }}>Error 404</p>
          <h1 style={{ fontSize: "clamp(2.4rem, 7vw, 4.5rem)", margin: "12px 0" }}>This page is off patrol.</h1>
          <p style={{ maxWidth: "46ch", margin: "0 auto 28px", opacity: 0.8, lineHeight: 1.7 }}>
            The page you are looking for does not exist or has moved. Let&rsquo;s get you back to somewhere safe.
          </p>
          <div style={{ display: "flex", gap: "12px", justifyContent: "center", flexWrap: "wrap" }}>
            <Link className="button button-primary" to="/">Back to home</Link>
            <Link className="button button-glass" to="/contact-us">Contact us</Link>
          </div>
        </div>
      </section>
    </SiteLayout>
  );
}

function ErrorComponent({ error, reset }: ErrorComponentProps) {
  console.error(error);
  const router = useRouter();

  return (
    <div className="flex min-h-screen items-center justify-center bg-background px-4">
      <div className="max-w-md text-center">
        <h1 className="text-xl font-semibold tracking-tight text-foreground">
          This page didn't load
        </h1>
        <p className="mt-2 text-sm text-muted-foreground">
          Something went wrong on our end. You can try refreshing or head back home.
        </p>
        <div className="mt-6 flex flex-wrap justify-center gap-2">
          <button
            onClick={() => {
              router.invalidate();
              reset();
            }}
            className="inline-flex items-center justify-center rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground transition-colors hover:bg-primary/90"
          >
            Try again
          </button>
          <a
            href="/"
            className="inline-flex items-center justify-center rounded-md border border-input bg-background px-4 py-2 text-sm font-medium text-foreground transition-colors hover:bg-accent"
          >
            Go home
          </a>
        </div>
      </div>
    </div>
  );
}

export const Route = createRootRouteWithContext<{ queryClient: QueryClient }>()({
  // Runs before any child loader, so pages already see the CMS content. Falls back to built-in content.
  beforeLoad: async ({ location }) => {
    if (location.pathname.startsWith("/admin")) return { cmsJson: null as string | null };
    const cmsJson = await getCmsJson();
    applyCmsContent(parseCms(cmsJson));
    return { cmsJson };
  },
  head: () => ({
    // Replace these placeholders with the app's name and description when first building the app.
    // Each content route, / included, must still set its own head(). Never add og:image or
    // twitter:image here: every page without its own would inherit the root's preview image.
    meta: [
      { charSet: "utf-8" },
      { name: "viewport", content: "width=device-width, initial-scale=1" },
      { title: "ESSL Atelier — Professional Security, Considered." },
      {
        name: "description",
        content: "Professional protection for businesses, properties and people across the UK.",
      },
      { name: "author", content: "European Security Services (London) Limited" },
      { name: "theme-color", content: "#001639" },
      { property: "og:title", content: "ESSL Atelier — Professional Security, Considered." },
      {
        property: "og:description",
        content: "Professional protection for businesses, properties and people across the UK.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
          ],
    links: [
      { rel: "preconnect", href: "https://fonts.googleapis.com" },
      {
        rel: "preconnect",
        href: "https://fonts.gstatic.com",
        crossOrigin: "anonymous",
      },
      {
        rel: "stylesheet",
        href: "https://fonts.googleapis.com/css2?family=Inter:wght@300;400;500;600;700&family=Sora:wght@300;400;500;600;700;800&display=swap",
      },
      {
        rel: "stylesheet",
        href: appCss,
      },
      { rel: "icon", href: "/favicon.ico", sizes: "any" },
      { rel: "icon", href: "/favicon-16x16.png", type: "image/png", sizes: "16x16" },
      { rel: "icon", href: "/favicon-32x32.png", type: "image/png", sizes: "32x32" },
      { rel: "icon", href: "/favicon-48x48.png", type: "image/png", sizes: "48x48" },
      { rel: "icon", href: "/favicon-192x192.png", type: "image/png", sizes: "192x192" },
      { rel: "apple-touch-icon", href: "/apple-touch-icon.png" },
      { rel: "manifest", href: "/site.webmanifest" },
    ],
  }),
  shellComponent: RootShell,
  component: RootComponent,
  notFoundComponent: NotFoundComponent,
  errorComponent: ErrorComponent,
});

function RootShell({ children }: { children: ReactNode }) {
  return (
    <html lang="en">
      <head>
        <HeadContent />
      </head>
      <body>
        {children}
        <Scripts />
      </body>
    </html>
  );
}

function RootComponent() {
  const { queryClient, cmsJson } = Route.useRouteContext();
  const cms = useMemo(() => parseCms(cmsJson), [cmsJson]);
  // Same data as the server used, applied again so the browser renders exactly what the server sent.
  applyCmsContent(cms);
  const ga4 = String(((cms?.settings["analytics"] ?? {}) as Record<string, unknown>)["ga4_measurement_id"] ?? "").trim();
  useEffect(() => {
    if (!/^G-[A-Z0-9]{4,}$/.test(ga4) || document.getElementById("ga4-script")) return;
    const tag = document.createElement("script");
    tag.id = "ga4-script";
    tag.async = true;
    tag.src = `https://www.googletagmanager.com/gtag/js?id=${ga4}`;
    document.head.appendChild(tag);
    const w = window as unknown as { dataLayer?: unknown[] };
    w.dataLayer = w.dataLayer || [];
    const gtag = (...args: unknown[]) => { w.dataLayer!.push(args); };
    gtag("js", new Date());
    gtag("config", ga4);
  }, [ga4]);

  return (
    <QueryClientProvider client={queryClient}>
      {/* Required: nested routes render here. Removing <Outlet /> breaks all child routes. */}
      <Outlet />
    </QueryClientProvider>
  );
}
