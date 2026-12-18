export type Role = "super_admin" | "editor";
export type ServiceKey = "manned_guarding" | "stewards" | "key_holding";
export type EnquiryStatus = "new" | "in_progress" | "contacted" | "completed";
export type EnquiryKind = "contact" | "quote";
export type FaqScope = "global" | "service";
export type PostStatus = "draft" | "published";

export type ArticleBlock =
  | { type: "h"; text: string }
  | { type: "p"; text: string }
  | { type: "ul"; items: { term?: string; text: string }[] };

export interface ServiceIncludeItem {
  title: string;
  text: string;
}

interface Timestamps {
  created_at: string;
}

interface MutableTimestamps extends Timestamps {
  updated_at: string | null;
}

export interface ProfileRow extends MutableTimestamps {
  id: string;
  email: string | null;
  full_name: string | null;
  role: Role;
  is_active: boolean;
}

export interface SiteSettingRow extends MutableTimestamps {
  key: string;
  value: unknown;
  updated_by: string | null;
}

export interface PageRow extends MutableTimestamps {
  slug: string;
  title: string;
  content: Record<string, unknown>;
  seo_title: string | null;
  seo_description: string | null;
  og_image: string | null;
  updated_by: string | null;
}

export interface ServiceRow extends MutableTimestamps {
  id: string;
  slug: string;
  title: string;
  short: string | null;
  image: string | null;
  alt: string | null;
  intro: string[];
  includes: ServiceIncludeItem[];
  why: string[];
  featured: boolean;
  sort_order: number;
  published: boolean;
  seo_title: string | null;
  seo_description: string | null;
}

export interface FaqRow extends MutableTimestamps {
  id: string;
  scope: FaqScope;
  service_id: string | null;
  question: string;
  answer: string;
  sort_order: number;
  published: boolean;
}

export interface PersonRow extends MutableTimestamps {
  id: string;
  name: string;
  role: string | null;
  bio: string | null;
  photo_url: string | null;
  sort_order: number;
  published: boolean;
}

export interface CsrItemRow extends MutableTimestamps {
  id: string;
  title: string;
  body: string | null;
  image_url: string | null;
  category: string | null;
  sort_order: number;
  published: boolean;
}

export interface AccreditationRow extends MutableTimestamps {
  id: string;
  name: string;
  logo_url: string | null;
  href: string | null;
  sort_order: number;
  published: boolean;
}

export interface NewsPostRow extends MutableTimestamps {
  id: string;
  slug: string;
  title: string;
  excerpt: string | null;
  blocks: ArticleBlock[];
  image_url: string | null;
  status: PostStatus;
  published_at: string | null;
  seo_title: string | null;
  seo_description: string | null;
  author_id: string | null;
}

export interface MediaRow extends Timestamps {
  id: string;
  bucket: string;
  path: string;
  url: string;
  name: string | null;
  alt: string | null;
  mime: string | null;
  size_bytes: number | null;
  width: number | null;
  height: number | null;
  uploaded_by: string | null;
}

export interface EnquiryRow extends MutableTimestamps {
  id: string;
  kind: EnquiryKind;
  name: string;
  email: string;
  phone: string | null;
  company: string | null;
  service: string | null;
  message: string | null;
  extra: Record<string, unknown> | null;
  source_page: string | null;
  status: EnquiryStatus;
  assigned_to: string | null;
}

export interface EnquiryNoteRow extends Timestamps {
  id: string;
  enquiry_id: string;
  author_id: string | null;
  author_email: string | null;
  note: string;
}

/** Composite primary key (service, area_code): there is no `id` column. */
export interface CoverageAreaRow extends MutableTimestamps {
  service: ServiceKey;
  area_code: string;
  enabled: boolean;
}

export interface RedirectRow extends MutableTimestamps {
  id: string;
  from_path: string;
  to_path: string;
  status_code: number;
  enabled: boolean;
}

export interface ActivityLogRow extends Timestamps {
  id: string;
  actor_id: string | null;
  actor_email: string | null;
  action: string;
  entity: string;
  entity_id: string | null;
  summary: string | null;
  meta: Record<string, unknown> | null;
}
