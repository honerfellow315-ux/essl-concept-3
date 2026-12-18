import { createStart, createCsrfMiddleware, createMiddleware } from "@tanstack/react-start";

import { renderErrorPage } from "./lib/error-page";

const errorMiddleware = createMiddleware().server(async ({ next }) => {
  try {
    return await next();
  } catch (error) {
    if (error != null && typeof error === "object" && "statusCode" in error) {
      throw error;
    }
    console.error(error);
    return new Response(renderErrorPage(), {
      status: 500,
      headers: { "content-type": "text/html; charset=utf-8" },
    });
  }
});

// Redirects managed in the admin panel (Website > Redirects). Only plain page requests are checked.
const redirectMiddleware = createMiddleware().server(async ({ request, next }) => {
  if (request.method === "GET") {
    const url = new URL(request.url);
    const path = url.pathname;
    if (!path.startsWith("/_") && !path.startsWith("/admin") && !path.startsWith("/api") && !/\.[a-z0-9]{2,5}$/i.test(path)) {
      const { resolveRedirect } = await import("./lib/cms/seo-utils");
      const hit = await resolveRedirect(path);
      if (hit) {
        const target = hit.to.startsWith("http") ? hit.to : `${url.origin}${hit.to}`;
        return new Response(null, { status: hit.status, headers: { location: target } });
      }
    }
  }
  return next();
});

// Start installs this automatically when src/start.ts is absent; defining the
// file opts out, so re-add it explicitly to keep server functions protected
// from cross-site requests.
const csrfMiddleware = createCsrfMiddleware({
  filter: (ctx) => ctx.handlerType === "serverFn",
});

// requestMiddleware runs on every request; functionMiddleware only on server functions, where
// client sendContext is unvalidated input. Append to these arrays, never replace them.
export const startInstance = createStart(() => ({
  requestMiddleware: [errorMiddleware, redirectMiddleware, csrfMiddleware],
}));
