const LABELS: Record<string, string> = {
  new: "New",
  in_progress: "In progress",
  contacted: "Contacted",
  completed: "Completed",
  draft: "Draft",
  published: "Published",
  active: "Active",
  disabled: "Disabled",
};

export function StatusBadge({ status }: { status: string }) {
  return <span className={`adm-badge adm-badge-${status}`}>{LABELS[status] ?? status}</span>;
}
