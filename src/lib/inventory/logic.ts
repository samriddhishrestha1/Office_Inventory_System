import type {
  AppNotification,
  AppState,
  Category,
  Employee,
  Issue,
  IssueStatus,
  Item,
  MaintenanceStatus,
  Role,
  StockStatus,
  User,
} from "./types";

// ---------- Access control ----------

const ADMIN: Role[] = ["Administrator"];
const STAFF: Role[] = ["Administrator", "Inventory Officer"];
const EVERYONE: Role[] = ["Administrator", "Inventory Officer", "Employee"];

/** Which roles may open each page. Longest matching prefix wins. */
export const PAGE_ACCESS: Record<string, Role[]> = {
  "/": STAFF,
  "/inventory": STAFF,
  "/categories": ADMIN,
  "/employees": ADMIN,
  "/issue-return": STAFF,
  "/maintenance": STAFF,
  "/stock-alerts": STAFF,
  "/reports": STAFF,
  "/settings": ADMIN,
  "/my-items": EVERYONE,
};

export function canAccess(role: Role, pathname: string): boolean {
  const key = Object.keys(PAGE_ACCESS)
    .filter((p) => (p === "/" ? pathname === "/" : pathname === p || pathname.startsWith(p + "/")))
    .sort((a, b) => b.length - a.length)[0];
  return !!key && (PAGE_ACCESS[key] ?? []).includes(role);
}

export const homeFor = (role: Role) => (role === "Employee" ? "/my-items" : "/");

/** Which roles may perform each kind of change. Enforced inside every action. */
export const ACTION_ACCESS = {
  inventory: STAFF,
  categories: ADMIN,
  employees: ADMIN,
  issues: STAFF,
  maintenance: STAFF,
  users: ADMIN,
  settings: ADMIN,
} satisfies Record<string, Role[]>;
export type Permission = keyof typeof ACTION_ACCESS;

export function can(user: User | null | undefined, perm: Permission) {
  return !!user && ACTION_ACCESS[perm].includes(user.role);
}

// ---------- Small helpers ----------

export const nowIso = () => new Date().toISOString();
export const todayStr = () => toDateStr(new Date());
export function toDateStr(d: Date) {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}
export const uid = () => Math.random().toString(36).slice(2, 10);
export const fail = (msg: string): never => {
  throw new Error(msg);
};
export const byId = <T extends { id: string }>(list: T[], id: string | null | undefined) =>
  list.find((x) => x.id === id);

export const formatMoney = (n: number) =>
  `$${n.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

// ---------- Stock rules ----------

/** Existing stock rule: at or below minimum is low; at or below half the minimum is critical. */
export function stockStatus(quantity: number, minStock: number): StockStatus {
  if (quantity <= 0) return "Out of Stock";
  if (quantity <= Math.floor(minStock / 2)) return "Critical";
  if (quantity <= minStock) return "Low Stock";
  return "In Stock";
}

/** Any item whose available quantity is at or below its minimum level needs attention. */
export const isLowStock = (item: Pick<Item, "quantity" | "minStock">) => item.quantity <= item.minStock;

/** Units still out with the employee for an issue record. */
export const outstanding = (issue: Issue) =>
  issue.quantity - issue.returns.reduce((s, r) => s + r.quantity, 0);
export const returnedQty = (issue: Issue) => issue.returns.reduce((s, r) => s + r.quantity, 0);

export function issueStatus(issue: Issue, today = todayStr()): IssueStatus {
  const left = outstanding(issue);
  if (left <= 0) return "Returned";
  if (issue.expectedReturn && issue.expectedReturn < today) return "Overdue";
  if (left < issue.quantity) return "Partially Returned";
  return "Issued";
}

const OUT_OF_STORE: MaintenanceStatus[] = ["Pending", "Under Repair", "Unrepairable"];
const isOut = (s: MaintenanceStatus | null) => !!s && OUT_OF_STORE.includes(s);
/** How the store quantity changes when a maintenance record moves between statuses. */
export const maintenanceStockDelta = (from: MaintenanceStatus | null, to: MaintenanceStatus) =>
  Number(isOut(from)) - Number(isOut(to));

export function issuedUnits(state: AppState, itemId: string) {
  return state.issues.filter((i) => i.itemId === itemId).reduce((s, i) => s + outstanding(i), 0);
}
export function repairUnits(state: AppState, itemId: string) {
  return state.maintenance.filter(
    (m) => m.itemId === itemId && (m.status === "Pending" || m.status === "Under Repair"),
  ).length;
}

export function validateIssueQty(item: Item, qty: number): string | null {
  if (!Number.isInteger(qty) || qty <= 0) return "Quantity must be a whole number above 0";
  if (item.quantity <= 0) return "This item is out of stock";
  if (item.type === "Fixed Asset" && qty !== 1) return "Fixed assets are issued one unit at a time";
  if (qty > item.quantity) return `Only ${item.quantity} available`;
  return null;
}

/** Next free unit tag for a fixed asset, e.g. EL-LAP-001-003. */
export function nextAssetTag(code: string, totalUnits: number, used: string[]) {
  for (let n = 1; n <= Math.max(totalUnits, used.length + 1); n++) {
    const tag = `${code}-${String(n).padStart(3, "0")}`;
    if (!used.includes(tag)) return tag;
  }
  return null;
}

// ---------- Notifications ----------

export function notificationsFor(state: AppState, user: User | null, today = todayStr()): AppNotification[] {
  if (!user) return [];
  const isEmployee = user.role === "Employee";
  const list: AppNotification[] = state.issues
    .filter((i) => issueStatus(i, today) === "Overdue" && (!isEmployee || i.employeeId === user.employeeId))
    .map((i) => ({
      id: `od-${i.id}-${outstanding(i)}`,
      kind: "Overdue return" as const,
      at: i.expectedReturn,
      href: isEmployee ? "/my-items" : "/issue-return",
      text: `${byId(state.items, i.itemId)?.name ?? "Item"} (${i.code}) issued to ${byId(state.employees, i.employeeId)?.name ?? "employee"} was due ${i.expectedReturn}`,
    }));

  if (!isEmployee) {
    state.items.filter(isLowStock).forEach((it) => {
      const st = stockStatus(it.quantity, it.minStock);
      list.push({
        id: `st-${it.id}-${it.quantity}`,
        kind: st === "Out of Stock" ? "Out of stock" : st === "Critical" ? "Critical stock" : "Low stock",
        at: it.updatedAt,
        href: "/stock-alerts",
        text: st === "Out of Stock" ? `${it.name} is out of stock (min ${it.minStock})` : `${it.name} — ${it.quantity} left (min ${it.minStock})`,
      });
    });
  }

  state.notes
    .filter((n) => !isEmployee || (n.audience && n.audience === user.name))
    .slice(0, 15)
    .forEach((n) =>
      list.push({
        id: n.id,
        kind: "Maintenance",
        at: n.at,
        href: isEmployee ? "/my-items" : "/maintenance",
        text: n.text.replace(/^Maintenance: /, ""),
      }),
    );

  return list.sort((a, b) => (a.at < b.at ? 1 : -1));
}

// ---------- Actions (pure reducers; every one checks the signed-in role) ----------

export const sessionUser = (s: AppState) => byId(s.users, s.sessionUserId) ?? null;

function requirePerm(s: AppState, perm: Permission): User {
  const u = sessionUser(s);
  if (!u) fail("Please sign in again");
  if (!can(u, perm)) fail(`Your role (${u!.role}) is not allowed to do this`);
  return u!;
}

const log = (s: AppState, text: string) => [{ id: uid(), at: nowIso(), text }, ...s.activities].slice(0, 80);
const nextCode = (codes: string[], prefix: string, pad: number) =>
  `${prefix}${String(Math.max(0, ...codes.map((c) => Number(c.slice(prefix.length)) || 0)) + 1).padStart(pad, "0")}`;

export type ItemInput = Omit<Item, "id" | "updatedAt">;

function validateItem(s: AppState, input: ItemInput, id?: string) {
  if (!input.name.trim()) fail("Item name is required");
  if (!input.code.trim()) fail("Item code is required");
  if (s.items.some((i) => i.id !== id && i.code.trim().toLowerCase() === input.code.trim().toLowerCase()))
    fail(`Item code ${input.code} is already used`);
  if (!byId(s.categories, input.categoryId)) fail("Choose a category");
  if (!Number.isInteger(input.quantity) || input.quantity < 0) fail("Quantity must be a whole number, 0 or more");
  if (!Number.isInteger(input.minStock) || input.minStock < 0) fail("Minimum stock must be a whole number, 0 or more");
  if (!(input.price >= 0)) fail("Unit price cannot be negative");
}

export const actions = {
  login(s: AppState, username: string, password: string): AppState | null {
    const u = s.users.find((x) => x.username.toLowerCase() === username.trim().toLowerCase() && x.password === password);
    return u ? { ...s, sessionUserId: u.id } : null;
  },
  logout: (s: AppState): AppState => ({ ...s, sessionUserId: null }),

  addItem(s: AppState, input: ItemInput): AppState {
    requirePerm(s, "inventory");
    validateItem(s, input);
    const item: Item = { ...input, name: input.name.trim(), code: input.code.trim(), id: uid(), updatedAt: nowIso() };
    return { ...s, items: [item, ...s.items], activities: log(s, `Added item: ${item.name}`) };
  },
  updateItem(s: AppState, id: string, input: ItemInput): AppState {
    requirePerm(s, "inventory");
    const old = byId(s.items, id) ?? fail("Item not found");
    validateItem(s, input, id);
    if (old.type !== input.type && issuedUnits(s, id) > 0)
      fail("Item type can't change while units are issued — record their return first");
    return {
      ...s,
      items: s.items.map((i) => (i.id === id ? { ...input, name: input.name.trim(), code: input.code.trim(), id, updatedAt: nowIso() } : i)),
      activities: log(s, `Edited item: ${input.name}`),
    };
  },
  deleteItem(s: AppState, id: string): AppState {
    requirePerm(s, "inventory");
    const it = byId(s.items, id) ?? fail("Item not found");
    if (issuedUnits(s, id) > 0) fail("This item is currently issued — record its return first");
    if (s.issues.some((i) => i.itemId === id) || s.maintenance.some((m) => m.itemId === id))
      fail("This item has issue or maintenance history, so it can't be deleted. Set its quantity to 0 instead.");
    return { ...s, items: s.items.filter((i) => i.id !== id), activities: log(s, `Deleted item: ${it.name}`) };
  },
  adjustStock(s: AppState, id: string, delta: number): AppState {
    requirePerm(s, "inventory");
    const it = byId(s.items, id) ?? fail("Item not found");
    if (!Number.isInteger(delta) || delta === 0) fail("Enter a whole number above 0");
    if (it.quantity + delta < 0) fail(`Only ${it.quantity} available`);
    const quantity = it.quantity + delta;
    return {
      ...s,
      items: s.items.map((i) => (i.id === id ? { ...i, quantity, updatedAt: nowIso() } : i)),
      activities: log(s, `Stock updated: ${it.name} → ${quantity}`),
    };
  },

  addCategory(s: AppState, input: Omit<Category, "id">): AppState {
    requirePerm(s, "categories");
    if (!input.name.trim()) fail("Category name is required");
    if (s.categories.some((c) => c.name.trim().toLowerCase() === input.name.trim().toLowerCase()))
      fail("A category with this name already exists");
    return { ...s, categories: [...s.categories, { ...input, name: input.name.trim(), id: uid() }], activities: log(s, `Added category: ${input.name}`) };
  },
  updateCategory(s: AppState, id: string, input: Omit<Category, "id">): AppState {
    requirePerm(s, "categories");
    if (!byId(s.categories, id)) fail("Category not found");
    if (!input.name.trim()) fail("Category name is required");
    if (s.categories.some((c) => c.id !== id && c.name.trim().toLowerCase() === input.name.trim().toLowerCase()))
      fail("A category with this name already exists");
    return { ...s, categories: s.categories.map((c) => (c.id === id ? { ...input, name: input.name.trim(), id } : c)), activities: log(s, `Edited category: ${input.name}`) };
  },
  deleteCategory(s: AppState, id: string): AppState {
    requirePerm(s, "categories");
    const c = byId(s.categories, id) ?? fail("Category not found");
    const used = s.items.filter((i) => i.categoryId === id).length;
    if (used > 0) fail(`${c.name} is used by ${used} item${used === 1 ? "" : "s"} — move them to another category first`);
    return { ...s, categories: s.categories.filter((x) => x.id !== id), activities: log(s, `Deleted category: ${c.name}`) };
  },

  addEmployee(s: AppState, input: Omit<Employee, "id" | "code">): AppState {
    requirePerm(s, "employees");
    validateEmployee(s, input);
    const code = nextCode(s.employees.map((e) => e.code), "EMP-", 3);
    return { ...s, employees: [...s.employees, { ...input, name: input.name.trim(), id: uid(), code }], activities: log(s, `Registered employee: ${input.name}`) };
  },
  updateEmployee(s: AppState, id: string, input: Omit<Employee, "id" | "code">): AppState {
    requirePerm(s, "employees");
    if (!byId(s.employees, id)) fail("Employee not found");
    validateEmployee(s, input, id);
    return {
      ...s,
      employees: s.employees.map((e) => (e.id === id ? { ...e, ...input, name: input.name.trim() } : e)),
      activities: log(s, `Updated employee: ${input.name}`),
    };
  },
  deleteEmployee(s: AppState, id: string): AppState {
    requirePerm(s, "employees");
    const e = byId(s.employees, id) ?? fail("Employee not found");
    if (s.issues.some((i) => i.employeeId === id)) fail(`${e.name} has issue history — mark them Inactive instead`);
    if (s.users.some((u) => u.employeeId === id)) fail(`${e.name} has a login account — remove it in Settings first`);
    return { ...s, employees: s.employees.filter((x) => x.id !== id), activities: log(s, `Removed employee: ${e.name}`) };
  },

  issue(
    s: AppState,
    input: { employeeId: string; itemId: string; quantity: number; issueDate: string; expectedReturn: string; issuedBy: string; remarks: string },
  ): AppState {
    const user = requirePerm(s, "issues");
    const item = byId(s.items, input.itemId) ?? fail("Choose an item");
    const emp = byId(s.employees, input.employeeId) ?? fail("Choose an employee");
    if (emp.status !== "Active") fail("Cannot issue to an inactive employee");
    if (!input.issueDate) fail("Enter the issue date");
    if (input.expectedReturn && input.expectedReturn < input.issueDate) fail("Expected return can't be before the issue date");
    const err = validateIssueQty(item, input.quantity);
    if (err) fail(err);
    let assetTag: string | null = null;
    if (item.type === "Fixed Asset") {
      const used = s.issues.filter((i) => i.itemId === item.id && outstanding(i) > 0 && i.assetTag).map((i) => i.assetTag!);
      assetTag = nextAssetTag(item.code, item.quantity + used.length, used) ?? fail("No free asset unit");
    }
    const record: Issue = {
      ...input,
      issuedBy: input.issuedBy.trim() || user.name,
      remarks: input.remarks.trim(),
      id: uid(),
      code: nextCode(s.issues.map((i) => i.code), "ISS-", 4),
      assetTag,
      returns: [],
    };
    return {
      ...s,
      issues: [record, ...s.issues],
      items: s.items.map((i) => (i.id === item.id ? { ...i, quantity: i.quantity - input.quantity, updatedAt: nowIso() } : i)),
      activities: log(s, `Issued ${item.name}${assetTag ? ` (${assetTag})` : ""} ×${input.quantity} to ${emp.name}`),
    };
  },
  recordReturn(s: AppState, issueId: string, input: { quantity: number; date: string; remarks: string }): AppState {
    const user = requirePerm(s, "issues");
    const rec = byId(s.issues, issueId) ?? fail("Issue record not found");
    const left = outstanding(rec);
    if (left <= 0) fail("This issue has already been fully returned");
    if (!Number.isInteger(input.quantity) || input.quantity <= 0) fail("Returned quantity must be a whole number above 0");
    if (input.quantity > left) fail(`Only ${left} unit${left === 1 ? " is" : "s are"} still out`);
    if (!input.date) fail("Enter the return date");
    if (input.date < rec.issueDate) fail("Return date can't be before the issue date");
    const item = byId(s.items, rec.itemId);
    const entry = { id: uid(), date: input.date, quantity: input.quantity, remarks: input.remarks.trim(), receivedBy: user.name, recordedAt: nowIso() };
    const full = input.quantity === left;
    return {
      ...s,
      issues: s.issues.map((i) =>
        i.id === issueId
          ? { ...i, returns: [...i.returns, entry], ...(full ? { returnedAt: nowIso(), returnRemarks: entry.remarks } : {}) }
          : i,
      ),
      items: s.items.map((i) => (i.id === rec.itemId ? { ...i, quantity: i.quantity + input.quantity, updatedAt: nowIso() } : i)),
      activities: log(s, `${full ? "Returned" : "Partly returned"} ${item?.name ?? "item"} ×${input.quantity} (${rec.code})`),
    };
  },

  reportMaintenance(s: AppState, input: { itemId: string; reportedBy: string; description: string; reportDate: string; cost: number; remarks: string }): AppState {
    requirePerm(s, "maintenance");
    const item = byId(s.items, input.itemId) ?? fail("Choose an item");
    if (!input.reportedBy.trim()) fail("Enter who reported the problem");
    if (!input.description.trim()) fail("Describe the problem");
    if (!input.reportDate) fail("Enter the report date");
    if (!(input.cost >= 0)) fail("Repair cost cannot be negative");
    if (item.quantity < 1) fail("No unit of this item is in the store to send for maintenance");
    const id = uid();
    return {
      ...s,
      maintenance: [
        { ...input, reportedBy: input.reportedBy.trim(), description: input.description.trim(), id, status: "Pending", history: [{ at: nowIso(), status: "Pending", note: input.description.trim() }] },
        ...s.maintenance,
      ],
      items: s.items.map((i) => (i.id === item.id ? { ...i, quantity: i.quantity + maintenanceStockDelta(null, "Pending"), updatedAt: nowIso() } : i)),
      notes: [{ id: `n-${id}-0`, at: nowIso(), text: `Maintenance: ${item.name} reported by ${input.reportedBy}`, audience: input.reportedBy.trim() }, ...s.notes],
      activities: log(s, `Reported damage: ${item.name}`),
    };
  },
  updateMaintenance(s: AppState, id: string, status: MaintenanceStatus, cost: number, remarks: string): AppState {
    requirePerm(s, "maintenance");
    const rec = byId(s.maintenance, id) ?? fail("Record not found");
    if (rec.status === "Repaired" || rec.status === "Unrepairable") fail("This record is closed");
    if (!(cost >= 0)) fail("Repair cost cannot be negative");
    const delta = maintenanceStockDelta(rec.status, status);
    const item = byId(s.items, rec.itemId);
    return {
      ...s,
      maintenance: s.maintenance.map((m) =>
        m.id === id ? { ...m, status, cost, remarks, history: [...m.history, { at: nowIso(), status, note: remarks || status }] } : m,
      ),
      items: s.items.map((i) => (i.id === rec.itemId && delta ? { ...i, quantity: i.quantity + delta, updatedAt: nowIso() } : i)),
      notes:
        status !== rec.status
          ? [{ id: `n-${id}-${rec.history.length}`, at: nowIso(), text: `Maintenance: ${item?.name} is now ${status}`, audience: rec.reportedBy }, ...s.notes]
          : s.notes,
      activities: log(s, `Maintenance ${item?.name}: ${status}`),
    };
  },

  addUser(s: AppState, input: Omit<User, "id">): AppState {
    requirePerm(s, "users");
    validateUser(s, input);
    return { ...s, users: [...s.users, { ...input, username: input.username.trim(), id: uid() }], activities: log(s, `Created user: ${input.username}`) };
  },
  updateUser(s: AppState, id: string, input: Omit<User, "id">): AppState {
    const me = requirePerm(s, "users");
    validateUser(s, input, id);
    if (id === me.id && input.role !== "Administrator") fail("You can't remove your own administrator role");
    return { ...s, users: s.users.map((u) => (u.id === id ? { ...input, username: input.username.trim(), id } : u)), activities: log(s, `Updated user: ${input.username}`) };
  },
  deleteUser(s: AppState, id: string): AppState {
    requirePerm(s, "users");
    if (id === s.sessionUserId) fail("You cannot delete your own account");
    const u = byId(s.users, id) ?? fail("User not found");
    return { ...s, users: s.users.filter((x) => x.id !== id), activities: log(s, `Deleted user: ${u.username}`) };
  },
  setOrgName(s: AppState, name: string): AppState {
    requirePerm(s, "settings");
    if (!name.trim()) fail("Organisation name is required");
    return { ...s, orgName: name.trim() };
  },
  markRead(s: AppState, ids: string[]): AppState {
    return { ...s, readIds: Array.from(new Set([...s.readIds, ...ids])).slice(-500) };
  },
};

function validateEmployee(s: AppState, e: Omit<Employee, "id" | "code">, id?: string) {
  if (!e.name.trim()) fail("Full name is required");
  if (!byId(s.departments, e.departmentId)) fail("Choose a department");
  if (!e.designation.trim()) fail("Designation is required");
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(e.email.trim())) fail("Enter a valid email address");
  if (s.employees.some((x) => x.id !== id && x.email.toLowerCase() === e.email.trim().toLowerCase()))
    fail("Another employee already uses this email");
  if (e.contact && !/^[+\d][\d\s-]{6,}$/.test(e.contact.trim())) fail("Enter a valid contact number");
}

function validateUser(s: AppState, u: Omit<User, "id">, id?: string) {
  if (!u.username.trim()) fail("Username is required");
  if (!/^[a-zA-Z0-9._-]+$/.test(u.username.trim())) fail("Username can only use letters, numbers, dots, dashes and underscores");
  if (u.password.length < 6) fail("Password must be at least 6 characters");
  if (!u.name.trim()) fail("Display name is required");
  if (u.role === "Employee" && !u.employeeId) fail("Link employee accounts to an employee record");
  if (u.employeeId && !byId(s.employees, u.employeeId)) fail("Linked employee not found");
  if (s.users.some((x) => x.id !== id && x.username.toLowerCase() === u.username.trim().toLowerCase()))
    fail("Username already taken");
}
