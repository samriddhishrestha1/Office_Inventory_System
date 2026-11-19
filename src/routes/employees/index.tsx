import { useMemo, useState } from "react";
import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { Download, Eye, MoreHorizontal, Pencil, Plus, Trash2, Users } from "lucide-react";
import { toast } from "sonner";
import { attempt, byId, outstanding, store, useAppState, useCan, type Employee } from "@/lib/inventory";
import { exportCsv } from "@/lib/export";
import { EmployeeForm } from "@/components/oims/employee-form";
import { ConfirmDialog } from "@/components/oims/confirm-dialog";
import { EmptyState, PageHeader } from "@/components/oims/page";
import { StatusBadge } from "@/components/oims/status-badge";
import { DataTable, Pager, SearchBox, SortHead, sortBy, Td, Th, Toolbar, usePagination, useSort } from "@/components/oims/table-tools";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";

export const Route = createFileRoute("/employees/")({
  head: () => ({
    meta: [
      { title: "Employees — Office Inventory Management System" },
      { name: "description", content: "Register staff, view assigned items and issue history." },
      { property: "og:title", content: "Employees — Office Inventory Management System" },
      { property: "og:description", content: "Register staff, view assigned items and issue history." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  validateSearch: (s: Record<string, unknown>): { new?: boolean | undefined } => ({
    new: s["new"] === true || s["new"] === 1 || s["new"] === "1" || s["new"] === "true" ? true : undefined,
  }),
  component: Page,
});

function Page() {
  const s = useAppState();
  const canManage = useCan("employees");
  const navigate = useNavigate({ from: "/employees/" });
  const search = Route.useSearch();
  const [query, setQuery] = useState("");
  const [department, setDepartment] = useState("all");
  const [status, setStatus] = useState("all");
  const [editing, setEditing] = useState<Employee | "new" | null>(null);
  const [deleting, setDeleting] = useState<Employee | null>(null);
  const { sort, toggle } = useSort<"name" | "code" | "department" | "held">({ key: "code", dir: "asc" });

  const addFromLink = !!search.new && canManage;
  const formTarget = editing ?? (addFromLink ? "new" : null);
  const closeForm = () => {
    setEditing(null);
    if (search.new) void navigate({ search: {}, replace: true });
  };

  const departmentName = (e: Employee) => byId(s.departments, e.departmentId)?.name ?? "—";
  const held = (employeeId: string) =>
    s.issues.filter((i) => i.employeeId === employeeId).reduce((t, i) => t + outstanding(i), 0);

  const rows = useMemo(() => {
    const term = query.trim().toLowerCase();
    const filtered = s.employees.filter(
      (e) =>
        (department === "all" || e.departmentId === department) &&
        (status === "all" || e.status === status) &&
        [e.name, e.code, e.email, e.designation].some((v) => v.toLowerCase().includes(term)),
    );
    return sortBy(
      filtered,
      (e) => (sort.key === "department" ? departmentName(e) : sort.key === "held" ? held(e.id) : e[sort.key]),
      sort.dir,
    );
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [s, query, department, status, sort]);
  const pg = usePagination(rows, 8, JSON.stringify([query, department, status]));
  const filtersOn = query || department !== "all" || status !== "all";

  return (
    <>
      <PageHeader
        title="Employees"
        description={`${s.employees.length} registered · ${s.employees.filter((e) => e.status === "Active").length} active`}
        actions={
          <>
            <Button
              variant="outline"
              disabled={!rows.length}
              onClick={() => {
                exportCsv(
                  "employees",
                  rows.map((e) => ({
                    "Employee ID": e.code,
                    "Full Name": e.name,
                    Department: departmentName(e),
                    Designation: e.designation,
                    Email: e.email,
                    Contact: e.contact,
                    Status: e.status,
                    "Items Held": held(e.id),
                  })),
                );
                toast.success("Employee list exported");
              }}
            >
              <Download className="size-4" /> Export
            </Button>
            {canManage && (
              <Button onClick={() => setEditing("new")}>
                <Plus className="size-4" /> Add Employee
              </Button>
            )}
          </>
        }
      />

      <div className="rounded-xl border bg-card shadow-card">
        <Toolbar>
          <SearchBox value={query} onChange={setQuery} placeholder="Search name, ID, email or designation…" />
          <Select value={department} onValueChange={setDepartment}>
            <SelectTrigger className="w-full sm:w-48" aria-label="Filter by department">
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
          <Select value={status} onValueChange={setStatus}>
            <SelectTrigger className="w-full sm:w-36" aria-label="Filter by status">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All statuses</SelectItem>
              <SelectItem value="Active">Active</SelectItem>
              <SelectItem value="Inactive">Inactive</SelectItem>
            </SelectContent>
          </Select>
        </Toolbar>

        <DataTable
          head={
            <>
              <SortHead label="Employee ID" k="code" sort={sort} onSort={toggle} />
              <SortHead label="Full Name" k="name" sort={sort} onSort={toggle} />
              <SortHead label="Department" k="department" sort={sort} onSort={toggle} />
              <Th>Designation</Th>
              <Th>Email</Th>
              <Th>Contact</Th>
              <Th>Status</Th>
              <SortHead label="Items Held" k="held" sort={sort} onSort={toggle} />
              <Th className="text-right">Actions</Th>
            </>
          }
        >
          {pg.slice.map((e) => (
            <tr key={e.id}>
              <Td className="whitespace-nowrap font-mono text-xs">{e.code}</Td>
              <Td className="min-w-[150px]">
                <Link to="/employees/$employeeId" params={{ employeeId: e.id }} className="font-medium hover:underline">
                  {e.name}
                </Link>
              </Td>
              <Td>{departmentName(e)}</Td>
              <Td className="min-w-[140px]">{e.designation || "—"}</Td>
              <Td className="text-muted-foreground">{e.email || "—"}</Td>
              <Td className="whitespace-nowrap">{e.contact || "—"}</Td>
              <Td>
                <StatusBadge status={e.status} />
              </Td>
              <Td className="font-semibold tabular-nums">{held(e.id)}</Td>
              <Td className="text-right">
                <DropdownMenu>
                  <DropdownMenuTrigger asChild>
                    <Button variant="ghost" size="icon" aria-label={`Actions for ${e.name}`}>
                      <MoreHorizontal className="size-4" />
                    </Button>
                  </DropdownMenuTrigger>
                  <DropdownMenuContent align="end">
                    <DropdownMenuItem onClick={() => navigate({ to: "/employees/$employeeId", params: { employeeId: e.id } })}>
                      <Eye className="size-4" /> View profile
                    </DropdownMenuItem>
                    {canManage && (
                      <>
                        <DropdownMenuItem onClick={() => setEditing(e)}>
                          <Pencil className="size-4" /> Edit
                        </DropdownMenuItem>
                        <DropdownMenuSeparator />
                        <DropdownMenuItem className="text-destructive focus:text-destructive" onClick={() => setDeleting(e)}>
                          <Trash2 className="size-4" /> Delete
                        </DropdownMenuItem>
                      </>
                    )}
                  </DropdownMenuContent>
                </DropdownMenu>
              </Td>
            </tr>
          ))}
        </DataTable>
        {!rows.length && (
          <EmptyState
            icon={Users}
            title={filtersOn ? "No employees match your filters" : "No employees yet"}
            description={filtersOn ? "Try another search term or clear the filters." : "Register staff so items can be issued to them."}
          />
        )}
        <Pager {...pg} />
      </div>

      {formTarget && (
        <EmployeeForm key={formTarget === "new" ? "new" : formTarget.id} employee={formTarget === "new" ? undefined : formTarget} onClose={closeForm} />
      )}
      <ConfirmDialog
        open={!!deleting}
        title={`Delete ${deleting?.name ?? "employee"}?`}
        description="Employees with issue history or a login account can't be deleted — mark them Inactive instead."
        onCancel={() => setDeleting(null)}
        onConfirm={() => {
          if (!deleting) return;
          const err = attempt(() => store.deleteEmployee(deleting.id));
          if (err) toast.error(err);
          else toast.success(`Deleted ${deleting.name}`);
          setDeleting(null);
        }}
      />
    </>
  );
}
