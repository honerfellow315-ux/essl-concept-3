import { useId, useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { MediaPickerDialog } from "@/components/admin/media-picker-dialog";

export function ImageField({
  label,
  value,
  onChange,
  alt,
  onAltChange,
}: {
  label: string;
  value: string;
  onChange(url: string): void;
  alt?: string | undefined;
  onAltChange?: ((v: string) => void) | undefined;
}) {
  const id = useId();
  const [open, setOpen] = useState(false);
  return (
    <div className="adm-field">
      <Label htmlFor={id}>{label}</Label>
      {value && <img src={value} alt={alt ?? ""} className="adm-preview" />}
      <div className="flex flex-wrap gap-2">
        <Button type="button" variant="outline" onClick={() => setOpen(true)}>
          Choose from library
        </Button>
        {value && (
          <Button type="button" variant="ghost" onClick={() => onChange("")}>
            Remove
          </Button>
        )}
      </div>
      <Input
        id={id}
        value={value}
        placeholder="Or paste an image URL"
        onChange={(e) => onChange(e.target.value)}
      />
      {onAltChange && (
        <Input
          aria-label={`${label} alt text`}
          value={alt ?? ""}
          placeholder="Alt text: describe the image"
          onChange={(e) => onAltChange(e.target.value)}
        />
      )}
      <MediaPickerDialog
        open={open}
        onOpenChange={setOpen}
        onSelect={(item) => {
          onChange(item.url);
          onAltChange?.(item.alt ?? "");
          setOpen(false);
        }}
      />
    </div>
  );
}
