import { Plus, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import type { ArticleBlock } from "@/lib/cms/types";
import { MoveButtons, moveItem } from "./sortable-list";

type ListBlock = Extract<ArticleBlock, { type: "ul" }>;
type Item = ListBlock["items"][number];

const NAMES = { h: "Heading", p: "Paragraph", ul: "List" } as const;

function toItem(term: string, text: string): Item {
  return term ? { term, text } : { text };
}

function ListItems({ block, onChange }: { block: ListBlock; onChange(b: ListBlock): void }) {
  const set = (items: Item[]) => onChange({ type: "ul", items });
  return (
    <div className="grid gap-2">
      {block.items.map((item, i) => {
        const update = (next: Item) => set(block.items.map((v, j) => (j === i ? next : v)));
        return (
          <div key={i} className="adm-row">
            <div className="grid flex-1 gap-2 sm:grid-cols-[1fr_2fr]">
              <Input
                aria-label={`Bold term ${i + 1}`}
                placeholder="Bold term (optional)"
                value={item.term ?? ""}
                onChange={(e) => update(toItem(e.target.value, item.text))}
              />
              <Input
                aria-label={`List item ${i + 1}`}
                placeholder="Item text"
                value={item.text}
                onChange={(e) => update(toItem(item.term ?? "", e.target.value))}
              />
            </div>
            <MoveButtons
              index={i}
              count={block.items.length}
              onMove={(to) => set(moveItem(block.items, i, to))}
            />
            <Button
              type="button"
              variant="ghost"
              size="icon"
              aria-label={`Remove list item ${i + 1}`}
              onClick={() => set(block.items.filter((_, j) => j !== i))}
            >
              <Trash2 />
            </Button>
          </div>
        );
      })}
      <Button
        type="button"
        variant="ghost"
        size="sm"
        className="justify-self-start"
        onClick={() => set([...block.items, { text: "" }])}
      >
        <Plus /> Add list item
      </Button>
    </div>
  );
}

export function BlocksEditor({
  value,
  onChange,
}: {
  value: ArticleBlock[];
  onChange(v: ArticleBlock[]): void;
}) {
  const update = (index: number, block: ArticleBlock) =>
    onChange(value.map((b, i) => (i === index ? block : b)));
  const add = (type: ArticleBlock["type"]) =>
    onChange([...value, type === "ul" ? { type, items: [{ text: "" }] } : { type, text: "" }]);

  return (
    <div className="grid gap-3">
      {value.map((block, i) => (
        <div key={i} className="adm-card grid gap-2">
          <div className="flex items-center justify-between gap-2">
            <span className="text-sm font-medium">{NAMES[block.type]}</span>
            <div className="flex gap-1">
              <MoveButtons
                index={i}
                count={value.length}
                onMove={(to) => onChange(moveItem(value, i, to))}
              />
              <Button
                type="button"
                variant="ghost"
                size="icon"
                aria-label={`Remove ${NAMES[block.type]}`}
                onClick={() => onChange(value.filter((_, j) => j !== i))}
              >
                <Trash2 />
              </Button>
            </div>
          </div>
          {block.type === "h" && (
            <Input
              aria-label="Heading text"
              value={block.text}
              onChange={(e) => update(i, { type: "h", text: e.target.value })}
            />
          )}
          {block.type === "p" && (
            <Textarea
              aria-label="Paragraph text"
              rows={4}
              value={block.text}
              onChange={(e) => update(i, { type: "p", text: e.target.value })}
            />
          )}
          {block.type === "ul" && <ListItems block={block} onChange={(b) => update(i, b)} />}
        </div>
      ))}
      <div className="flex flex-wrap gap-2">
        {(["h", "p", "ul"] as const).map((type) => (
          <Button key={type} type="button" variant="outline" size="sm" onClick={() => add(type)}>
            <Plus /> {NAMES[type]}
          </Button>
        ))}
      </div>
    </div>
  );
}
