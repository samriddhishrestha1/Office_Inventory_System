import { useState } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { ArrowLeft, ClipboardList, Pencil, UserRound } from "lucide-react";
import { byId, useAppState, useCan } from "@/lib/inventory";
import { EmployeeForm } from "@/components/oims/employee-form";
import { EmptyState, PageHeader } from "@/components/oims/page";
import { AssignedItemsTable, IssueHistoryTable, IssueStats, ProfileCard, employeeIssues } from "@/components/oims/employee-records";
import { Button } from "@/components/ui/button";

export const Route = createFileRoute("/employees/$employeeId")({
  head: () => ({
    meta: [
      { title: "Employee profile — Office Inventory Management System" },
      { name: "description", content: "Employee details, assigned items and issue history." },
      { property: "og:title", content: "Employee profile — Office Inventory Management System" },
      { property: "og:description", content: "Employee details, assigned items and issue history." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: Page,
});

function Page() {
  const s = useAppState();
  const { employeeId } = Route.useParams();
  const canEdit = useCan("employees");
  const canIssue = useCan("issues");
  const [editing, setEditing] = useState(false);
  const employee = byId(s.employees, employeeId);

  if (!employee) {
    return (
      <EmptyState
        icon={UserRound}
        title="Employee not found"
        description="This employee may have been removed."
        action={
          <Button asChild variant="outline">
            <Link to="/employees">Back to employees</Link>
          </Button>
        }
      />
    );
  }
  const issues = employeeIssues(s.issues, employee.id);

  return (
    <div className="space-y-5">
      <Link to="/employees" className="inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground">
        <ArrowLeft className="size-4" /> Back to employees
      </Link>
      <PageHeader
        title={employee.name}
        description={`${employee.designation} · ${byId(s.departments, employee.departmentId)?.name ?? ""}`}
        actions={
          <>
            {canEdit && (
              <Button variant="outline" onClick={() => setEditing(true)}>
                <Pencil className="size-4" /> Edit
              </Button>
            )}
            {canIssue && employee.status === "Active" && (
              <Button asChild>
                <Link to="/issue-return" search={{ new: true }}>
                  <ClipboardList className="size-4" /> Issue item
                </Link>
              </Button>
            )}
          </>
        }
      />
      <ProfileCard employee={employee} accounts={s.users.filter((u) => u.employeeId === employee.id)} />
      <IssueStats issues={issues} />
      <AssignedItemsTable issues={issues} />
      <IssueHistoryTable issues={issues} />
      {editing && <EmployeeForm employee={employee} onClose={() => setEditing(false)} />}
    </div>
  );
}
