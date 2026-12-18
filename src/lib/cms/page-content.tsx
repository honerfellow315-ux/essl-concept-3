import type { AnchorHTMLAttributes, ReactNode } from "react";
import { Link } from "@tanstack/react-router";

import { CMS_PAGES, YEARS_OF_EXPERIENCE } from "../site-data";
import { getPageSchema, mergeContent } from "./page-content-schemas";

/**
 * Editable page content for the public website.
 *
 * Every page in the admin panel (Content > Pages) is stored in `pages.content`. The public routes call
 * `getPage(slug)` to get the saved content merged over the built-in defaults, so a missing page row or a
 * missing field always falls back to the original text and images.
 */

// eslint-disable-next-line @typescript-eslint/no-explicit-any
export type PageData = Record<string, any>;

function fillYears<T>(value: T): T {
  if (typeof value === "string") {
    return value.replace(/\{years\}/g, String(YEARS_OF_EXPERIENCE)) as unknown as T;
  }
  if (Array.isArray(value)) return value.map((v) => fillYears(v)) as unknown as T;
  if (value && typeof value === "object") {
    return Object.fromEntries(
      Object.entries(value as Record<string, unknown>).map(([k, v]) => [k, fillYears(v)]),
    ) as T;
  }
  return value;
}

/** Saved content for a page merged over the built-in defaults. `{years}` becomes the years of experience. */
export function getPage(slug: string): PageData {
  const def = getPageSchema(slug);
  return fillYears(mergeContent(def?.defaults ?? {}, CMS_PAGES[slug])) as PageData;
}

/** String value, or the fallback when empty or not a string. */
export function txt(value: unknown, fallback = ""): string {
  return typeof value === "string" && value.trim() ? value : fallback;
}

/** Non-empty strings of a list value. */
export function strList(value: unknown): string[] {
  return Array.isArray(value) ? value.map(String).filter((s) => s.trim()) : [];
}

/** Array value (empty when it is not an array). */
export function items<T = PageData>(value: unknown): T[] {
  return Array.isArray(value) ? (value as T[]) : [];
}

/** Heading with an optional highlighted ending. Also accepts older content that wrapped the highlight in <em>. */
export function emTitle(title: unknown, titleEm?: unknown): ReactNode {
  const t = typeof title === "string" ? title : "";
  const e = typeof titleEm === "string" ? titleEm.trim() : "";
  const legacy = /^([\s\S]*?)<em>([\s\S]*?)<\/em>([\s\S]*)$/i.exec(t);
  if (legacy) {
    return (
      <>
        {legacy[1]}
        <em>{legacy[2]}</em>
        {legacy[3]}
      </>
    );
  }
  return e ? (
    <>
      {t} <em>{e}</em>
    </>
  ) : (
    t
  );
}

/** Same as `emTitle` but puts the highlighted ending on its own line (used for large section headings). */
export function emTitleBreak(title: unknown, titleEm?: unknown): ReactNode {
  const e = typeof titleEm === "string" ? titleEm.trim() : "";
  if (!e) return emTitle(title, titleEm);
  return (
    <>
      {typeof title === "string" ? title : ""}
      <br />
      <em>{e}</em>
    </>
  );
}

/** Link that works for site paths (client-side navigation) and for external, tel: and mailto: addresses. */
export function CmsLink({
  href,
  className,
  children,
  ...rest
}: {
  href: string;
  className?: string;
  children: ReactNode;
} & Omit<AnchorHTMLAttributes<HTMLAnchorElement>, "href">) {
  if (href.startsWith("/") && !href.startsWith("//")) {
    return (
      <Link to={href as never} className={className}>
        {children}
      </Link>
    );
  }
  const external = /^https?:\/\//i.test(href);
  return (
    <a
      href={href}
      className={className}
      {...(external ? { target: "_blank", rel: "noreferrer" } : {})}
      {...rest}
    >
      {children}
    </a>
  );
}
