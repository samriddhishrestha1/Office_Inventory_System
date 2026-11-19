import { useMemo, useState } from "react";
import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { Boxes, Download, Eye, MoreHorizontal, PackagePlus, Pencil, Plus, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { PageHeader, EmptyState } from "@/components/oims/page";
import { StatusBadge } from "@/components/oims/status-badge";
import { ConfirmDialog } from "@/components/oims/confirm-dialog";
import { DataTable, Pager, SearchBox, SortHead, Td, Th, Toolbar, sortBy, usePagination, useSort } from "@/components/oims/table-tools";
import { ItemDetailsDialog, ItemFormDialog, StockDialog } from "@/components/oims/item-dialogs";
import { exportCsv, exportExcel } from "@/lib/export";
import {
  ITEM_TYPES,
  STOCK_STATUSES,
  attempt,
  byId,
  formatMoney,
  stockStatus,
  store,
  useAppState,
  useCan,
  type Item,
} from "@/lib/inventory";

interface InventorySearch {
  q?: string | undefined;
  new?: boolean | undefined;
  category?: string | undefined;
  status?: string | undefined;
}

export const Route = createFileRoute("/inventory")({
  head: () => ({
    meta: [
      { title: "Inventory — Office Inventory Management System" },
      { name: "description", content: "Browse, add, edit and track every office asset and supply." },
      { property: "og:title", content: "Inventory — Office Inventory Management System" },
      { property: "og:description", content: "Browse, add, edit and track every office asset and supply." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  validateSearch: (s: Record<string, unknown>): InventorySearch => ({
    q: typeof s["q"] === "string" && s["q"] ? s["q"] : undefined,
    new: s["new"] === true || s["new"] === 1 || s["new"] === "1" || s["new"] === "true" ? true : undefined,
    category: typeof s["category"] === "string" && s["category"] ? s["category"] : undefined,
    status: typeof s["status"] === "string" && s["status"] ? s["status"] : undefined,
  }),
  component: InventoryPage,
});

type SortKey = "name" | "code" | "category" | "quantity" | "minStock" | "price" | "updatedAt";

function InventoryPage() {
  const s = useAppState();
  const search = Route.useSearch();
  const navigate = useNavigate({ from: "/inventory" });
  const canEdit = useCan("inventory");
  const [q, setQ] = useState(search.q ?? "");
  const [lastQ, setLastQ] = useState(search.q);
  const [category, setCategory] = useState(search.category ?? "all");
  const [status, setStatus] = useState(search.status ?? "all");
  const [type, setType] = useState("all");
  const { sort, toggle } = useSort<SortKey>({ key: "name", dir: "asc" });
  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<Item | null>(null);
  const [viewing, setViewing] = useState<Item | null>(null);
  const [stockItem, setStockItem] = useState<Item | null>(null);
  const [deleting, setDeleting] = useState<Item | null>(null);

  // Header search navigates here with ?q=; keep the box in sync.
  if (search.q !== lastQ) {
    setLastQ(search.q);
    setQ(search.q ?? "");
  }
  // ?new=1 (dashboard quick action) opens the add form; closing clears it.
  const addFromLink = !!search.new && canEdit;
  const closeForm = () => {
    setFormOpen(false);
    if (search.new) void navigate({ search: (p) => ({ ...p, new: undefined }), replace: true });
  };

  const catName = (id: string) => byId(s.categories, id)?.name ?? "—";
  const rows = useMemo(() => {
    const term = q.trim().toLowerCase();
    const filtered = s.items.filter(
      (i) =>
        (!term || [i.name, i.code, i.supplier, i.location].some((v) => v.toLowerCase().includes(term))) &&
        (category === "all" || i.categoryId === category) &&
        (status === "all" || stockStatus(i.quantity, i.minStock) === status || (status === "low" && i.quantity <= i.minStock)) &&
        (type === "all" || i.type === type),
    );
    const get: Record<SortKey, (i: Item) => string | number> = {
      name: (i) => i.name.toLowerCase(),
      code: (i) => i.code,
      category: (i) => catName(i.categoryId),
      quantity: (i) => i.quantity,
      minStock: (i) => i.minStock,
      price: (i) => i.price,
      updatedAt: (i) => i.updatedAt,
    };
    return sortBy(filtered, get[sort.key], sort.dir);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [s.items, s.categories, q, category, status, type, sort]);
  const pg = usePagination(rows, 8, `${q}|${category}|${status}|${type}`);

  const exportRows = () =>
    rows.map((i) => ({
      "Item Name": i.name,
      "Item Code": i.code,
      Category: catName(i.categoryId),
      Type: i.type,
      Quantity: i.quantity,
      "Minimum Stock": i.minStock,
      Status: stockStatus(i.quantity, i.minStock),
      "Unit Price": i.price,
      Supplier: i.supplier,
      Location: i.location,
      "Purchase Date": i.purchaseDate,
      "Last Updated": new Date(i.updatedAt).toLocaleDateString(),
    }));

  function confirmDelete() {
    if (!deleting) return;
    const err = attempt(() => store.deleteItem(deleting.id));
    if (err) toast.error(err);
    else toast.success(`Deleted ${deleting.name}`);
    setDeleting(null);
  }

  const filtersOn = q || category !== "all" || status !== "all" || type !== "all";

  return (
    <div>
      <PageHeader
        title="Inventory Items"
        description={`${s.items.length} items across ${s.categories.length} categories`}
        actions={
          <>
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button variant="outline" disabled={rows.length === 0}>
                  <Download className="size-4" /> Export
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end">
                <DropdownMenuItem onClick={() => exportCsv("inventory", exportRows())}>CSV file</DropdownMenuItem>
                <DropdownMenuItem onClick={() => exportExcel("inventory", "Inventory", exportRows())}>Excel file</DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
            {canEdit && (
              <Button
                onClick={() => {
                  setEditing(null);
                  setFormOpen(true);
                }}
              >
                <Plus className="size-4" /> Add Item
              </Button>
            )}
          </>
        }
      />
      <div className="rounded-xl border bg-card shadow-card">
        <Toolbar>
          <SearchBox value={q} onChange={setQ} placeholder="Search name, code, supplier, location…" />
          <Select value={category} onValueChange={setCategory}>
            <SelectTrigger className="w-full sm:w-48" aria-label="Filter by category">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All categories</SelectItem>
              {s.categories.map((c) => (
                <SelectItem key={c.id} value={c.id}>
                  {c.name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          <Select value={status} onValueChange={setStatus}>
            <SelectTrigger className="w-full sm:w-40" aria-label="Filter by stock status">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All statuses</SelectItem>
              <SelectItem value="low">Needs reorder</SelectItem>
              {STOCK_STATUSES.map((st) => (
                <SelectItem key={st} value={st}>
                  {st}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          <Select value={type} onValueChange={setType}>
            <SelectTrigger className="w-full sm:w-36" aria-label="Filter by item type">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All types</SelectItem>
              {ITEM_TYPES.map((t) => (
                <SelectItem key={t} value={t}>
                  {t}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </Toolbar>
        <DataTable
          head={
            <>
              <SortHead label="Item Name" k="name" sort={sort} onSort={toggle} />
              <SortHead label="Item Code" k="code" sort={sort} onSort={toggle} />
              <SortHead label="Category" k="category" sort={sort} onSort={toggle} />
              <SortHead label="Quantity" k="quantity" sort={sort} onSort={toggle} />
              <SortHead label="Min Stock" k="minStock" sort={sort} onSort={toggle} />
              <Th>Status</Th>
              <SortHead label="Unit Price" k="price" sort={sort} onSort={toggle} />
              <Th>Supplier</Th>
              <Th>Location</Th>
              <SortHead label="Last Updated" k="updatedAt" sort={sort} onSort={toggle} />
              <Th className="text-right">Actions</Th>
            </>
          }
        >
          {pg.slice.map((i) => (
            <tr key={i.id}>
              <Td className="min-w-[180px]">
                <button className="text-left font-medium hover:underline" onClick={() => setViewing(i)}>
                  {i.name}
                </button>
                <div className="text-xs text-muted-foreground">{i.type}</div>
              </Td>
              <Td className="whitespace-nowrap font-mono text-xs">{i.code}</Td>
              <Td>{catName(i.categoryId)}</Td>
              <Td className="font-semibold tabular-nums">{i.quantity}</Td>
              <Td className="tabular-nums">{i.minStock}</Td>
              <Td>
                <StatusBadge status={stockStatus(i.quantity, i.minStock)} />
              </Td>
              <Td className="tabular-nums">{formatMoney(i.price)}</Td>
              <Td className="min-w-[140px]">{i.supplier}</Td>
              <Td className="min-w-[120px]">{i.location}</Td>
              <Td className="whitespace-nowrap text-muted-foreground">{new Date(i.updatedAt).toLocaleDateString()}</Td>
              <Td className="text-right">
                <DropdownMenu>
                  <DropdownMenuTrigger asChild>
                    <Button variant="ghost" size="icon" aria-label={`Actions for ${i.name}`}>
                      <MoreHorizontal className="size-4" />
                    </Button>
                  </DropdownMenuTrigger>
                  <DropdownMenuContent align="end">
                    <DropdownMenuItem onClick={() => setViewing(i)}>
                      <Eye className="size-4" /> View details
                    </DropdownMenuItem>
                    {canEdit && (
                      <>
                        <DropdownMenuItem onClick={() => setStockItem(i)}>
                          <PackagePlus className="size-4" /> Update stock
                        </DropdownMenuItem>
                        <DropdownMenuItem
                          onClick={() => {
                            setEditing(i);
                            setFormOpen(true);
                          }}
                        >
                          <Pencil className="size-4" /> Edit
                        </DropdownMenuItem>
                        <DropdownMenuSeparator />
                        <DropdownMenuItem className="text-destructive focus:text-destructive" onClick={() => setDeleting(i)}>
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
        {rows.length === 0 && (
          <EmptyState
            icon={Boxes}
            title={filtersOn ? "No items match your filters" : "No inventory items yet"}
            description={filtersOn ? "Try a different search term or clear the filters." : "Add your first asset or supply to get started."}
            action={
              filtersOn ? (
                <Button
                  variant="outline"
                  onClick={() => {
                    setQ("");
                    setCategory("all");
                    setStatus("all");
                    setType("all");
                  }}
                >
                  Clear filters
                </Button>
              ) : undefined
            }
          />
        )}
        <Pager {...pg} />
      </div>

      <ItemFormDialog open={formOpen || addFromLink} item={addFromLink ? null : editing} onClose={closeForm} />
      <ItemDetailsDialog item={viewing ? (byId(s.items, viewing.id) ?? null) : null} onClose={() => setViewing(null)} />
      <StockDialog item={stockItem ? (byId(s.items, stockItem.id) ?? null) : null} onClose={() => setStockItem(null)} />
      <ConfirmDialog
        open={!!deleting}
        title={`Delete ${deleting?.name}?`}
        description="This permanently removes the item. Items with issue or maintenance history can't be deleted — set their quantity to 0 instead."
        onConfirm={confirmDelete}
        onCancel={() => setDeleting(null)}
      />
    </div>
  );
}
