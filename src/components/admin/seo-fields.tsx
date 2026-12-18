import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Field } from "./field";

const TITLE_MAX = 60;
const DESCRIPTION_MAX = 160;

const clip = (text: string, max: number) =>
  text.length > max ? `${text.slice(0, max - 1)}…` : text;

function counter(length: number, max: number) {
  return `${length}/${max} characters${length > max ? " (too long, search engines may cut it off)" : ""}`;
}

export function SeoFields({
  title,
  description,
  onTitleChange,
  onDescriptionChange,
  slugPreview,
}: {
  title: string;
  description: string;
  onTitleChange(v: string): void;
  onDescriptionChange(v: string): void;
  slugPreview?: string | undefined;
}) {
  return (
    <div className="grid gap-4">
      <Field label="SEO title" hint={counter(title.length, TITLE_MAX)}>
        <Input value={title} onChange={(e) => onTitleChange(e.target.value)} />
      </Field>
      <Field label="SEO description" hint={counter(description.length, DESCRIPTION_MAX)}>
        <Textarea
          rows={3}
          value={description}
          onChange={(e) => onDescriptionChange(e.target.value)}
        />
      </Field>
      <div className="adm-card adm-serp" aria-label="Search result preview">
        <span className="adm-serp-url">
          esslondon.co.uk/{(slugPreview ?? "").replace(/^\//, "")}
        </span>
        <span className="adm-serp-title">{clip(title || "Page title", TITLE_MAX)}</span>
        <span className="text-sm text-muted-foreground">
          {clip(description || "The page description appears here.", DESCRIPTION_MAX)}
        </span>
      </div>
    </div>
  );
}
