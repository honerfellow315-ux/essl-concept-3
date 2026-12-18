import { cloneElement, isValidElement, useId, type ReactElement, type ReactNode } from "react";
import { Label } from "@/components/ui/label";

type ControlProps = { id?: string; "aria-describedby"?: string; "aria-invalid"?: boolean };

export function Field({
  label,
  hint,
  error,
  children,
}: {
  label: string;
  hint?: string | undefined;
  error?: string | undefined;
  children: ReactNode;
}) {
  const generated = useId();
  const child = isValidElement(children) ? (children as ReactElement<ControlProps>) : null;
  const id = child?.props.id ?? generated;
  const noteId = `${id}-note`;
  return (
    <div className="adm-field">
      <Label htmlFor={id}>{label}</Label>
      {child
        ? cloneElement(child, {
            id,
            ...(hint || error ? { "aria-describedby": noteId } : {}),
            ...(error ? { "aria-invalid": true } : {}),
          })
        : children}
      {(error || hint) && (
        <p
          id={noteId}
          role={error ? "alert" : undefined}
          className={error ? "text-sm text-destructive" : "text-sm text-muted-foreground"}
        >
          {error || hint}
        </p>
      )}
    </div>
  );
}
