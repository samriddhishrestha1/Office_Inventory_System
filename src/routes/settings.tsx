import { useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { Building2, Database, Download, Pencil, Plus, RotateCcw, ShieldCheck, Trash2, Users } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { PageHeader, Panel } from "@/components/oims/page";
import { Field } from "@/components/oims/field";
import { StatusBadge } from "@/components/oims/status-badge";
import { ConfirmDialog } from "@/components/oims/confirm-dialog";
import { DataTable, Td, Th } from "@/components/oims/table-tools";
import { ROLES, attempt, byId, getState, store, useAppState, useCurrentUser, type Role, type User } from "@/lib/inventory";

export const Route = createFileRoute("/settings")({
  head: () => ({
    meta: [
      { title: "Settings — Office Inventory Management System" },
      { name: "description", content: "User accounts, roles and system preferences." },
      { property: "og:title", content: "Settings — Office Inventory Management System" },
      { property: "og:description", content: "User accounts, roles and system preferences." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: Page,
});

const PERMISSIONS: [string, boolean, boolean, boolean][] = [
  ["Dashboard & stock alerts", true, true, false],
  ["Manage inventory & update stock", true, true, false],
  ["Issue and return items", true, true, false],
  ["Manage maintenance", true, true, false],
  ["View & export reports", true, true, false],
  ["Manage categories", true, false, false],
  ["Manage employees", true, false, false],
  ["Manage users & settings", true, false, false],
  ["View own profile & assigned items", true, true, true],
];

function Page() {
  const s = useAppState();
  const me = useCurrentUser();
  const [editing, setEditing] = useState<User | "new" | null>(null);
  const [deleting, setDeleting] = useState<User | null>(null);
  const [orgName, setOrgName] = useState(s.orgName);
  const [resetOpen, setResetOpen] = useState(false);

  function backup() {
    const st = getState();
    const data = { ...st, users: st.users.map(({ password: _p, ...u }) => u), sessionUserId: null };
    const blob = new Blob([JSON.stringify(data, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `inventory-backup-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    toast.success("Backup downloaded (passwords excluded)");
  }

  return (
    <div className="space-y-5">
      <PageHeader title="Settings" description="User accounts, roles and system preferences." />
      <Tabs defaultValue="users">
        <TabsList className="h-auto flex-wrap">
          <TabsTrigger value="users" className="gap-1.5">
            <Users className="size-4" /> Users & roles
          </TabsTrigger>
          <TabsTrigger value="org" className="gap-1.5">
            <Building2 className="size-4" /> Organisation
          </TabsTrigger>
          <TabsTrigger value="data" className="gap-1.5">
            <Database className="size-4" /> Data
          </TabsTrigger>
        </TabsList>

        <TabsContent value="users" className="mt-4 space-y-5">
          <Panel
            title="User accounts"
            action={
              <Button size="sm" onClick={() => setEditing("new")}>
                <Plus className="size-4" /> Add user
              </Button>
            }
            bodyClassName="p-0 pt-4"
          >
            <DataTable
              head={
                <>
                  <Th>Username</Th>
                  <Th>Display name</Th>
                  <Th>Role</Th>
                  <Th>Linked employee</Th>
                  <Th className="text-right">Actions</Th>
                </>
              }
            >
              {s.users.map((u) => (
                <tr key={u.id}>
                  <Td className="font-mono text-xs">
                    @{u.username} {u.id === me?.id && <span className="ml-1 font-sans text-muted-foreground">(you)</span>}
                  </Td>
                  <Td className="font-medium">{u.name}</Td>
                  <Td>
                    <StatusBadge status={u.role} />
                  </Td>
                  <Td>{byId(s.employees, u.employeeId)?.name ?? <span className="text-muted-foreground">None</span>}</Td>
                  <Td className="text-right">
                    <Button variant="ghost" size="icon" aria-label={`Edit ${u.username}`} onClick={() => setEditing(u)}>
                      <Pencil className="size-4" />
                    </Button>
                    <Button
                      variant="ghost"
                      size="icon"
                      aria-label={`Delete ${u.username}`}
                      className="text-destructive hover:text-destructive"
                      disabled={u.id === me?.id}
                      onClick={() => setDeleting(u)}
                    >
                      <Trash2 className="size-4" />
                    </Button>
                  </Td>
                </tr>
              ))}
            </DataTable>
          </Panel>
          <Panel title={<span className="flex items-center gap-2"><ShieldCheck className="size-4" /> What each role can do</span>} bodyClassName="p-0 pt-4">
            <DataTable
              head={
                <>
                  <Th>Permission</Th>
                  {ROLES.map((r) => (
                    <Th key={r} className="text-center">
                      {r}
                    </Th>
                  ))}
                </>
              }
            >
              {PERMISSIONS.map(([label, ...flags]) => (
                <tr key={label}>
                  <Td>{label}</Td>
                  {flags.map((f, i) => (
                    <Td key={i} className={f ? "text-center font-semibold text-success" : "text-center text-muted-foreground"}>
                      {f ? "✓" : "—"}
                    </Td>
                  ))}
                </tr>
              ))}
            </DataTable>
          </Panel>
        </TabsContent>

        <TabsContent value="org" className="mt-4 grid gap-5 lg:grid-cols-2">
          <Panel title="Organisation">
            <form
              className="space-y-4"
              onSubmit={(e) => {
                e.preventDefault();
                const err = attempt(() => store.setOrgName(orgName));
                if (err) toast.error(err);
                else toast.success("Organisation name saved");
              }}
            >
              <Field id="org" label="Organisation name" hint="Shown on printed and exported reports.">
                <Input id="org" value={orgName} onChange={(e) => setOrgName(e.target.value)} />
              </Field>
              <Button type="submit">Save</Button>
            </form>
          </Panel>
          <Panel title="Departments">
            <ul className="divide-y text-sm">
              {s.departments.map((d) => (
                <li key={d.id} className="flex justify-between py-2">
                  {d.name}
                  <span className="text-muted-foreground">{s.employees.filter((e) => e.departmentId === d.id).length} employees</span>
                </li>
              ))}
            </ul>
          </Panel>
        </TabsContent>

        <TabsContent value="data" className="mt-4 grid gap-5 lg:grid-cols-2">
          <Panel title="Backup">
            <p className="mb-4 text-sm text-muted-foreground">Download every record (inventory, employees, issues, returns, maintenance) as a JSON file. Passwords are left out.</p>
            <Button variant="outline" onClick={backup}>
              <Download className="size-4" /> Export full backup
            </Button>
          </Panel>
          <Panel title="Reset demo data">
            <p className="mb-4 text-sm text-muted-foreground">Restore the original sample inventory, employees and records. All changes made since will be lost.</p>
            <Button variant="destructive" onClick={() => setResetOpen(true)}>
              <RotateCcw className="size-4" /> Reset demo data
            </Button>
          </Panel>
        </TabsContent>
      </Tabs>

      {editing && <UserForm key={editing === "new" ? "new" : editing.id} user={editing === "new" ? null : editing} onClose={() => setEditing(null)} />}
      <ConfirmDialog
        open={!!deleting}
        title={`Delete @${deleting?.username}?`}
        description="This person will no longer be able to sign in. Their employee record and history are kept."
        onCancel={() => setDeleting(null)}
        onConfirm={() => {
          if (!deleting) return;
          const err = attempt(() => store.deleteUser(deleting.id));
          if (err) toast.error(err);
          else toast.success(`Deleted @${deleting.username}`);
          setDeleting(null);
        }}
      />
      <ConfirmDialog
        open={resetOpen}
        title="Reset all data?"
        description="Every item, employee, issue, return and maintenance record will be replaced with the original demo data."
        confirmLabel="Reset data"
        onCancel={() => setResetOpen(false)}
        onConfirm={() => {
          const err = attempt(() => store.reset());
          if (err) toast.error(err);
          else {
            toast.success("Demo data restored");
            setOrgName(getState().orgName);
          }
          setResetOpen(false);
        }}
      />
    </div>
  );
}

function UserForm({ user, onClose }: { user: User | null; onClose: () => void }) {
  const s = useAppState();
  const [form, setForm] = useState<Omit<User, "id">>({
    username: user?.username ?? "",
    password: user?.password ?? "",
    name: user?.name ?? "",
    role: user?.role ?? "Employee",
    employeeId: user?.employeeId ?? null,
  });
  const [error, setError] = useState("");
  const set = (patch: Partial<Omit<User, "id">>) => {
    setForm((f) => ({ ...f, ...patch }));
    setError("");
  };
  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>{user ? `Edit @${user.username}` : "Add user"}</DialogTitle>
          <DialogDescription>Employee accounts must be linked to an employee record so they can see their own items.</DialogDescription>
        </DialogHeader>
        <form
          className="grid gap-4 sm:grid-cols-2"
          onSubmit={(e) => {
            e.preventDefault();
            const err = attempt(() => (user ? store.updateUser(user.id, form) : store.addUser(form)));
            if (err) return setError(err);
            toast.success(user ? "User updated" : `Created @${form.username}`);
            onClose();
          }}
        >
          <Field id="u-name" label="Username">
            <Input id="u-name" value={form.username} onChange={(e) => set({ username: e.target.value })} autoComplete="off" />
          </Field>
          <Field id="u-pass" label="Password" hint="At least 6 characters">
            <Input id="u-pass" type="text" value={form.password} onChange={(e) => set({ password: e.target.value })} autoComplete="new-password" />
          </Field>
          <Field id="u-role" label="Role">
            <Select value={form.role} onValueChange={(v) => set({ role: v as Role })}>
              <SelectTrigger id="u-role">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {ROLES.map((r) => (
                  <SelectItem key={r} value={r}>
                    {r}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </Field>
          <Field id="u-emp" label="Linked employee">
            <Select
              value={form.employeeId ?? "none"}
              onValueChange={(v) => {
                const emp = byId(s.employees, v);
                set({ employeeId: v === "none" ? null : v, ...(emp ? { name: emp.name } : {}) });
              }}
            >
              <SelectTrigger id="u-emp">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="none">None</SelectItem>
                {s.employees.map((e) => (
                  <SelectItem key={e.id} value={e.id}>
                    {e.name} · {e.code}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </Field>
          <Field id="u-display" label="Display name" wide>
            <Input id="u-display" value={form.name} onChange={(e) => set({ name: e.target.value })} />
          </Field>
          {error && <p className="text-sm text-destructive sm:col-span-2">{error}</p>}
          <DialogFooter className="sm:col-span-2">
            <Button type="button" variant="outline" onClick={onClose}>
              Cancel
            </Button>
            <Button type="submit">{user ? "Save changes" : "Create user"}</Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
