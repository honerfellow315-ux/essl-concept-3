import type { ReactNode } from "react";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { cn } from "@/lib/utils";

type Column<T> = {
  key: string;
  header: string;
  render?: (row: T) => ReactNode;
  className?: string;
};

const INTERACTIVE =
  "a,button,input,select,textarea,label,[role=checkbox],[role=combobox],[role=switch]";

function rowKey(row: unknown, index: number): string {
  const r = row as { id?: string; slug?: string; key?: string };
  return r.id ?? r.slug ?? r.key ?? String(index);
}

function cellValue(row: unknown, key: string): ReactNode {
  const value = (row as Record<string, unknown>)[key];
  return value === null || value === undefined ? "" : String(value);
}

export function DataTable<T>({
  columns,
  rows,
  loading,
  emptyTitle = "Nothing here yet",
  emptyText,
  onRowClick,
}: {
  columns: Column<T>[];
  rows: T[];
  loading?: boolean | undefined;
  emptyTitle?: string | undefined;
  emptyText?: string | undefined;
  onRowClick?: ((row: T) => void) | undefined;
}) {
  if (!loading && rows.length === 0) {
    return (
      <div className="adm-card adm-empty">
        <p className="font-medium">{emptyTitle}</p>
        {emptyText && <p className="text-sm text-muted-foreground">{emptyText}</p>}
      </div>
    );
  }
  return (
    <div className="adm-card adm-table-wrap" aria-busy={loading}>
      <Table>
        <TableHeader>
          <TableRow>
            {columns.map((c) => (
              <TableHead key={c.key} className={c.className}>
                {c.header}
              </TableHead>
            ))}
          </TableRow>
        </TableHeader>
        <TableBody>
          {loading
            ? Array.from({ length: 5 }, (_, i) => (
                <TableRow key={i}>
                  {columns.map((c) => (
                    <TableCell key={c.key}>
                      <Skeleton className="h-5 w-full" />
                    </TableCell>
                  ))}
                </TableRow>
              ))
            : rows.map((row, i) => (
                <TableRow
                  key={rowKey(row, i)}
                  className={cn(onRowClick && "cursor-pointer")}
                  tabIndex={onRowClick ? 0 : undefined}
                  onClick={(e) => {
                    const target = e.target as HTMLElement;
                    // Ignore controls inside the row and events bubbling from portals.
                    if (!e.currentTarget.contains(target) || target.closest(INTERACTIVE)) return;
                    onRowClick?.(row);
                  }}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" && e.target === e.currentTarget) onRowClick?.(row);
                  }}
                >
                  {columns.map((c) => (
                    <TableCell key={c.key} className={c.className}>
                      {c.render ? c.render(row) : cellValue(row, c.key)}
                    </TableCell>
                  ))}
                </TableRow>
              ))}
        </TableBody>
      </Table>
    </div>
  );
}
