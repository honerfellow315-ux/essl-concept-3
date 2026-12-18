import { Plus, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { MoveButtons, moveItem } from "./sortable-list";

export function StringListEditor({
  label,
  value,
  onChange,
}: {
  label: string;
  value: string[];
  onChange(v: string[]): void;
}) {
  return (
    <fieldset className="adm-field">
      <legend className="mb-2 text-sm font-medium">{label}</legend>
      {value.map((text, i) => (
        <div key={i} className="adm-row">
          <Textarea
            rows={2}
            className="flex-1"
            aria-label={`${label} ${i + 1}`}
            value={text}
            onChange={(e) => onChange(value.map((v, j) => (j === i ? e.target.value : v)))}
          />
          <MoveButtons
            index={i}
            count={value.length}
            onMove={(to) => onChange(moveItem(value, i, to))}
          />
          <Button
            type="button"
            variant="ghost"
            size="icon"
            aria-label={`Remove item ${i + 1}`}
            onClick={() => onChange(value.filter((_, j) => j !== i))}
          >
            <Trash2 />
          </Button>
        </div>
      ))}
      <Button
        type="button"
        variant="outline"
        size="sm"
        className="justify-self-start"
        onClick={() => onChange([...value, ""])}
      >
        <Plus /> Add item
      </Button>
    </fieldset>
  );
}
