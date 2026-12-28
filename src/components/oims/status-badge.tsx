import { cn } from "@/lib/utils";

const STYLES: Record<string, string> = {
  // stock
  "In Stock": "bg-success/10 text-success border-success/20",
  "Low Stock": "bg-warning/15 text-warning border-warning/30",
  Critical: "bg-destructive/10 text-destructive border-destructive/20",
  "Out of Stock": "bg-destructive text-destructive-foreground border-destructive",
  // issue
  Issued: "bg-info/10 text-info border-info/20",
  "Partially Returned": "bg-warning/15 text-warning border-warning/30",
  Returned: "bg-success/10 text-success border-success/20",
  Overdue: "bg-destructive/10 text-destructive border-destructive/20",
  // maintenance
  Pending: "bg-warning/15 text-warning border-warning/30",
  "Under Repair": "bg-info/10 text-info border-info/20",
  Repaired: "bg-success/10 text-success border-success/20",
  Unrepairable: "bg-destructive/10 text-destructive border-destructive/20",
  // people & types
  Active: "bg-success/10 text-success border-success/20",
  Inactive: "bg-muted text-muted-foreground border-border",
  "Fixed Asset": "bg-primary/5 text-primary border-primary/15",
  Consumable: "bg-muted text-muted-foreground border-border",
  Administrator: "bg-primary text-primary-foreground border-primary",
  "Inventory Officer": "bg-info/10 text-info border-info/20",
  Employee: "bg-muted text-muted-foreground border-border",
};

export function StatusBadge({ status, className }: { status: string; className?: string }) {
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 whitespace-nowrap rounded-md border px-2.5 py-1 text-xs font-medium",
        STYLES[status] ?? "bg-muted text-muted-foreground border-border",
        className,
      )}
    >
      <span className="size-1.5 rounded-full bg-current" />
      {status}
    </span>
  );
}
