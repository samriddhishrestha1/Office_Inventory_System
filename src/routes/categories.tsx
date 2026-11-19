import { useMemo, useState } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { Eye, FolderTree, Pencil, Plus, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { EmptyState, PageHeader } from "@/components/oims/page";
import { Field } from "@/components/oims/field";
import { ConfirmDialog } from "@/components/oims/confirm-dialog";
import { StatusBadge } from "@/components/oims/status-badge";
import { SearchBox } from "@/components/oims/table-tools";
import { attempt, formatMoney, stockStatus, store, useAppState, useCan, type Category } from "@/lib/inventory";

export const Route = createFileRoute("/categories")({
  head: () => ({
    meta: [
      { title: "Categories — Office Inventory Management System" },
      { name: "description", content: "Organise office assets and supplies into categories." },
      { property: "og:title", content: "Categories — Office Inventory Management System" },
      { property: "og:description", content: "Organise office assets and supplies into categories." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: CategoriesPage,
});

function CategoriesPage() {
  const s = useAppState();
  const canEdit = useCan("categories");
  const [q, setQ] = useState("");
  const [editing, setEditing] = useState<Category | "new" | null>(null);
  const [viewing, setViewing] = useState<Category | null>(null);
  const [deleting, setDeleting] = useState<Category | null>(null);

  const stats = (id: string) => {
    const items = s.items.filter((i) => i.categoryId === id);
    return { items, count: items.length, units: items.reduce((t, i) => t + i.quantity, 0), value: items.reduce((t, i) => t + i.quantity * i.price, 0) };
  };
  const rows = useMemo(() => {
    const t = q.trim().toLowerCase();
    return s.categories.filter((c) => !t || c.name.toLowerCase().includes(t) || c.description.toLowerCase().includes(t));
  }, [s.categories, q]);

  function confirmDelete() {
    if (!deleting) return;
    const err = attempt(() => store.deleteCategory(deleting.id));
    if (err) toast.error(err);
    else toast.success(`Deleted category ${deleting.name}`);
    setDeleting(null);
  }

  const viewStats = viewing ? stats(viewing.id) : null;

  return (
    <div>
      <PageHeader
        title="Categories"
        description={`${s.categories.length} categories`}
        actions={
          canEdit && (
            <Button onClick={() => setEditing("new")}>
              <Plus className="size-4" /> Add Category
            </Button>
          )
        }
      />
      <div className="mb-4 max-w-md">
        <SearchBox value={q} onChange={setQ} placeholder="Search categories…" />
      </div>
      {rows.length === 0 ? (
        <div className="rounded-xl border bg-card shadow-card">
          <EmptyState icon={FolderTree} title={q ? "No categories match your search" : "No categories yet"} description={q ? "Try a different name." : "Create a category to organise inventory."} />
        </div>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {rows.map((c) => {
            const st = stats(c.id);
            return (
              <div key={c.id} className="flex flex-col rounded-xl border bg-card p-5 shadow-card">
                <div className="flex items-start gap-3">
                  <div className="grid size-10 shrink-0 place-items-center rounded-lg bg-accent text-accent-foreground">
                    <FolderTree className="size-5" />
                  </div>
                  <div className="min-w-0 flex-1">
                    <h3 className="font-semibold">{c.name}</h3>
                    <p className="text-sm text-muted-foreground">{c.description || "No description"}</p>
                  </div>
                </div>
                <p className="mt-4 text-sm">
                  <span className="font-semibold">{st.count}</span> items · <span className="font-semibold">{st.units}</span> units
                  <span className="text-muted-foreground"> · {formatMoney(st.value)}</span>
                </p>
                <div className="mt-4 flex flex-wrap gap-2 border-t pt-4">
                  <Button variant="outline" size="sm" onClick={() => setViewing(c)}>
                    <Eye className="size-3.5" /> View
                  </Button>
                  <Button variant="ghost" size="sm" asChild>
                    <Link to="/inventory" search={{ category: c.id }}>
                      View items
                    </Link>
                  </Button>
                  {canEdit && (
                    <div className="ml-auto flex gap-1">
                      <Button variant="ghost" size="icon" aria-label={`Edit ${c.name}`} onClick={() => setEditing(c)}>
                        <Pencil className="size-4" />
                      </Button>
                      <Button variant="ghost" size="icon" aria-label={`Delete ${c.name}`} className="text-destructive hover:text-destructive" onClick={() => setDeleting(c)}>
                        <Trash2 className="size-4" />
                      </Button>
                    </div>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {editing && <CategoryForm key={editing === "new" ? "new" : editing.id} category={editing === "new" ? null : editing} onClose={() => setEditing(null)} />}

      <Dialog open={!!viewing} onOpenChange={(o) => !o && setViewing(null)}>
        <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-xl">
          <DialogHeader>
            <DialogTitle>{viewing?.name}</DialogTitle>
            <DialogDescription>{viewing?.description || "No description"}</DialogDescription>
          </DialogHeader>
          {viewStats && (
            <>
              <div className="grid grid-cols-3 gap-3">
                {[
                  ["Items", viewStats.count],
                  ["Units in store", viewStats.units],
                  ["Stock value", formatMoney(viewStats.value)],
                ].map(([l, v]) => (
                  <div key={l} className="rounded-lg border bg-muted/40 p-3">
                    <div className="text-xs text-muted-foreground">{l}</div>
                    <div className="text-lg font-semibold">{v}</div>
                  </div>
                ))}
              </div>
              {viewStats.items.length === 0 ? (
                <p className="text-sm text-muted-foreground">No items in this category yet.</p>
              ) : (
                <ul className="divide-y rounded-lg border text-sm">
                  {viewStats.items.map((i) => (
                    <li key={i.id} className="flex items-center justify-between gap-2 px-3 py-2">
                      <span>
                        {i.name} <span className="font-mono text-xs text-muted-foreground">{i.code}</span>
                      </span>
                      <span className="flex items-center gap-2">
                        <span className="tabular-nums">{i.quantity}</span>
                        <StatusBadge status={stockStatus(i.quantity, i.minStock)} />
                      </span>
                    </li>
                  ))}
                </ul>
              )}
            </>
          )}
        </DialogContent>
      </Dialog>

      <ConfirmDialog
        open={!!deleting}
        title={`Delete ${deleting?.name}?`}
        description="Categories that still contain items can't be deleted — move those items to another category first."
        onConfirm={confirmDelete}
        onCancel={() => setDeleting(null)}
      />
    </div>
  );
}

function CategoryForm({ category, onClose }: { category: Category | null; onClose: () => void }) {
  const [name, setName] = useState(category?.name ?? "");
  const [description, setDescription] = useState(category?.description ?? "");
  const [error, setError] = useState("");
  function save() {
    const input = { name, description: description.trim() };
    const err = attempt(() => (category ? store.updateCategory(category.id, input) : store.addCategory(input)));
    if (err) return setError(err);
    toast.success(category ? `Saved ${name}` : `Added category ${name}`);
    onClose();
  }
  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>{category ? "Edit category" : "Add category"}</DialogTitle>
        </DialogHeader>
        <form
          className="space-y-4"
          onSubmit={(e) => {
            e.preventDefault();
            save();
          }}
        >
          <Field id="cat-name" label="Name" error={error}>
            <Input
              id="cat-name"
              value={name}
              onChange={(e) => {
                setName(e.target.value);
                setError("");
              }}
            />
          </Field>
          <Field id="cat-desc" label="Description">
            <Textarea id="cat-desc" rows={2} value={description} onChange={(e) => setDescription(e.target.value)} />
          </Field>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={onClose}>
              Cancel
            </Button>
            <Button type="submit">{category ? "Save changes" : "Add category"}</Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
