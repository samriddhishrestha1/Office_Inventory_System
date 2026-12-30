import { createFileRoute } from "@tanstack/react-router";
import { UserRound } from "lucide-react";
import { byId, useAppState, useCurrentUser } from "@/lib/inventory";
import { EmptyState, PageHeader, Panel } from "@/components/oims/page";
import { StatusBadge } from "@/components/oims/status-badge";
import {
  AssignedItemsTable,
  IssueHistoryTable,
  IssueStats,
  ProfileCard,
  employeeIssues,
} from "@/components/oims/employee-records";

export const Route = createFileRoute("/my-items")({
  head: () => ({
    meta: [
      { title: "My Items — Office Inventory Management System" },
      { name: "description", content: "Your profile, assigned items and issue history." },
      { property: "og:title", content: "My Items — Office Inventory Management System" },
      { property: "og:description", content: "Your profile, assigned items and issue history." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: Page,
});

function Page() {
  const s = useAppState();
  const user = useCurrentUser();
  const employee = byId(s.employees, user?.employeeId);

  if (!employee) {
    return (
      <>
        <PageHeader title="My Items" description="Your profile and the items assigned to you" />
        <Panel>
          <EmptyState
            icon={UserRound}
            title="Your login isn't linked to an employee record"
            description="Ask an administrator to link your account in Settings. Your assigned items and history will then appear here."
          />
        </Panel>
      </>
    );
  }
  const issues = employeeIssues(s.issues, employee.id);
  const reports = s.maintenance
    .filter((m) => m.reportedBy === employee.name)
    .sort((a, b) => b.reportDate.localeCompare(a.reportDate));

  return (
    <div className="space-y-5">
      <PageHeader
        title="My Items"
        description="Your profile, the items assigned to you and your issue & return history"
      />
      <ProfileCard title="My profile" employee={employee} accounts={user ? [user] : []} />
      <IssueStats issues={issues} />
      <AssignedItemsTable
        issues={issues}
        title="Items assigned to me"
        emptyText="Items issued to you will appear here."
      />
      <IssueHistoryTable issues={issues} title="My issue & return history" />
      <Panel title="My maintenance reports">
        {reports.length ? (
          <ul className="divide-y">
            {reports.map((r) => (
              <li
                key={r.id}
                className="flex flex-wrap items-start justify-between gap-2 py-3 first:pt-0 last:pb-0"
              >
                <div>
                  <p className="font-medium">{byId(s.items, r.itemId)?.name ?? "Deleted item"}</p>
                  <p className="text-sm">{r.description}</p>
                  <p className="text-xs text-muted-foreground">
                    Reported {r.reportDate}
                    {r.remarks && ` · ${r.remarks}`}
                  </p>
                </div>
                <StatusBadge status={r.status} />
              </li>
            ))}
          </ul>
        ) : (
          <EmptyState
            title="No maintenance reports"
            description="Problems you report will appear here with their repair status."
          />
        )}
      </Panel>
    </div>
  );
}
