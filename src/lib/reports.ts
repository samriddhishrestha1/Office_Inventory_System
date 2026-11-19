import {
  byId,
  formatMoney,
  isLowStock,
  issueStatus,
  issuedUnits,
  outstanding,
  repairUnits,
  stockStatus,
  type AppState,
  type Issue,
  type Item,
} from "@/lib/inventory";
import type { Row } from "@/lib/export";

export type ReportKey = "inventory" | "available" | "issued" | "returns" | "low" | "category" | "employee" | "maintenance";
export type FilterKind = "date" | "category" | "department";

export interface ReportDef {
  key: ReportKey;
  title: string;
  description: string;
  filters: FilterKind[];
  dateLabel?: string;
}

export const REPORTS: ReportDef[] = [
  { key: "inventory", title: "Inventory Report", description: "Every item with availability, value and location.", filters: ["category"] },
  { key: "available", title: "Available Stock Report", description: "Items with units in the store ready to issue.", filters: ["category"] },
  { key: "issued", title: "Issued Items Report", description: "Items currently out with employees.", filters: ["date", "category", "department"], dateLabel: "Issue date" },
  { key: "returns", title: "Return Report", description: "Every return recorded, including partial returns.", filters: ["date", "category", "department"], dateLabel: "Return date" },
  { key: "low", title: "Low Stock Report", description: "Items at or below their minimum stock level.", filters: ["category"] },
  { key: "category", title: "Category-wise Inventory Report", description: "Item counts, units and value per category.", filters: [] },
  { key: "employee", title: "Employee-wise Issued Items Report", description: "Items held by each employee.", filters: ["department"] },
  { key: "maintenance", title: "Maintenance Report", description: "Repair requests, status and costs.", filters: ["date", "category"], dateLabel: "Report date" },
];

export interface ReportFilters {
  from?: string | undefined;
  to?: string | undefined;
  categoryId?: string | undefined;
  departmentId?: string | undefined;
  search?: string | undefined;
}

export interface ReportResult {
  columns: string[];
  rows: Row[];
  summary: { label: string; value: string | number }[];
}

const inRange = (d: string, f: ReportFilters) => (!f.from || d >= f.from) && (!f.to || d <= f.to);
const matchesSearch = (r: Row, f: ReportFilters) => {
  const t = f.search?.trim().toLowerCase();
  return !t || Object.values(r).some((v) => String(v ?? "").toLowerCase().includes(t));
};
const catOk = (s: AppState, itemId: string, f: ReportFilters) => !f.categoryId || byId(s.items, itemId)?.categoryId === f.categoryId;
const depOk = (s: AppState, employeeId: string, f: ReportFilters) => !f.departmentId || byId(s.employees, employeeId)?.departmentId === f.departmentId;
const money = (n: number) => Math.round(n * 100) / 100;

function itemRow(s: AppState, i: Item): Row {
  return {
    Code: i.code,
    Item: i.name,
    Category: byId(s.categories, i.categoryId)?.name ?? "",
    Type: i.type,
    Available: i.quantity,
    Issued: issuedUnits(s, i.id),
    "Under Repair": repairUnits(s, i.id),
    "Min Stock": i.minStock,
    Status: stockStatus(i.quantity, i.minStock),
    "Unit Price": money(i.price),
    "Stock Value": money(i.quantity * i.price),
    Supplier: i.supplier,
    Location: i.location,
    "Last Updated": i.updatedAt.slice(0, 10),
  };
}

function issueRow(s: AppState, i: Issue): Row {
  const e = byId(s.employees, i.employeeId);
  return {
    Code: i.code,
    Item: byId(s.items, i.itemId)?.name ?? "Deleted item",
    "Asset Tag": i.assetTag ?? "",
    Employee: e?.name ?? "",
    Department: byId(s.departments, e?.departmentId)?.name ?? "",
    "Qty Out": outstanding(i),
    "Issue Date": i.issueDate,
    "Expected Return": i.expectedReturn,
    "Issued By": i.issuedBy,
    Status: issueStatus(i),
  };
}

export function buildReport(s: AppState, key: ReportKey, f: ReportFilters = {}): ReportResult {
  let rows: Row[] = [];
  let summary: ReportResult["summary"] = [];
  const sum = (k: string) => rows.reduce((t, r) => t + (Number(r[k]) || 0), 0);

  switch (key) {
    case "inventory":
    case "available":
    case "low": {
      const pick = key === "available" ? (i: Item) => i.quantity > 0 : key === "low" ? isLowStock : () => true;
      rows = s.items.filter((i) => pick(i) && catOk(s, i.id, f)).map((i) => itemRow(s, i));
      if (key === "low")
        rows = rows.map((r) => ({
          Item: r["Item"],
          Code: r["Code"],
          Category: r["Category"],
          "Current Qty": r["Available"],
          "Min Stock": r["Min Stock"],
          "Suggested Reorder": Math.max(0, Number(r["Min Stock"]) * 2 - Number(r["Available"])),
          Supplier: r["Supplier"],
          Location: r["Location"],
          Status: r["Status"],
        }));
      rows = rows.filter((r) => matchesSearch(r, f));
      summary =
        key === "low"
          ? [
              { label: "Items needing reorder", value: rows.length },
              { label: "Out of stock", value: rows.filter((r) => r["Status"] === "Out of Stock").length },
            ]
          : [
              { label: "Items", value: rows.length },
              { label: "Units available", value: sum("Available") },
              { label: "Units issued", value: sum("Issued") },
              { label: "Available stock value", value: formatMoney(sum("Stock Value")) },
            ];
      break;
    }
    case "issued": {
      rows = s.issues
        .filter((i) => outstanding(i) > 0 && inRange(i.issueDate, f) && catOk(s, i.itemId, f) && depOk(s, i.employeeId, f))
        .sort((a, b) => b.issueDate.localeCompare(a.issueDate))
        .map((i) => issueRow(s, i))
        .filter((r) => matchesSearch(r, f));
      summary = [
        { label: "Active issue records", value: rows.length },
        { label: "Units out", value: sum("Qty Out") },
        { label: "Overdue", value: rows.filter((r) => r["Status"] === "Overdue").length },
      ];
      break;
    }
    case "returns": {
      rows = s.issues
        .filter((i) => catOk(s, i.itemId, f) && depOk(s, i.employeeId, f))
        .flatMap((i) =>
          i.returns
            .filter((r) => inRange(r.date, f))
            .map((r) => {
              const e = byId(s.employees, i.employeeId);
              return {
                "Return Date": r.date,
                "Issue Code": i.code,
                Item: byId(s.items, i.itemId)?.name ?? "Deleted item",
                "Asset Tag": i.assetTag ?? "",
                Employee: e?.name ?? "",
                Department: byId(s.departments, e?.departmentId)?.name ?? "",
                "Qty Returned": r.quantity,
                Type: r.quantity < i.quantity ? "Partial" : "Full",
                "Received By": r.receivedBy,
                Remarks: r.remarks,
              } as Row;
            }),
        )
        .sort((a, b) => String(b["Return Date"]).localeCompare(String(a["Return Date"])))
        .filter((r) => matchesSearch(r, f));
      summary = [
        { label: "Returns recorded", value: rows.length },
        { label: "Units returned", value: sum("Qty Returned") },
      ];
      break;
    }
    case "category": {
      rows = s.categories
        .map((c) => {
          const items = s.items.filter((i) => i.categoryId === c.id);
          return {
            Category: c.name,
            Items: items.length,
            "Units Available": items.reduce((t, i) => t + i.quantity, 0),
            "Units Issued": items.reduce((t, i) => t + issuedUnits(s, i.id), 0),
            "Low Stock Items": items.filter(isLowStock).length,
            "Stock Value": money(items.reduce((t, i) => t + i.quantity * i.price, 0)),
          } as Row;
        })
        .filter((r) => matchesSearch(r, f));
      summary = [
        { label: "Categories", value: rows.length },
        { label: "Items", value: sum("Items") },
        { label: "Total stock value", value: formatMoney(sum("Stock Value")) },
      ];
      break;
    }
    case "employee": {
      rows = s.employees
        .filter((e) => depOk(s, e.id, f))
        .map((e) => {
          const issues = s.issues.filter((i) => i.employeeId === e.id);
          const active = issues.filter((i) => outstanding(i) > 0);
          return {
            "Employee ID": e.code,
            Employee: e.name,
            Department: byId(s.departments, e.departmentId)?.name ?? "",
            Status: e.status,
            "Active Issues": active.length,
            "Units Held": active.reduce((t, i) => t + outstanding(i), 0),
            Overdue: active.filter((i) => issueStatus(i) === "Overdue").length,
            "Total Issues": issues.length,
            "Items Held": active.map((i) => `${byId(s.items, i.itemId)?.name ?? "?"} ×${outstanding(i)}`).join("; "),
          } as Row;
        })
        .filter((r) => matchesSearch(r, f));
      summary = [
        { label: "Employees", value: rows.length },
        { label: "Holding items", value: rows.filter((r) => Number(r["Units Held"]) > 0).length },
        { label: "Units held", value: sum("Units Held") },
      ];
      break;
    }
    case "maintenance": {
      rows = s.maintenance
        .filter((m) => inRange(m.reportDate, f) && catOk(s, m.itemId, f))
        .sort((a, b) => b.reportDate.localeCompare(a.reportDate))
        .map((m) => {
          const it = byId(s.items, m.itemId);
          return {
            Item: it?.name ?? "Deleted item",
            Code: it?.code ?? "",
            "Reported By": m.reportedBy,
            Problem: m.description,
            "Report Date": m.reportDate,
            Status: m.status,
            "Repair Cost": money(m.cost),
            Remarks: m.remarks,
          } as Row;
        })
        .filter((r) => matchesSearch(r, f));
      summary = [
        { label: "Requests", value: rows.length },
        { label: "Open", value: rows.filter((r) => r["Status"] === "Pending" || r["Status"] === "Under Repair").length },
        { label: "Total repair cost", value: formatMoney(sum("Repair Cost")) },
      ];
      break;
    }
  }
  const first = rows[0];
  const columns = first ? Object.keys(first) : defaultColumns(s, key);
  return { columns, rows, summary };
}

function defaultColumns(s: AppState, key: ReportKey): string[] {
  // Build from an unfiltered run so empty reports still show headers.
  const full = buildReport(s, key, {});
  const first = full.rows[0];
  return first ? Object.keys(first) : [];
}
