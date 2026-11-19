import { useState } from "react";
import { toast } from "sonner";
import { attempt, store, useAppState, type Employee } from "@/lib/inventory";
import { Field } from "@/components/oims/field";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";

export function EmployeeForm({ employee, onClose }: { employee?: Employee | undefined; onClose: () => void }) {
  const s = useAppState();
  const [values, setValues] = useState({
    name: employee?.name ?? "",
    departmentId: employee?.departmentId ?? "",
    designation: employee?.designation ?? "",
    email: employee?.email ?? "",
    contact: employee?.contact ?? "",
    status: employee?.status ?? ("Active" as Employee["status"]),
  });
  const [error, setError] = useState<string | null>(null);

  function update<K extends keyof typeof values>(key: K, value: (typeof values)[K]) {
    setValues((prev) => ({ ...prev, [key]: value }));
    setError(null);
  }

  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="max-h-[90dvh] overflow-y-auto sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle>{employee ? `Edit employee — ${employee.code}` : "Add employee"}</DialogTitle>
          <DialogDescription>An employee ID is assigned automatically when you add someone new.</DialogDescription>
        </DialogHeader>
        <form
          noValidate
          className="space-y-4"
          onSubmit={(event) => {
            event.preventDefault();
            const input = { ...values, name: values.name.trim(), designation: values.designation.trim(), email: values.email.trim(), contact: values.contact.trim() };
            const message = attempt(() => (employee ? store.updateEmployee(employee.id, input) : store.addEmployee(input)));
            if (message) return setError(message);
            toast.success(employee ? `Saved changes to ${input.name}` : `Registered ${input.name}`);
            onClose();
          }}
        >
          <div className="grid gap-4 sm:grid-cols-2">
            <Field id="employee-name" label="Full name" wide>
              <Input id="employee-name" value={values.name} onChange={(e) => update("name", e.target.value)} autoComplete="name" />
            </Field>
            <Field id="employee-department" label="Department">
              <Select value={values.departmentId} onValueChange={(v) => update("departmentId", v)}>
                <SelectTrigger id="employee-department">
                  <SelectValue placeholder="Select department" />
                </SelectTrigger>
                <SelectContent>
                  {s.departments.map((d) => (
                    <SelectItem key={d.id} value={d.id}>
                      {d.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </Field>
            <Field id="employee-designation" label="Designation">
              <Input id="employee-designation" value={values.designation} onChange={(e) => update("designation", e.target.value)} />
            </Field>
            <Field id="employee-email" label="Email">
              <Input id="employee-email" type="email" value={values.email} onChange={(e) => update("email", e.target.value)} />
            </Field>
            <Field id="employee-contact" label="Contact number">
              <Input id="employee-contact" type="tel" value={values.contact} onChange={(e) => update("contact", e.target.value)} placeholder="+977 98XXXXXXXX" />
            </Field>
            <Field id="employee-status" label="Status">
              <Select value={values.status} onValueChange={(v) => (v === "Active" || v === "Inactive") && update("status", v)}>
                <SelectTrigger id="employee-status">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="Active">Active</SelectItem>
                  <SelectItem value="Inactive">Inactive</SelectItem>
                </SelectContent>
              </Select>
            </Field>
          </div>
          {error && (
            <p role="alert" className="rounded-lg border border-destructive/20 bg-destructive/10 p-3 text-sm text-destructive">
              {error}
            </p>
          )}
          <DialogFooter>
            <Button type="button" variant="outline" onClick={onClose}>
              Cancel
            </Button>
            <Button type="submit">{employee ? "Save changes" : "Add employee"}</Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
