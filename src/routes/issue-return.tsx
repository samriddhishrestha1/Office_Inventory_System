import { useState, type FormEvent, type ReactNode } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { ClipboardList, Clock, Download, PackageCheck, PackageMinus, Plus, RotateCcw } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Field } from "@/components/oims/field";
import { EmptyState, PageHeader, StatCard } from "@/components/oims/page";
import { StatusBadge } from "@/components/oims/status-badge";
import { DataTable, Pager, SearchBox, Td, Th, Toolbar, usePagination } from "@/components/oims/table-tools";
import {
  attempt,
  byId,
  getState,
  ISSUE_STATUSES,
  issueStatus,
  outstanding,
  returnedQty,
  store,
  todayStr,
  useAppState,
  useCan,
  useCurrentUser,
  validateIssueQty,
  type Issue,
} from "@/lib/inventory";
import { exportCsv } from "@/lib/export";

export const Route = createFileRoute("/issue-return")({
  head: () => ({
    meta: [
      { title: "Issue & Return — Office Inventory Management System" },
      { name: "description", content: "Issue items to employees and record returns." },
      { property: "og:title", content: "Issue & Return — Office Inventory Management System" },
      { property: "og:description", content: "Issue items to employees and record returns." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  validateSearch: (s: Record<string, unknown>): { new?: boolean | undefined } => ({
    new: s["new"] === true || s["new"] === 1 || s["new"] === "1" || s["new"] === "true" ? true : undefined,
  }),
  component: Page,
});

function Choice({ id, value, onChange, children, placeholder = "Choose an option" }: { id: string; value: string; onChange: (value: string) => void; children: ReactNode; placeholder?: string }) {
  return (
    <Select value={value} onValueChange={onChange}>
      <SelectTrigger id={id}>
        <SelectValue placeholder={placeholder} />
      </SelectTrigger>
      <SelectContent>{children}</SelectContent>
    </Select>
  );
}

function Page() {
  const s = useAppState();
  const user = useCurrentUser();
  const canIssue = useCan("issues");
  const search = Route.useSearch();
  const navigate = Route.useNavigate();
  const [issuing, setIssuing] = useState(false);
  const [returnId, setReturnId] = useState<string | null>(null);
  const [tab, setTab] = useState("active");
  const [query, setQuery] = useState("");
  const [status, setStatus] = useState("all");

  const closeIssue = () => {
    setIssuing(false);
    if (search.new) void navigate({ search: {}, replace: true });
  };

  const itemName = (i: Issue) => byId(s.items, i.itemId)?.name ?? "Deleted item";
  const employeeName = (i: Issue) => byId(s.employees, i.employeeId)?.name ?? "Unknown employee";
  const q = query.trim().toLowerCase();
  const matches = (i: Issue) =>
    [i.code, itemName(i), employeeName(i), i.assetTag ?? ""].join(" ").toLowerCase().includes(q) &&
    (status === "all" || issueStatus(i) === status);

  const issues = s.issues.filter((i) => matches(i) && (tab !== "active" || outstanding(i) > 0));
  const returns = s.issues
    .filter(matches)
    .flatMap((issue) => issue.returns.map((entry) => ({ issue, entry })))
    .sort((a, b) => b.entry.date.localeCompare(a.entry.date) || b.entry.recordedAt.localeCompare(a.entry.recordedAt));

  const resetKey = JSON.stringify([tab, query, status]);
  const issuePg = usePagination(issues, 8, resetKey);
  const returnPg = usePagination(returns, 8, resetKey);
  const returning = s.issues.find((i) => i.id === returnId);
  const month = todayStr().slice(0, 7);

  const employeeCell = (issue: Issue) =>
    user?.role === "Administrator" ? (
      <Link to="/employees/$employeeId" params={{ employeeId: issue.employeeId }} className="hover:underline">
        {employeeName(issue)}
      </Link>
    ) : (
      <>{employeeName(issue)}</>
    );

  function exportRows() {
    if (tab === "returns") {
      exportCsv(
        "return-history",
        returns.map(({ issue, entry }) => ({
          "Return Date": entry.date,
          "Issue Code": issue.code,
          Item: itemName(issue),
          "Asset Tag": issue.assetTag ?? "",
          Employee: employeeName(issue),
          "Qty Returned": entry.quantity,
          "Received By": entry.receivedBy,
          Remarks: entry.remarks,
        })),
      );
      return;
    }
    exportCsv(
      tab === "active" ? "active-issues" : "issue-history",
      issues.map((i) => ({
        Code: i.code,
        Item: itemName(i),
        "Asset Tag": i.assetTag ?? "",
        Employee: employeeName(i),
        Qty: i.quantity,
        Returned: returnedQty(i),
        "Issue Date": i.issueDate,
        "Expected Return": i.expectedReturn,
        "Issued By": i.issuedBy,
        Status: issueStatus(i),
        Remarks: i.remarks,
      })),
    );
  }

  return (
    <div className="space-y-5">
      <PageHeader
        title="Issue & Return"
        description="Issue items to employees and record full or partial returns. Stock updates automatically."
        actions={
          canIssue ? (
            <Button onClick={() => setIssuing(true)}>
              <Plus className="size-4" /> Issue Item
            </Button>
          ) : undefined
        }
      />

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard label="Units currently issued" value={s.issues.reduce((t, i) => t + outstanding(i), 0)} hint={`${s.issues.filter((i) => outstanding(i) > 0).length} active records`} icon={PackageMinus} />
        <StatCard label="Overdue" value={s.issues.filter((i) => issueStatus(i) === "Overdue").length} hint="Past expected return date" icon={Clock} tone="destructive" />
        <StatCard label="Partially returned" value={s.issues.filter((i) => returnedQty(i) > 0 && outstanding(i) > 0).length} hint="Some units still out" icon={ClipboardList} tone="warning" />
        <StatCard
          label="Returned this month"
          value={s.issues.reduce((t, i) => t + i.returns.reduce((x, r) => x + (r.date.startsWith(month) ? r.quantity : 0), 0), 0)}
          hint="Units received back"
          icon={PackageCheck}
          tone="success"
        />
      </div>

      <div className="rounded-xl border bg-card shadow-card">
        <div className="border-b px-4 pt-4">
          <Tabs value={tab} onValueChange={setTab}>
            <TabsList className="mb-4 h-auto flex-wrap">
              <TabsTrigger value="active">Active issues</TabsTrigger>
              <TabsTrigger value="history">Issue history</TabsTrigger>
              <TabsTrigger value="returns">Return history</TabsTrigger>
            </TabsList>
          </Tabs>
        </div>
        <Toolbar>
          <SearchBox value={query} onChange={setQuery} placeholder="Search code, item, employee or asset tag…" />
          <div className="w-full sm:w-48">
            <Choice id="issue-status-filter" value={status} onChange={setStatus}>
              <SelectItem value="all">All statuses</SelectItem>
              {ISSUE_STATUSES.map((v) => (
                <SelectItem key={v} value={v}>
                  {v}
                </SelectItem>
              ))}
            </Choice>
          </div>
          <Button variant="outline" onClick={exportRows} disabled={tab === "returns" ? returns.length === 0 : issues.length === 0}>
            <Download className="size-4" /> Export CSV
          </Button>
        </Toolbar>

        {tab === "returns" ? (
          <>
            <DataTable head={["Return Date", "Issue Code", "Item", "Employee", "Qty Returned", "Received By", "Remarks"].map((l) => <Th key={l}>{l}</Th>)}>
              {returnPg.slice.map(({ issue, entry }) => (
                <tr key={`${issue.id}-${entry.id}`}>
                  <Td className="whitespace-nowrap">{entry.date}</Td>
                  <Td className="font-mono text-xs">{issue.code}</Td>
                  <Td className="min-w-[160px]">
                    <div className="font-medium">{itemName(issue)}</div>
                    {issue.assetTag && <div className="font-mono text-xs text-muted-foreground">{issue.assetTag}</div>}
                  </Td>
                  <Td>
                    {employeeCell(issue)}
                  </Td>
                  <Td className="tabular-nums">{entry.quantity}</Td>
                  <Td>{entry.receivedBy || "—"}</Td>
                  <Td className="min-w-40">{entry.remarks || "—"}</Td>
                </tr>
              ))}
            </DataTable>
            {returns.length === 0 && <EmptyState icon={PackageCheck} title="No returns found" description="Recorded returns appear here. Try changing your search or status filter." />}
            <Pager {...returnPg} />
          </>
        ) : (
          <>
            <DataTable head={["Code", "Item", "Employee", "Qty", "Returned", "Issue Date", "Expected Return", "Issued By", "Status", ""].map((l, i) => <Th key={i}>{l}</Th>)}>
              {issuePg.slice.map((i) => (
                <tr key={i.id}>
                  <Td className="whitespace-nowrap font-mono text-xs">{i.code}</Td>
                  <Td className="min-w-[160px]">
                    <div className="font-medium">{itemName(i)}</div>
                    {i.assetTag && <div className="font-mono text-xs text-muted-foreground">{i.assetTag}</div>}
                  </Td>
                  <Td className="min-w-[120px]">
                    {employeeCell(i)}
                  </Td>
                  <Td className="tabular-nums">{i.quantity}</Td>
                  <Td className="tabular-nums">{returnedQty(i)}</Td>
                  <Td className="whitespace-nowrap">{i.issueDate}</Td>
                  <Td className="whitespace-nowrap">{i.expectedReturn || "—"}</Td>
                  <Td className="min-w-[110px]">{i.issuedBy}</Td>
                  <Td>
                    <StatusBadge status={issueStatus(i)} />
                  </Td>
                  <Td className="text-right">
                    {canIssue && outstanding(i) > 0 && (
                      <Button variant="outline" size="sm" onClick={() => setReturnId(i.id)}>
                        <RotateCcw className="size-3.5" /> Record return
                      </Button>
                    )}
                  </Td>
                </tr>
              ))}
            </DataTable>
            {issues.length === 0 && (
              <EmptyState
                icon={ClipboardList}
                title={tab === "active" && !query && status === "all" ? "No items are issued right now" : "No issue records found"}
                description="Issue an available item to an active employee, or adjust your filters."
              />
            )}
            <Pager {...issuePg} />
          </>
        )}
      </div>

      {(issuing || !!search.new) && canIssue && <IssueDialog onClose={closeIssue} />}
      {returning && canIssue && <ReturnDialog key={returning.id} issue={returning} onClose={() => setReturnId(null)} />}
    </div>
  );
}

function IssueDialog({ onClose }: { onClose: () => void }) {
  const s = useAppState();
  const user = useCurrentUser();
  const [form, setForm] = useState({ employeeId: "", itemId: "", quantity: 1, issueDate: todayStr(), expectedReturn: "", issuedBy: user?.name ?? "", remarks: "" });
  const [error, setError] = useState("");
  const item = byId(s.items, form.itemId);
  const quantityError = item ? validateIssueQty(item, form.quantity) : null;
  const activeEmployees = s.employees.filter((e) => e.status === "Active");

  function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    if (quantityError) return setError(quantityError);
    const err = attempt(() => store.issue(form));
    if (err) return setError(err);
    const newest = getState().issues[0];
    toast.success(newest?.assetTag ? `Issued ${item?.name} — unit ${newest.assetTag} (${newest.code})` : `Issued ${item?.name} ×${form.quantity} (${newest?.code})`);
    onClose();
  }

  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="max-h-[90dvh] overflow-y-auto sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle>Issue item</DialogTitle>
          <DialogDescription>Issued units are deducted from available stock. Fixed assets are tracked by individual unit tag.</DialogDescription>
        </DialogHeader>
        <form onSubmit={save} className="grid gap-4 sm:grid-cols-2">
          <Field id="issue-employee" label="Employee" hint={activeEmployees.length === 0 ? "No active employees are available." : undefined}>
            <Choice id="issue-employee" value={form.employeeId} onChange={(employeeId) => setForm({ ...form, employeeId })} placeholder="Choose an employee">
              {activeEmployees.map((e) => (
                <SelectItem key={e.id} value={e.id}>
                  {e.name} — {byId(s.departments, e.departmentId)?.name ?? "No department"}
                </SelectItem>
              ))}
            </Choice>
          </Field>
          <Field id="issue-item" label="Item">
            <Choice id="issue-item" value={form.itemId} onChange={(itemId) => setForm({ ...form, itemId, quantity: 1 })} placeholder="Choose an item">
              {s.items.map((e) => (
                <SelectItem key={e.id} value={e.id} disabled={e.quantity <= 0}>
                  {e.name} — {e.quantity} available · {e.type}
                </SelectItem>
              ))}
            </Choice>
          </Field>
          <Field
            id="issue-quantity"
            label="Quantity"
            error={quantityError ?? undefined}
            hint={item ? (item.type === "Fixed Asset" ? "Fixed assets are issued one unit at a time." : `${item.quantity} available`) : undefined}
          >
            <Input
              id="issue-quantity"
              type="number"
              min={1}
              step={1}
              max={item?.quantity}
              disabled={item?.type === "Fixed Asset"}
              value={form.quantity}
              onChange={(e) => setForm({ ...form, quantity: e.target.valueAsNumber })}
            />
          </Field>
          <Field id="issue-date" label="Issue date">
            <Input id="issue-date" type="date" required value={form.issueDate} onChange={(e) => setForm({ ...form, issueDate: e.target.value })} />
          </Field>
          <Field id="issue-expected" label="Expected return date (optional)" hint="Leave empty for consumables that won't come back.">
            <Input id="issue-expected" type="date" min={form.issueDate} value={form.expectedReturn} onChange={(e) => setForm({ ...form, expectedReturn: e.target.value })} />
          </Field>
          <Field id="issue-officer" label="Issuing officer">
            <Input id="issue-officer" value={form.issuedBy} onChange={(e) => setForm({ ...form, issuedBy: e.target.value })} />
          </Field>
          <Field id="issue-remarks" label="Remarks" wide>
            <Textarea id="issue-remarks" rows={2} value={form.remarks} onChange={(e) => setForm({ ...form, remarks: e.target.value })} />
          </Field>
          {error && (
            <p role="alert" className="text-sm text-destructive sm:col-span-2">
              {error}
            </p>
          )}
          <div className="flex justify-end gap-2 sm:col-span-2">
            <Button type="button" variant="outline" onClick={onClose}>
              Cancel
            </Button>
            <Button type="submit" disabled={!form.employeeId || !form.itemId || !!quantityError}>
              Issue item
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}

function ReturnDialog({ issue, onClose }: { issue: Issue; onClose: () => void }) {
  const s = useAppState();
  const item = byId(s.items, issue.itemId);
  const employee = byId(s.employees, issue.employeeId);
  const left = outstanding(issue);
  const [quantity, setQuantity] = useState(left);
  const [date, setDate] = useState(todayStr());
  const [remarks, setRemarks] = useState("");
  const [error, setError] = useState("");

  function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    const err = attempt(() => store.recordReturn(issue.id, { quantity, date, remarks }));
    if (err) return setError(err);
    const remaining = left - quantity;
    toast.success(remaining > 0 ? `Partially returned — ${remaining} still out` : `Returned ${item?.name ?? "item"} ×${quantity}`);
    onClose();
  }

  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="max-h-[90dvh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Record return</DialogTitle>
          <DialogDescription>
            {issue.code} · {item?.name ?? "Deleted item"} · {employee?.name ?? "Unknown employee"}
          </DialogDescription>
        </DialogHeader>
        <div className="rounded-lg border bg-muted/40 p-3 text-sm">
          <p>
            {issue.quantity} issued · {returnedQty(issue)} returned · <strong>{left} still out</strong>
          </p>
          {issue.assetTag && <p className="mt-1 font-mono text-xs">{issue.assetTag}</p>}
          <p className="mt-1 text-muted-foreground">Issued {issue.issueDate}{issue.expectedReturn && ` · due ${issue.expectedReturn}`}</p>
        </div>
        <form onSubmit={save} className="grid gap-4 sm:grid-cols-2">
          <Field id="return-quantity" label="Returned quantity" hint={left > 1 ? "Enter less than the full amount for a partial return." : undefined}>
            <Input id="return-quantity" type="number" min={1} max={left} step={1} disabled={left === 1} value={quantity} onChange={(e) => setQuantity(e.target.valueAsNumber)} />
          </Field>
          <Field id="return-date" label="Actual return date">
            <Input id="return-date" type="date" required min={issue.issueDate} value={date} onChange={(e) => setDate(e.target.value)} />
          </Field>
          <Field id="return-remarks" label="Remarks / condition" wide>
            <Textarea id="return-remarks" rows={2} value={remarks} onChange={(e) => setRemarks(e.target.value)} placeholder="e.g. Good condition" />
          </Field>
          {error && (
            <p role="alert" className="text-sm text-destructive sm:col-span-2">
              {error}
            </p>
          )}
          <div className="flex justify-end gap-2 sm:col-span-2">
            <Button type="button" variant="outline" onClick={onClose}>
              Cancel
            </Button>
            <Button type="submit">Record return</Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
