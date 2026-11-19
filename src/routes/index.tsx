import { createFileRoute, Link } from "@tanstack/react-router";
import { Bar, BarChart, CartesianGrid, Cell, Legend, Pie, PieChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { Boxes, CircleCheck, ClipboardList, FileBarChart, PackageOpen, Plus, TriangleAlert, UserPlus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { EmptyState, Panel, StatCard } from "@/components/oims/page";
import { StatusBadge } from "@/components/oims/status-badge";
import { byId, isLowStock, issueStatus, issuedUnits, outstanding, repairUnits, stockStatus, useAppState, useCan } from "@/lib/inventory";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "Dashboard — Office Inventory Management System" },
      { name: "description", content: "Live overview of office inventory, issued items, low stock and recent activity." },
      { property: "og:title", content: "Dashboard — Office Inventory Management System" },
      { property: "og:description", content: "Live overview of office inventory, issued items, low stock and recent activity." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: Dashboard,
});

const CHART_COLORS = ["var(--chart-1)", "var(--chart-2)", "var(--chart-3)", "var(--chart-4)", "var(--chart-5)", "var(--muted-foreground)"];

function Dashboard() {
  const s = useAppState();
  const canInventory = useCan("inventory");
  const canIssue = useCan("issues");
  const canEmployees = useCan("employees");

  const available = s.items.reduce((t, i) => t + i.quantity, 0);
  const issued = s.issues.reduce((t, i) => t + outstanding(i), 0);
  const inRepair = s.items.reduce((t, i) => t + repairUnits(s, i.id), 0);
  const activeIssues = s.issues.filter((i) => outstanding(i) > 0);
  const overdue = activeIssues.filter((i) => issueStatus(i) === "Overdue").length;
  const low = s.items.filter(isLowStock).sort((a, b) => a.quantity / Math.max(1, a.minStock) - b.quantity / Math.max(1, b.minStock));
  const outOfStock = low.filter((i) => i.quantity <= 0).length;

  const stockData = [...s.items]
    .sort((a, b) => b.quantity + issuedUnits(s, b.id) - (a.quantity + issuedUnits(s, a.id)))
    .slice(0, 8)
    .map((i) => ({ name: i.name.split(" ").slice(0, 2).join(" "), full: i.name, Available: i.quantity, Issued: issuedUnits(s, i.id), "Min level": i.minStock }));
  const catData = s.categories
    .map((c) => ({ name: c.name, value: s.items.filter((i) => i.categoryId === c.id).reduce((t, i) => t + i.quantity + issuedUnits(s, i.id), 0) }))
    .filter((c) => c.value > 0);
  const recentIssues = [...s.issues].sort((a, b) => b.issueDate.localeCompare(a.issueDate) || b.code.localeCompare(a.code)).slice(0, 5);

  return (
    <div className="space-y-6">
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard label="Total Inventory Units" value={available + issued + inRepair} hint={`${s.items.length} item types · ${inRepair} under repair`} icon={Boxes} />
        <StatCard label="Available Items" value={available} hint={`${s.items.filter((i) => i.quantity > 0).length} item types in stock`} icon={CircleCheck} tone="success" />
        <StatCard label="Issued Items" value={issued} hint={`${activeIssues.length} active issues · ${overdue} overdue`} icon={ClipboardList} tone="info" />
        <StatCard label="Low Stock Items" value={low.length} hint={`${outOfStock} out of stock · need reorder`} icon={TriangleAlert} tone="warning" />
      </div>

      <div className="flex flex-wrap gap-2">
        {canInventory && (
          <Button asChild>
            <Link to="/inventory" search={{ new: true }}>
              <Plus className="size-4" /> Add Inventory
            </Link>
          </Button>
        )}
        {canIssue && (
          <Button variant="outline" asChild>
            <Link to="/issue-return" search={{ new: true }}>
              <ClipboardList className="size-4" /> Issue Item
            </Link>
          </Button>
        )}
        {canEmployees && (
          <Button variant="outline" asChild>
            <Link to="/employees" search={{ new: true }}>
              <UserPlus className="size-4" /> Add Employee
            </Link>
          </Button>
        )}
        <Button variant="outline" asChild>
          <Link to="/reports">
            <FileBarChart className="size-4" /> Generate Report
          </Link>
        </Button>
      </div>

      <div className="grid gap-6 xl:grid-cols-3">
        <Panel title="Inventory Overview" className="xl:col-span-2" action={<span className="text-xs text-muted-foreground">Top 8 items by units held</span>}>
          <div className="h-72">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={stockData} margin={{ left: -16, right: 8, top: 8 }}>
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="var(--border)" />
                <XAxis dataKey="name" tick={{ fontSize: 11, fill: "var(--muted-foreground)" }} tickLine={false} axisLine={false} interval={0} angle={-15} textAnchor="end" height={50} />
                <YAxis tick={{ fontSize: 11, fill: "var(--muted-foreground)" }} tickLine={false} axisLine={false} allowDecimals={false} />
                <Tooltip
                  cursor={{ fill: "var(--muted)" }}
                  contentStyle={{ borderRadius: 8, border: "1px solid var(--border)", background: "var(--popover)", fontSize: 12 }}
                  labelFormatter={(_, p) => p?.[0]?.payload?.full ?? ""}
                />
                <Legend wrapperStyle={{ fontSize: 12 }} />
                <Bar dataKey="Available" stackId="a" fill="var(--chart-1)" radius={[0, 0, 0, 0]} />
                <Bar dataKey="Issued" stackId="a" fill="var(--chart-3)" radius={[4, 4, 0, 0]} />
                <Bar dataKey="Min level" fill="var(--chart-5)" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </Panel>
        <Panel title="Category Distribution">
          {catData.length === 0 ? (
            <EmptyState icon={PackageOpen} title="No stock yet" />
          ) : (
            <>
              <div className="h-48">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie data={catData} dataKey="value" nameKey="name" innerRadius={48} outerRadius={78} paddingAngle={2} stroke="var(--card)">
                      {catData.map((_, i) => (
                        <Cell key={i} fill={CHART_COLORS[i % CHART_COLORS.length]} />
                      ))}
                    </Pie>
                    <Tooltip contentStyle={{ borderRadius: 8, border: "1px solid var(--border)", background: "var(--popover)", fontSize: 12 }} />
                  </PieChart>
                </ResponsiveContainer>
              </div>
              <ul className="mt-3 space-y-1.5 text-sm">
                {catData.map((c, i) => (
                  <li key={c.name} className="flex items-center gap-2">
                    <span className="size-2.5 rounded-full" style={{ background: CHART_COLORS[i % CHART_COLORS.length] }} />
                    {c.name}
                    <span className="ml-auto font-medium tabular-nums">{c.value}</span>
                  </li>
                ))}
              </ul>
            </>
          )}
        </Panel>
      </div>

      <div className="grid gap-6 xl:grid-cols-3">
        <Panel
          title="Low-Stock Alerts"
          action={
            <Link to="/stock-alerts" className="text-sm font-medium text-primary hover:underline">
              View all
            </Link>
          }
        >
          {low.length === 0 ? (
            <EmptyState icon={CircleCheck} title="All items sufficiently stocked" />
          ) : (
            <ul className="divide-y">
              {low.slice(0, 6).map((i) => (
                <li key={i.id} className="flex items-center justify-between gap-2 py-2.5 first:pt-0">
                  <div className="min-w-0">
                    <div className="truncate font-medium">{i.name}</div>
                    <div className="text-xs text-muted-foreground">
                      {i.quantity} left · min {i.minStock}
                    </div>
                  </div>
                  <StatusBadge status={stockStatus(i.quantity, i.minStock)} />
                </li>
              ))}
            </ul>
          )}
        </Panel>
        <Panel
          title="Recently Issued"
          action={
            <Link to="/issue-return" className="text-sm font-medium text-primary hover:underline">
              View all
            </Link>
          }
        >
          {recentIssues.length === 0 ? (
            <EmptyState icon={ClipboardList} title="Nothing issued yet" />
          ) : (
            <ul className="divide-y">
              {recentIssues.map((i) => (
                <li key={i.id} className="flex items-center justify-between gap-2 py-2.5 first:pt-0">
                  <div className="min-w-0">
                    <div className="truncate font-medium">
                      {byId(s.items, i.itemId)?.name ?? "Deleted item"} <span className="text-muted-foreground">×{i.quantity}</span>
                    </div>
                    <div className="text-xs text-muted-foreground">
                      {byId(s.employees, i.employeeId)?.name} · {i.issueDate}
                    </div>
                  </div>
                  <StatusBadge status={issueStatus(i)} />
                </li>
              ))}
            </ul>
          )}
        </Panel>
        <Panel title="Recent Activity">
          {s.activities.length === 0 ? (
            <EmptyState icon={ClipboardList} title="No activity yet" />
          ) : (
            <ul className="space-y-3">
              {s.activities.slice(0, 6).map((a) => (
                <li key={a.id} className="flex gap-3 text-sm">
                  <span className="mt-1.5 size-2 shrink-0 rounded-full bg-primary" />
                  <div>
                    <div>{a.text}</div>
                    <div className="text-xs text-muted-foreground">{new Date(a.at).toLocaleString()}</div>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </Panel>
      </div>
    </div>
  );
}
