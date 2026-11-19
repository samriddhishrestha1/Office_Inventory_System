import { useState, type FormEvent, type ReactNode } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { CircleCheck, Clock, Download, History, Plus, Wallet, Wrench } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Field } from "@/components/oims/field";
import { EmptyState, PageHeader, StatCard } from "@/components/oims/page";
import { StatusBadge } from "@/components/oims/status-badge";
import { DataTable, Pager, SearchBox, Td, Th, Toolbar, usePagination } from "@/components/oims/table-tools";
import {
  attempt,
  byId,
  formatMoney,
  MAINTENANCE_STATUSES,
  store,
  todayStr,
  useAppState,
  useCan,
  type Maintenance,
  type MaintenanceStatus,
} from "@/lib/inventory";
import { exportCsv } from "@/lib/export";

export const Route = createFileRoute("/maintenance")({
  head: () => ({
    meta: [
      { title: "Maintenance — Office Inventory Management System" },
      { name: "description", content: "Register damaged equipment and track repairs." },
      { property: "og:title", content: "Maintenance — Office Inventory Management System" },
      { property: "og:description", content: "Register damaged equipment and track repairs." },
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

type OpenDialog = { kind: "register" } | { kind: "update"; id: string } | { kind: "history"; id: string } | null;

function Page() {
  const s = useAppState();
  const canMaintain = useCan("maintenance");
  const search = Route.useSearch();
  const navigate = Route.useNavigate();
  const [dialog, setDialog] = useState<OpenDialog>(null);
  const [query, setQuery] = useState("");
  const [status, setStatus] = useState("all");
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");

  const closeDialog = () => {
    setDialog(null);
    if (search.new) void navigate({ search: {}, replace: true });
  };

  const q = query.trim().toLowerCase();
  const invalidRange = !!from && !!to && from > to;
  const rows = s.maintenance.filter((r) => {
    const item = byId(s.items, r.itemId);
    return (
      [item?.name ?? "", item?.code ?? "", r.reportedBy, r.description].join(" ").toLowerCase().includes(q) &&
      (status === "all" || r.status === status) &&
      (!from || r.reportDate >= from) &&
      (!to || r.reportDate <= to)
    );
  });
  const pg = usePagination(rows, 8, JSON.stringify([query, status, from, to]));
  const selected = dialog && dialog.kind !== "register" ? byId(s.maintenance, dialog.id) : undefined;
  const filtersOn = query || status !== "all" || from || to;

  function exportRows() {
    exportCsv(
      "maintenance",
      rows.map((r) => {
        const item = byId(s.items, r.itemId);
        return {
          Item: item?.name ?? "Deleted item",
          "Item Code": item?.code ?? "",
          "Reported By": r.reportedBy,
          Problem: r.description,
          "Report Date": r.reportDate,
          "Repair Cost": r.cost,
          Status: r.status,
          Remarks: r.remarks,
        };
      }),
    );
  }

  return (
    <div className="space-y-5">
      <PageHeader
        title="Maintenance"
        description="Register damaged equipment and track repairs. Units under repair are not available to issue."
        actions={
          canMaintain ? (
            <Button onClick={() => setDialog({ kind: "register" })}>
              <Plus className="size-4" /> Register Request
            </Button>
          ) : undefined
        }
      />

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard label="Pending" value={s.maintenance.filter((r) => r.status === "Pending").length} hint="Awaiting repair" icon={Clock} tone="warning" />
        <StatCard label="Under Repair" value={s.maintenance.filter((r) => r.status === "Under Repair").length} hint="With technician / vendor" icon={Wrench} tone="info" />
        <StatCard label="Repaired" value={s.maintenance.filter((r) => r.status === "Repaired").length} hint="Returned to stock" icon={CircleCheck} tone="success" />
        <StatCard label="Total repair cost" value={formatMoney(s.maintenance.reduce((t, r) => t + r.cost, 0))} hint={`${s.maintenance.length} requests`} icon={Wallet} />
      </div>

      <div className="rounded-xl border bg-card shadow-card">
        <Toolbar>
          <SearchBox value={query} onChange={setQuery} placeholder="Search item, code, reporter or problem…" />
          <div className="w-full sm:w-44">
            <Choice id="maintenance-status-filter" value={status} onChange={setStatus}>
              <SelectItem value="all">All statuses</SelectItem>
              {MAINTENANCE_STATUSES.map((v) => (
                <SelectItem key={v} value={v}>
                  {v}
                </SelectItem>
              ))}
            </Choice>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <label htmlFor="maintenance-from" className="text-sm text-muted-foreground">
              From
            </label>
            <Input id="maintenance-from" type="date" className="w-auto" value={from} max={to || undefined} onChange={(e) => setFrom(e.target.value)} />
            <label htmlFor="maintenance-to" className="text-sm text-muted-foreground">
              To
            </label>
            <Input id="maintenance-to" type="date" className="w-auto" value={to} min={from || undefined} onChange={(e) => setTo(e.target.value)} />
          </div>
          <Button variant="outline" disabled={rows.length === 0} onClick={exportRows}>
            <Download className="size-4" /> Export CSV
          </Button>
          {filtersOn && (
            <Button
              variant="ghost"
              onClick={() => {
                setQuery("");
                setStatus("all");
                setFrom("");
                setTo("");
              }}
            >
              Clear filters
            </Button>
          )}
        </Toolbar>
        {invalidRange && (
          <p role="alert" className="px-4 py-3 text-sm text-destructive">
            The end date must be on or after the start date.
          </p>
        )}
        <DataTable head={["Item", "Reported By", "Problem", "Report Date", "Repair Cost", "Status", "Remarks", ""].map((l, i) => <Th key={i}>{l}</Th>)}>
          {pg.slice.map((r) => {
            const item = byId(s.items, r.itemId);
            const closed = r.status === "Repaired" || r.status === "Unrepairable";
            return (
              <tr key={r.id}>
                <Td className="min-w-[160px]">
                  <div className="font-medium">{item?.name ?? "Deleted item"}</div>
                  <div className="font-mono text-xs text-muted-foreground">{item?.code ?? "—"}</div>
                </Td>
                <Td className="min-w-[110px]">{r.reportedBy}</Td>
                <Td className="min-w-48">{r.description}</Td>
                <Td className="whitespace-nowrap">{r.reportDate}</Td>
                <Td className="whitespace-nowrap tabular-nums">{formatMoney(r.cost)}</Td>
                <Td>
                  <StatusBadge status={r.status} />
                </Td>
                <Td className="min-w-40 text-muted-foreground">{r.remarks || "—"}</Td>
                <Td>
                  <div className="flex justify-end gap-1">
                    {canMaintain && !closed && (
                      <Button variant="outline" size="sm" onClick={() => setDialog({ kind: "update", id: r.id })}>
                        Update
                      </Button>
                    )}
                    <Button variant="ghost" size="sm" onClick={() => setDialog({ kind: "history", id: r.id })}>
                      <History className="size-3.5" /> History
                    </Button>
                  </div>
                </Td>
              </tr>
            );
          })}
        </DataTable>
        {rows.length === 0 && (
          <EmptyState
            icon={Wrench}
            title={filtersOn ? "No maintenance records match" : "No maintenance requests yet"}
            description={filtersOn ? "Adjust your search, status or date filters." : "Register a request when equipment is damaged."}
          />
        )}
        <Pager {...pg} />
      </div>

      {(dialog?.kind === "register" || (!!search.new && !dialog)) && canMaintain && <RegisterDialog onClose={closeDialog} />}
      {dialog?.kind === "update" && selected && canMaintain && <UpdateDialog key={selected.id} record={selected} onClose={() => setDialog(null)} />}
      {dialog?.kind === "history" && selected && (
        <Dialog open onOpenChange={(o) => !o && setDialog(null)}>
          <DialogContent className="max-h-[90dvh] overflow-y-auto">
            <DialogHeader>
              <DialogTitle>Maintenance history</DialogTitle>
              <DialogDescription>
                {byId(s.items, selected.itemId)?.name ?? "Deleted item"} · reported {selected.reportDate} by {selected.reportedBy}
              </DialogDescription>
            </DialogHeader>
            <ol className="ml-2 space-y-5 border-l pl-5">
              {selected.history.map((h, i) => (
                <li key={`${h.at}-${i}`} className="relative">
                  <span className="absolute -left-[1.55rem] top-1.5 size-2 rounded-full bg-primary" />
                  <div className="flex flex-wrap items-center gap-2">
                    <StatusBadge status={h.status} />
                    <time dateTime={h.at} className="text-xs text-muted-foreground">
                      {new Date(h.at).toLocaleString()}
                    </time>
                  </div>
                  <p className="mt-2 text-sm">{h.note || "—"}</p>
                </li>
              ))}
            </ol>
          </DialogContent>
        </Dialog>
      )}
    </div>
  );
}

function RegisterDialog({ onClose }: { onClose: () => void }) {
  const s = useAppState();
  const [form, setForm] = useState({ itemId: "", reportedBy: "", description: "", reportDate: todayStr(), cost: 0, remarks: "" });
  const [error, setError] = useState("");
  const item = byId(s.items, form.itemId);

  function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    if (!Number.isFinite(form.cost) || form.cost < 0) return setError("Enter a valid repair cost (0 or more).");
    const err = attempt(() => store.reportMaintenance(form));
    if (err) return setError(err);
    toast.success(`Maintenance request registered for ${item?.name}`);
    onClose();
  }

  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="max-h-[90dvh] overflow-y-auto sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle>Register maintenance request</DialogTitle>
          <DialogDescription>One unit is taken out of the store while it is pending or under repair.</DialogDescription>
        </DialogHeader>
        <form onSubmit={save} className="grid gap-4 sm:grid-cols-2">
          <Field id="maintenance-item" label="Item">
            <Choice id="maintenance-item" value={form.itemId} onChange={(itemId) => setForm({ ...form, itemId })} placeholder="Choose an item">
              {s.items.map((e) => (
                <SelectItem key={e.id} value={e.id} disabled={e.quantity < 1}>
                  {e.name} · {e.quantity} in store
                </SelectItem>
              ))}
            </Choice>
          </Field>
          <Field id="maintenance-code" label="Item code">
            <Input id="maintenance-code" readOnly value={item?.code ?? ""} placeholder="Filled in automatically" className="font-mono" />
          </Field>
          <Field id="maintenance-reporter" label="Reported by">
            <Choice id="maintenance-reporter" value={form.reportedBy} onChange={(reportedBy) => setForm({ ...form, reportedBy })} placeholder="Choose an employee">
              {s.employees.map((e) => (
                <SelectItem key={e.id} value={e.name}>
                  {e.name} · {e.code}
                </SelectItem>
              ))}
            </Choice>
          </Field>
          <Field id="maintenance-date" label="Report date">
            <Input id="maintenance-date" type="date" required value={form.reportDate} onChange={(e) => setForm({ ...form, reportDate: e.target.value })} />
          </Field>
          <Field id="maintenance-problem" label="Problem description" wide>
            <Textarea id="maintenance-problem" rows={3} value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} placeholder="What's wrong with it?" />
          </Field>
          <Field id="maintenance-cost" label="Estimated repair cost ($)">
            <Input id="maintenance-cost" type="number" min={0} step="0.01" value={form.cost} onChange={(e) => setForm({ ...form, cost: e.target.valueAsNumber })} />
          </Field>
          <Field id="maintenance-remarks" label="Remarks">
            <Input id="maintenance-remarks" value={form.remarks} onChange={(e) => setForm({ ...form, remarks: e.target.value })} />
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
            <Button type="submit" disabled={!form.itemId || !form.reportedBy}>
              Register request
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}

function UpdateDialog({ record, onClose }: { record: Maintenance; onClose: () => void }) {
  const s = useAppState();
  const [status, setStatus] = useState<MaintenanceStatus>(record.status);
  const [cost, setCost] = useState(record.cost);
  const [remarks, setRemarks] = useState(record.remarks);
  const [error, setError] = useState("");

  function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    if (!Number.isFinite(cost) || cost < 0) return setError("Enter a valid repair cost (0 or more).");
    const err = attempt(() => store.updateMaintenance(record.id, status, cost, remarks));
    if (err) return setError(err);
    toast.success(status === "Repaired" ? "Marked repaired — unit returned to stock" : `Status updated to ${status}`);
    onClose();
  }

  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="max-h-[90dvh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Update maintenance — {byId(s.items, record.itemId)?.name}</DialogTitle>
          <DialogDescription>“Repaired” returns the unit to stock. “Unrepairable” writes it off. Both close the request.</DialogDescription>
        </DialogHeader>
        <form onSubmit={save} className="grid gap-4 sm:grid-cols-2">
          <Field id="maintenance-update-status" label="Status">
            <Choice
              id="maintenance-update-status"
              value={status}
              onChange={(v) => {
                const next = MAINTENANCE_STATUSES.find((x) => x === v);
                if (next) setStatus(next);
              }}
            >
              {MAINTENANCE_STATUSES.map((v) => (
                <SelectItem key={v} value={v}>
                  {v}
                </SelectItem>
              ))}
            </Choice>
          </Field>
          <Field id="maintenance-update-cost" label="Repair cost ($)">
            <Input id="maintenance-update-cost" type="number" min={0} step="0.01" value={cost} onChange={(e) => setCost(e.target.valueAsNumber)} />
          </Field>
          <Field id="maintenance-update-remarks" label="Remarks" wide>
            <Textarea id="maintenance-update-remarks" rows={2} value={remarks} onChange={(e) => setRemarks(e.target.value)} />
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
            <Button type="submit">Save update</Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
