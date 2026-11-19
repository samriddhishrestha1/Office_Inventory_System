import { useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { CircleCheck, Download, PackagePlus, PackageX, TriangleAlert } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { EmptyState, PageHeader, StatCard } from "@/components/oims/page";
import { StatusBadge } from "@/components/oims/status-badge";
import { DataTable, SearchBox, Td, Th, Toolbar } from "@/components/oims/table-tools";
import { StockDialog } from "@/components/oims/item-dialogs";
import { exportCsv } from "@/lib/export";
import { byId, isLowStock, stockStatus, useAppState, useCan, type Item } from "@/lib/inventory";

export const Route = createFileRoute("/stock-alerts")({
  head: () => ({
    meta: [
      { title: "Stock Alerts — Office Inventory Management System" },
      { name: "description", content: "Items at or below their minimum stock level, detected automatically." },
      { property: "og:title", content: "Stock Alerts — Office Inventory Management System" },
      { property: "og:description", content: "Items at or below their minimum stock level, detected automatically." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: StockAlertsPage,
});

const RANK = { "Out of Stock": 0, Critical: 1, "Low Stock": 2, "In Stock": 3 } as const;

function StockAlertsPage() {
  const s = useAppState();
  const canEdit = useCan("inventory");
  const [q, setQ] = useState("");
  const [level, setLevel] = useState("all");
  const [stockItem, setStockItem] = useState<Item | null>(null);

  const low = s.items.filter(isLowStock);
  const rows = low
    .filter((i) => {
      const t = q.trim().toLowerCase();
      return (!t || i.name.toLowerCase().includes(t) || i.code.toLowerCase().includes(t) || i.supplier.toLowerCase().includes(t)) && (level === "all" || stockStatus(i.quantity, i.minStock) === level);
    })
    .sort((a, b) => RANK[stockStatus(a.quantity, a.minStock)] - RANK[stockStatus(b.quantity, b.minStock)] || a.quantity / Math.max(1, a.minStock) - b.quantity / Math.max(1, b.minStock));
  const count = (st: string) => low.filter((i) => stockStatus(i.quantity, i.minStock) === st).length;

  return (
    <div className="space-y-5">
      <PageHeader
        title="Stock Alerts"
        description="Items at or below their minimum stock level are listed here automatically."
        actions={
          <Button
            variant="outline"
            disabled={!rows.length}
            onClick={() =>
              exportCsv(
                "stock-alerts",
                rows.map((i) => ({
                  "Item Name": i.name,
                  "Item Code": i.code,
                  Category: byId(s.categories, i.categoryId)?.name ?? "",
                  "Current Quantity": i.quantity,
                  "Minimum Stock": i.minStock,
                  "Suggested Reorder": Math.max(0, i.minStock * 2 - i.quantity),
                  Supplier: i.supplier,
                  Location: i.location,
                  Status: stockStatus(i.quantity, i.minStock),
                })),
              )
            }
          >
            <Download className="size-4" /> Export
          </Button>
        }
      />
      <div className="grid gap-4 sm:grid-cols-3">
        <StatCard label="Out of stock" value={count("Out of Stock")} hint="No units left" icon={PackageX} tone="destructive" />
        <StatCard label="Critical" value={count("Critical")} hint="At or below half the minimum" icon={TriangleAlert} tone="destructive" />
        <StatCard label="Low stock" value={count("Low Stock")} hint="At or below the minimum" icon={TriangleAlert} tone="warning" />
      </div>
      <div className="rounded-xl border bg-card shadow-card">
        <Toolbar>
          <SearchBox value={q} onChange={setQ} placeholder="Search item, code or supplier…" />
          <Select value={level} onValueChange={setLevel}>
            <SelectTrigger className="w-full sm:w-44" aria-label="Filter by alert level">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All alert levels</SelectItem>
              <SelectItem value="Out of Stock">Out of Stock</SelectItem>
              <SelectItem value="Critical">Critical</SelectItem>
              <SelectItem value="Low Stock">Low Stock</SelectItem>
            </SelectContent>
          </Select>
        </Toolbar>
        <DataTable
          head={
            <>
              <Th>Item Name</Th>
              <Th>Category</Th>
              <Th>Current Qty</Th>
              <Th>Min Level</Th>
              <Th>Supplier</Th>
              <Th>Location</Th>
              <Th>Status</Th>
              {canEdit && <Th className="text-right">Action</Th>}
            </>
          }
        >
          {rows.map((i) => (
            <tr key={i.id}>
              <Td className="min-w-[180px]">
                <div className="font-medium">{i.name}</div>
                <div className="font-mono text-xs text-muted-foreground">{i.code}</div>
              </Td>
              <Td>{byId(s.categories, i.categoryId)?.name ?? "—"}</Td>
              <Td className="font-semibold tabular-nums">{i.quantity}</Td>
              <Td className="tabular-nums">{i.minStock}</Td>
              <Td className="min-w-[140px]">{i.supplier}</Td>
              <Td className="min-w-[120px]">{i.location}</Td>
              <Td>
                <StatusBadge status={stockStatus(i.quantity, i.minStock)} />
              </Td>
              {canEdit && (
                <Td className="text-right">
                  <Button variant="outline" size="sm" onClick={() => setStockItem(i)}>
                    <PackagePlus className="size-3.5" /> Record purchase
                  </Button>
                </Td>
              )}
            </tr>
          ))}
        </DataTable>
        {rows.length === 0 && (
          <EmptyState
            icon={CircleCheck}
            title={low.length === 0 ? "All items are sufficiently stocked" : "No alerts match your filters"}
            description={low.length === 0 ? "Items appear here automatically when they reach their minimum level." : "Try a different search or alert level."}
          />
        )}
      </div>
      <StockDialog item={stockItem ? (byId(s.items, stockItem.id) ?? null) : null} onClose={() => setStockItem(null)} />
    </div>
  );
}
