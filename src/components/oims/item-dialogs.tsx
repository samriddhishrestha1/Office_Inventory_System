import { useEffect, useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Field } from "./field";
import { StatusBadge } from "./status-badge";
import { DetailRow } from "./page";
import {
  ITEM_TYPES,
  attempt,
  byId,
  formatMoney,
  issueStatus,
  issuedUnits,
  outstanding,
  repairUnits,
  stockStatus,
  store,
  todayStr,
  useAppState,
  type Item,
  type ItemInput,
  type ItemType,
} from "@/lib/inventory";

const blank = (categoryId = ""): ItemInput => ({
  name: "",
  code: "",
  categoryId,
  description: "",
  quantity: 0,
  minStock: 0,
  price: 0,
  supplier: "",
  location: "",
  purchaseDate: todayStr(),
  type: "Consumable",
});

/** Add / edit inventory item. Pass item=null to add, an Item to edit; open controls visibility. */
export function ItemFormDialog({ open, item, onClose }: { open: boolean; item: Item | null; onClose: () => void }) {
  const s = useAppState();
  const [form, setForm] = useState<ItemInput>(blank());
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!open) return;
    setError("");
    setSaving(false);
    if (item) {
      const { id: _id, updatedAt: _u, ...rest } = item;
      setForm(rest);
    } else setForm(blank(s.categories[0]?.id));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, item]);

  const set = <K extends keyof ItemInput>(k: K, v: ItemInput[K]) => {
    setForm((f) => ({ ...f, [k]: v }));
    setError("");
  };

  function save() {
    setSaving(true);
    const err = attempt(() => (item ? store.updateItem(item.id, form) : store.addItem(form)));
    setSaving(false);
    if (err) return setError(err);
    toast.success(item ? `Saved changes to ${form.name}` : `Added ${form.name} to inventory`);
    onClose();
  }

  return (
    <Dialog open={open} onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle>{item ? `Edit item — ${item.name}` : "Add inventory item"}</DialogTitle>
          <DialogDescription>Items at or below their minimum stock level are flagged as low stock automatically.</DialogDescription>
        </DialogHeader>
        <form
          className="grid gap-4 sm:grid-cols-2"
          onSubmit={(e) => {
            e.preventDefault();
            save();
          }}
        >
          <Field id="name" label="Item name">
            <Input id="name" value={form.name} onChange={(e) => set("name", e.target.value)} placeholder="e.g. Dell Latitude 5440 Laptop" />
          </Field>
          <Field id="code" label="Item code">
            <Input id="code" value={form.code} onChange={(e) => set("code", e.target.value.toUpperCase())} placeholder="e.g. EL-LAP-015" className="font-mono" />
          </Field>
          <Field id="cat" label="Category">
            <Select value={form.categoryId} onValueChange={(v) => set("categoryId", v)}>
              <SelectTrigger id="cat">
                <SelectValue placeholder="Choose a category" />
              </SelectTrigger>
              <SelectContent>
                {s.categories.map((c) => (
                  <SelectItem key={c.id} value={c.id}>
                    {c.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </Field>
          <div className="space-y-1.5">
            <Label>Item type</Label>
            <div className="grid grid-cols-2 gap-2">
              {ITEM_TYPES.map((t: ItemType) => (
                <Button key={t} type="button" variant={form.type === t ? "default" : "outline"} onClick={() => set("type", t)}>
                  {t}
                </Button>
              ))}
            </div>
            <p className="text-xs text-muted-foreground">
              {form.type === "Fixed Asset" ? "Laptops, printers, chairs — each unit is tracked with its own tag." : "Paper, pens, toner — issued in quantities."}
            </p>
          </div>
          <Field id="desc" label="Description" wide>
            <Textarea id="desc" rows={2} value={form.description} onChange={(e) => set("description", e.target.value)} placeholder="Model, specifications or notes" />
          </Field>
          <Field id="qty" label="Quantity in store">
            <Input id="qty" type="number" min={0} value={form.quantity} onChange={(e) => set("quantity", e.target.valueAsNumber)} />
          </Field>
          <Field id="min" label="Minimum stock level">
            <Input id="min" type="number" min={0} value={form.minStock} onChange={(e) => set("minStock", e.target.valueAsNumber)} />
          </Field>
          <Field id="price" label="Unit price ($)">
            <Input id="price" type="number" min={0} step="0.01" value={form.price} onChange={(e) => set("price", e.target.valueAsNumber)} />
          </Field>
          <Field id="pdate" label="Purchase date">
            <Input id="pdate" type="date" value={form.purchaseDate} onChange={(e) => set("purchaseDate", e.target.value)} />
          </Field>
          <Field id="sup" label="Supplier">
            <Input id="sup" value={form.supplier} onChange={(e) => set("supplier", e.target.value)} />
          </Field>
          <Field id="loc" label="Storage location">
            <Input id="loc" value={form.location} onChange={(e) => set("location", e.target.value)} />
          </Field>
          {error && <p className="text-sm text-destructive sm:col-span-2">{error}</p>}
          <DialogFooter className="sm:col-span-2">
            <Button type="button" variant="outline" onClick={onClose}>
              Cancel
            </Button>
            <Button type="submit" disabled={saving}>
              {saving ? "Saving…" : item ? "Save changes" : "Add item"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

/** Record a purchase (+) or usage/removal (−) for an item. */
export function StockDialog({ item, onClose }: { item: Item | null; onClose: () => void }) {
  const [mode, setMode] = useState<"in" | "out">("in");
  const [qty, setQty] = useState(1);
  const [error, setError] = useState("");
  useEffect(() => {
    setMode("in");
    setQty(1);
    setError("");
  }, [item]);

  function save() {
    if (!item) return;
    if (!Number.isInteger(qty) || qty <= 0) return setError("Enter a whole number above 0");
    const err = attempt(() => store.adjustStock(item.id, mode === "in" ? qty : -qty));
    if (err) return setError(err);
    toast.success(mode === "in" ? `Recorded purchase of ${qty} — ${item.name}` : `Removed ${qty} from stock — ${item.name}`);
    onClose();
  }

  return (
    <Dialog open={!!item} onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Update stock — {item?.name}</DialogTitle>
          <DialogDescription>
            Current quantity: <b className="text-foreground">{item?.quantity}</b> (minimum {item?.minStock})
          </DialogDescription>
        </DialogHeader>
        <div className="grid grid-cols-2 gap-2">
          <Button variant={mode === "in" ? "default" : "outline"} onClick={() => setMode("in")}>
            New purchase (+)
          </Button>
          <Button variant={mode === "out" ? "default" : "outline"} onClick={() => setMode("out")}>
            Remove / used (−)
          </Button>
        </div>
        <Field id="adj-qty" label="Quantity" error={error}>
          <Input
            id="adj-qty"
            type="number"
            min={1}
            value={qty}
            onChange={(e) => {
              setQty(e.target.valueAsNumber);
              setError("");
            }}
          />
        </Field>
        {item && Number.isInteger(qty) && qty > 0 && (
          <p className="text-xs text-muted-foreground">
            New quantity will be {Math.max(0, item.quantity + (mode === "in" ? qty : -qty))} —{" "}
            {stockStatus(Math.max(0, item.quantity + (mode === "in" ? qty : -qty)), item.minStock)}
          </p>
        )}
        <DialogFooter>
          <Button variant="outline" onClick={onClose}>
            Cancel
          </Button>
          <Button onClick={save}>Save</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

/** Full item record with availability breakdown, current holders and repair history. */
export function ItemDetailsDialog({ item, onClose }: { item: Item | null; onClose: () => void }) {
  const s = useAppState();
  if (!item) return <Dialog open={false} />;
  const issued = issuedUnits(s, item.id);
  const repair = repairUnits(s, item.id);
  const holders = s.issues.filter((i) => i.itemId === item.id && outstanding(i) > 0);
  const repairs = s.maintenance.filter((m) => m.itemId === item.id);
  return (
    <Dialog open={!!item} onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle className="flex flex-wrap items-center gap-2">
            {item.name} <StatusBadge status={stockStatus(item.quantity, item.minStock)} />
          </DialogTitle>
          <DialogDescription className="font-mono">{item.code}</DialogDescription>
        </DialogHeader>
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          {[
            ["Available", item.quantity],
            ["Issued", issued],
            ["Under repair", repair],
            ["Total held", item.quantity + issued + repair],
          ].map(([l, v]) => (
            <div key={l} className="rounded-lg border bg-muted/40 p-3">
              <div className="text-xs text-muted-foreground">{l}</div>
              <div className="text-xl font-semibold tabular-nums">{v}</div>
            </div>
          ))}
        </div>
        <div className="grid gap-x-6 sm:grid-cols-2">
          <div>
            <DetailRow label="Category">{byId(s.categories, item.categoryId)?.name ?? "—"}</DetailRow>
            <DetailRow label="Type">
              <StatusBadge status={item.type} />
            </DetailRow>
            <DetailRow label="Minimum stock">{item.minStock}</DetailRow>
            <DetailRow label="Unit price">{formatMoney(item.price)}</DetailRow>
          </div>
          <div>
            <DetailRow label="Supplier">{item.supplier || "—"}</DetailRow>
            <DetailRow label="Location">{item.location || "—"}</DetailRow>
            <DetailRow label="Purchase date">{item.purchaseDate || "—"}</DetailRow>
            <DetailRow label="Last updated">{new Date(item.updatedAt).toLocaleString()}</DetailRow>
          </div>
        </div>
        {item.description && <p className="rounded-lg bg-muted/40 p-3 text-sm">{item.description}</p>}
        <div>
          <h4 className="mb-2 text-sm font-semibold">Currently issued to</h4>
          {holders.length === 0 ? (
            <p className="text-sm text-muted-foreground">No units are issued right now.</p>
          ) : (
            <ul className="divide-y rounded-lg border text-sm">
              {holders.map((h) => (
                <li key={h.id} className="flex flex-wrap items-center justify-between gap-2 px-3 py-2">
                  <span>
                    {byId(s.employees, h.employeeId)?.name ?? "—"}
                    {h.assetTag && <span className="ml-2 font-mono text-xs text-muted-foreground">{h.assetTag}</span>}
                  </span>
                  <span className="flex items-center gap-2 text-muted-foreground">
                    ×{outstanding(h)} · {h.code} <StatusBadge status={issueStatus(h)} />
                  </span>
                </li>
              ))}
            </ul>
          )}
        </div>
        <div>
          <h4 className="mb-2 text-sm font-semibold">Maintenance history</h4>
          {repairs.length === 0 ? (
            <p className="text-sm text-muted-foreground">No maintenance records.</p>
          ) : (
            <ul className="divide-y rounded-lg border text-sm">
              {repairs.map((m) => (
                <li key={m.id} className="flex flex-wrap items-center justify-between gap-2 px-3 py-2">
                  <span>
                    {m.description} <span className="text-xs text-muted-foreground">· {m.reportDate}</span>
                  </span>
                  <StatusBadge status={m.status} />
                </li>
              ))}
            </ul>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}
