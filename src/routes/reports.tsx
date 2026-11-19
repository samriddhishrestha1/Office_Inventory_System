import { useMemo, useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { FileBarChart, FileDown, FileSpreadsheet, FileText, Printer } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { EmptyState, PageHeader } from "@/components/oims/page";
import { StatusBadge } from "@/components/oims/status-badge";
import { SearchBox } from "@/components/oims/table-tools";
import { byId, useAppState, useCurrentUser } from "@/lib/inventory";
import { REPORTS, buildReport, type ReportKey } from "@/lib/reports";
import { exportCsv, exportExcel, exportPdf } from "@/lib/export";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/reports")({
  head: () => ({
    meta: [
      { title: "Reports — Office Inventory Management System" },
      { name: "description", content: "Inventory, issue, return, stock and maintenance reports." },
      { property: "og:title", content: "Reports — Office Inventory Management System" },
      { property: "og:description", content: "Inventory, issue, return, stock and maintenance reports." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: Page,
});

const BADGE_COLUMNS = new Set(["Status", "Type"]);
const NUMERIC = /^(Available|Issued|Under Repair|Min Stock|Unit Price|Stock Value|Qty Out|Qty Returned|Current Qty|Suggested Reorder|Items|Units Available|Units Issued|Low Stock Items|Active Issues|Units Held|Overdue|Total Issues|Repair Cost)$/;
const MONEY = new Set(["Unit Price", "Stock Value", "Repair Cost"]);

function Page() {
  const s = useAppState();
  const user = useCurrentUser();
  const [key, setKey] = useState<ReportKey>("inventory");
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [categoryId, setCategoryId] = useState("all");
  const [departmentId, setDepartmentId] = useState("all");
  const [search, setSearch] = useState("");
  const [busy, setBusy] = useState(false);

  const def = REPORTS.find((r) => r.key === key)!;
  const has = (f: "date" | "category" | "department") => def.filters.includes(f);
  const filters = {
    from: has("date") ? from || undefined : undefined,
    to: has("date") ? to || undefined : undefined,
    categoryId: has("category") && categoryId !== "all" ? categoryId : undefined,
    departmentId: has("department") && departmentId !== "all" ? departmentId : undefined,
    search,
  };
  const result = useMemo(() => buildReport(s, key, filters), [s, key, filters.from, filters.to, filters.categoryId, filters.departmentId, search]); // eslint-disable-line react-hooks/exhaustive-deps

  const filterText = [
    filters.from || filters.to ? `${def.dateLabel}: ${filters.from ?? "start"} → ${filters.to ?? "today"}` : "",
    filters.categoryId ? `Category: ${byId(s.categories, filters.categoryId)?.name}` : "",
    filters.departmentId ? `Department: ${byId(s.departments, filters.departmentId)?.name}` : "",
    search ? `Search: “${search}”` : "",
  ]
    .filter(Boolean)
    .join(" · ");
  const generated = new Date().toLocaleString();
  const fileBase = `${def.title.toLowerCase().replace(/[^a-z0-9]+/g, "-")}-${new Date().toISOString().slice(0, 10)}`;
  const invalidRange = !!from && !!to && from > to;

  async function pdf() {
    setBusy(true);
    try {
      await exportPdf(fileBase, `${s.orgName} — ${def.title}`, `Generated ${generated} by ${user?.name ?? ""}${filterText ? ` · ${filterText}` : ""}`, result.rows, result.columns);
      toast.success("PDF downloaded");
    } catch {
      toast.error("Couldn't create the PDF. Try Print → Save as PDF instead.");
    } finally {
      setBusy(false);
    }
  }

  const fmt = (col: string, v: unknown) => (MONEY.has(col) && typeof v === "number" ? `$${v.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}` : String(v ?? "") || "—");

  return (
    <div className="space-y-5">
      <PageHeader
        title="Reports"
        description="Generated live from inventory, issue, return and maintenance records."
        actions={
          <>
            <Button variant="outline" onClick={() => window.print()} disabled={!result.rows.length}>
              <Printer className="size-4" /> Print
            </Button>
            <Button variant="outline" onClick={() => exportCsv(fileBase, result.rows, result.columns)} disabled={!result.rows.length}>
              <FileText className="size-4" /> CSV
            </Button>
            <Button variant="outline" onClick={() => exportExcel(fileBase, def.title, result.rows, result.columns)} disabled={!result.rows.length}>
              <FileSpreadsheet className="size-4" /> Excel
            </Button>
            <Button onClick={pdf} disabled={!result.rows.length || busy}>
              <FileDown className="size-4" /> {busy ? "Creating…" : "PDF"}
            </Button>
          </>
        }
      />

      <div className="grid gap-5 lg:grid-cols-[240px_1fr]">
        <nav className="space-y-1 print:hidden" aria-label="Reports">
          {REPORTS.map((r) => (
            <button
              key={r.key}
              onClick={() => setKey(r.key)}
              className={cn(
                "flex w-full items-start gap-2 rounded-lg border px-3 py-2 text-left text-sm transition-colors",
                key === r.key ? "border-primary bg-primary text-primary-foreground" : "bg-card hover:bg-muted",
              )}
            >
              <FileBarChart className="mt-0.5 size-4 shrink-0" />
              <span className="font-medium">{r.title}</span>
            </button>
          ))}
        </nav>

        <div className="min-w-0 space-y-4">
          <div className="rounded-xl border bg-card p-4 shadow-card print:hidden">
            <h3 className="font-semibold">{def.title}</h3>
            <p className="mb-3 text-sm text-muted-foreground">{def.description}</p>
            <div className="flex flex-wrap items-end gap-3">
              <SearchBox value={search} onChange={setSearch} placeholder="Search within report…" className="max-w-xs" />
              {has("date") && (
                <>
                  <div className="space-y-1">
                    <Label htmlFor="rep-from" className="text-xs">
                      {def.dateLabel} from
                    </Label>
                    <Input id="rep-from" type="date" value={from} onChange={(e) => setFrom(e.target.value)} className="w-auto" />
                  </div>
                  <div className="space-y-1">
                    <Label htmlFor="rep-to" className="text-xs">
                      to
                    </Label>
                    <Input id="rep-to" type="date" value={to} onChange={(e) => setTo(e.target.value)} className="w-auto" />
                  </div>
                </>
              )}
              {has("category") && (
                <Select value={categoryId} onValueChange={setCategoryId}>
                  <SelectTrigger className="w-48" aria-label="Category">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">All categories</SelectItem>
                    {s.categories.map((c) => (
                      <SelectItem key={c.id} value={c.id}>
                        {c.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              )}
              {has("department") && (
                <Select value={departmentId} onValueChange={setDepartmentId}>
                  <SelectTrigger className="w-48" aria-label="Department">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">All departments</SelectItem>
                    {s.departments.map((d) => (
                      <SelectItem key={d.id} value={d.id}>
                        {d.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              )}
              {(search || from || to || categoryId !== "all" || departmentId !== "all") && (
                <Button
                  variant="ghost"
                  onClick={() => {
                    setSearch("");
                    setFrom("");
                    setTo("");
                    setCategoryId("all");
                    setDepartmentId("all");
                  }}
                >
                  Clear filters
                </Button>
              )}
            </div>
            {invalidRange && <p className="mt-2 text-sm text-destructive">The end date must be on or after the start date.</p>}
          </div>

          <div className="hidden print:block">
            <p className="text-sm">{s.orgName}</p>
            <h2 className="text-xl font-semibold">{def.title}</h2>
            <p className="text-xs">
              Generated {generated} by {user?.name}
              {filterText && ` · ${filterText}`}
            </p>
          </div>

          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            {result.summary.map((x) => (
              <div key={x.label} className="rounded-xl border bg-card p-3 shadow-card print:shadow-none">
                <div className="text-xs text-muted-foreground">{x.label}</div>
                <div className="text-lg font-semibold tabular-nums">{x.value}</div>
              </div>
            ))}
          </div>

          <div className="rounded-xl border bg-card shadow-card print:border-0 print:shadow-none">
            {result.rows.length === 0 ? (
              <EmptyState icon={FileBarChart} title="No records match this report" description="Change the filters or date range to see results." />
            ) : (
              <div className="max-h-[65vh] overflow-auto print:max-h-none print:overflow-visible">
                <table className="w-full text-sm print:text-[10px]">
                  <thead className="sticky top-0 bg-card print:static">
                    <tr className="border-b">
                      {result.columns.map((c) => (
                        <th key={c} className={cn("whitespace-nowrap px-3 py-2 text-left font-medium text-muted-foreground", NUMERIC.test(c) && "text-right")}>
                          {c}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {result.rows.map((r, i) => (
                      <tr key={i} className="border-b last:border-0 hover:bg-muted/50 print:break-inside-avoid">
                        {result.columns.map((c) => (
                          <td key={c} className={cn("px-3 py-2 align-top", NUMERIC.test(c) && "text-right tabular-nums", c === "Code" || c === "Asset Tag" || c === "Issue Code" ? "font-mono text-xs" : "")}>
                            {BADGE_COLUMNS.has(c) && r[c] ? <StatusBadge status={String(r[c])} /> : fmt(c, r[c])}
                          </td>
                        ))}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
          <p className="text-xs text-muted-foreground print:hidden">
            {result.rows.length} rows · Print uses a clean layout without the sidebar — choose “Save as PDF” in the print window if you prefer.
          </p>
        </div>
      </div>
    </div>
  );
}
