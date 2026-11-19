import { AlertTriangle, ClipboardCheck, ClipboardList, Package } from "lucide-react";
import { byId, issueStatus, outstanding, returnedQty, useAppState, type Employee, type Issue, type User } from "@/lib/inventory";
import { DetailRow, EmptyState, Panel, StatCard } from "./page";
import { StatusBadge } from "./status-badge";
import { DataTable, Td, Th } from "./table-tools";
import { cn } from "@/lib/utils";

export const initials = (name: string) =>
  name
    .trim()
    .split(/\s+/)
    .map((p) => p[0])
    .slice(0, 2)
    .join("")
    .toUpperCase();

export function employeeIssues(issues: Issue[], employeeId: string) {
  return issues.filter((i) => i.employeeId === employeeId).sort((a, b) => b.issueDate.localeCompare(a.issueDate));
}

export function ProfileCard({ employee, accounts, title }: { employee: Employee; accounts: User[]; title?: string }) {
  const s = useAppState();
  return (
    <Panel title={title}>
      <div className="flex items-center gap-4">
        <div className="grid size-14 shrink-0 place-items-center rounded-full bg-primary text-lg font-semibold text-primary-foreground">
          {initials(employee.name)}
        </div>
        <div>
          <h3 className="text-lg font-semibold">{employee.name}</h3>
          <div className="mt-1 flex flex-wrap items-center gap-2">
            <span className="font-mono text-sm text-muted-foreground">{employee.code}</span>
            <StatusBadge status={employee.status} />
          </div>
        </div>
      </div>
      <div className="mt-5 grid gap-x-8 md:grid-cols-2">
        <DetailRow label="Department">{byId(s.departments, employee.departmentId)?.name ?? "—"}</DetailRow>
        <DetailRow label="Designation">{employee.designation || "—"}</DetailRow>
        <DetailRow label="Email">
          <span className="break-all">{employee.email || "—"}</span>
        </DetailRow>
        <DetailRow label="Contact">{employee.contact || "—"}</DetailRow>
        <DetailRow label="Login account">
          {accounts.length
            ? accounts.map((a) => (
                <span key={a.id} className="inline-flex items-center gap-2">
                  @{a.username} <StatusBadge status={a.role} />
                </span>
              ))
            : "No login account"}
        </DetailRow>
      </div>
    </Panel>
  );
}

export function IssueStats({ issues }: { issues: Issue[] }) {
  const active = issues.filter((i) => outstanding(i) > 0);
  return (
    <div className="grid gap-4 sm:grid-cols-3">
      <StatCard label="Items currently held" value={active.reduce((t, i) => t + outstanding(i), 0)} hint={`${active.length} active issue records`} icon={Package} />
      <StatCard label="Overdue" value={active.filter((i) => issueStatus(i) === "Overdue").length} hint="Past expected return date" icon={AlertTriangle} tone="destructive" />
      <StatCard label="Fully returned" value={issues.filter((i) => outstanding(i) <= 0).length} hint={`${issues.length} issue records in total`} icon={ClipboardCheck} tone="success" />
    </div>
  );
}

export function AssignedItemsTable({ issues, title = "Currently assigned items", emptyText = "No items are assigned right now." }: { issues: Issue[]; title?: string; emptyText?: string }) {
  const s = useAppState();
  const active = issues.filter((i) => outstanding(i) > 0);
  return (
    <Panel title={title} bodyClassName="p-0 pt-4">
      <DataTable
        head={
          <>
            <Th>Issue Code</Th>
            <Th>Item</Th>
            <Th>Asset Tag</Th>
            <Th>Qty Held</Th>
            <Th>Issue Date</Th>
            <Th>Expected Return</Th>
            <Th>Status</Th>
          </>
        }
      >
        {active.map((i) => {
          const st = issueStatus(i);
          return (
            <tr key={i.id} className={cn(st === "Overdue" && "bg-destructive/5")}>
              <Td className="font-mono text-xs">{i.code}</Td>
              <Td className="min-w-[160px] font-medium">{byId(s.items, i.itemId)?.name ?? "Deleted item"}</Td>
              <Td className="font-mono text-xs">{i.assetTag ?? "—"}</Td>
              <Td className="tabular-nums">{outstanding(i)}</Td>
              <Td className="whitespace-nowrap">{i.issueDate}</Td>
              <Td className={cn("whitespace-nowrap", st === "Overdue" && "font-medium text-destructive")}>{i.expectedReturn || "—"}</Td>
              <Td>
                <StatusBadge status={st} />
              </Td>
            </tr>
          );
        })}
      </DataTable>
      {!active.length && <EmptyState icon={Package} title="Nothing assigned" description={emptyText} />}
    </Panel>
  );
}

export function IssueHistoryTable({ issues, title = "Issue & return history" }: { issues: Issue[]; title?: string }) {
  const s = useAppState();
  return (
    <Panel title={title} bodyClassName="p-0 pt-4">
      <DataTable
        head={
          <>
            <Th>Issue Code</Th>
            <Th>Item</Th>
            <Th>Issued</Th>
            <Th>Qty</Th>
            <Th>Returned</Th>
            <Th>Returns (date · qty · remarks)</Th>
            <Th>Status</Th>
          </>
        }
      >
        {issues.map((i) => (
          <tr key={i.id}>
            <Td className="font-mono text-xs">{i.code}</Td>
            <Td className="min-w-[160px]">
              <div className="font-medium">{byId(s.items, i.itemId)?.name ?? "Deleted item"}</div>
              {i.assetTag && <div className="font-mono text-xs text-muted-foreground">{i.assetTag}</div>}
            </Td>
            <Td className="whitespace-nowrap">
              {i.issueDate}
              <div className="text-xs text-muted-foreground">by {i.issuedBy}</div>
            </Td>
            <Td className="tabular-nums">{i.quantity}</Td>
            <Td className="tabular-nums">{returnedQty(i)}</Td>
            <Td className="min-w-[200px]">
              {i.returns.length ? (
                <ul className="space-y-1">
                  {i.returns.map((r) => (
                    <li key={r.id} className="text-xs">
                      <span className="font-medium">{r.date}</span> · ×{r.quantity}
                      {r.remarks && <span className="text-muted-foreground"> · {r.remarks}</span>}
                    </li>
                  ))}
                </ul>
              ) : (
                <span className="text-xs text-muted-foreground">Not returned yet</span>
              )}
            </Td>
            <Td>
              <StatusBadge status={issueStatus(i)} />
            </Td>
          </tr>
        ))}
      </DataTable>
      {!issues.length && <EmptyState icon={ClipboardList} title="No issue history yet" description="Issue and return records will appear here." />}
    </Panel>
  );
}
