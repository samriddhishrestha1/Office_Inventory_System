export type Role = "Administrator" | "Inventory Officer" | "Employee";
export const ROLES: Role[] = ["Administrator", "Inventory Officer", "Employee"];

export type ItemType = "Fixed Asset" | "Consumable";
export const ITEM_TYPES: ItemType[] = ["Fixed Asset", "Consumable"];

export type StockStatus = "In Stock" | "Low Stock" | "Critical" | "Out of Stock";
export const STOCK_STATUSES: StockStatus[] = ["In Stock", "Low Stock", "Critical", "Out of Stock"];

export type IssueStatus = "Issued" | "Partially Returned" | "Returned" | "Overdue";
export const ISSUE_STATUSES: IssueStatus[] = ["Issued", "Partially Returned", "Returned", "Overdue"];

export type MaintenanceStatus = "Pending" | "Under Repair" | "Repaired" | "Unrepairable";
export const MAINTENANCE_STATUSES: MaintenanceStatus[] = [
  "Pending",
  "Under Repair",
  "Repaired",
  "Unrepairable",
];

export type EmployeeStatus = "Active" | "Inactive";

export interface Category {
  id: string;
  name: string;
  description: string;
}

export interface Item {
  id: string;
  name: string;
  code: string;
  categoryId: string;
  description: string;
  /** Units currently in the store and available to issue. */
  quantity: number;
  minStock: number;
  price: number;
  supplier: string;
  location: string;
  purchaseDate: string;
  type: ItemType;
  updatedAt: string;
}

export interface Department {
  id: string;
  name: string;
}

export interface Employee {
  id: string;
  code: string;
  name: string;
  departmentId: string;
  designation: string;
  email: string;
  contact: string;
  status: EmployeeStatus;
}

export interface User {
  id: string;
  username: string;
  password: string;
  name: string;
  role: Role;
  employeeId: string | null;
}

export interface ReturnEntry {
  id: string;
  /** ISO date (yyyy-mm-dd) of the actual return. */
  date: string;
  quantity: number;
  remarks: string;
  receivedBy: string;
  recordedAt: string;
}

export interface Issue {
  id: string;
  code: string;
  employeeId: string;
  itemId: string;
  quantity: number;
  /** Individual unit tag for fixed assets, e.g. EL-LAP-001-003. */
  assetTag: string | null;
  issueDate: string;
  expectedReturn: string;
  issuedBy: string;
  remarks: string;
  returns: ReturnEntry[];
  /** Set when every issued unit is back. */
  returnedAt?: string;
  returnRemarks?: string;
}

export interface MaintenanceHistory {
  at: string;
  status: MaintenanceStatus;
  note: string;
}

export interface Maintenance {
  id: string;
  itemId: string;
  reportedBy: string;
  description: string;
  reportDate: string;
  status: MaintenanceStatus;
  cost: number;
  remarks: string;
  history: MaintenanceHistory[];
}

export interface Note {
  id: string;
  at: string;
  text: string;
  /** Employee name that should also see this note (e.g. the reporter). */
  audience?: string;
}

export interface Activity {
  id: string;
  at: string;
  text: string;
}

export interface AppState {
  categories: Category[];
  items: Item[];
  departments: Department[];
  employees: Employee[];
  users: User[];
  issues: Issue[];
  maintenance: Maintenance[];
  notes: Note[];
  readIds: string[];
  activities: Activity[];
  sessionUserId: string | null;
  orgName: string;
}

export interface AppNotification {
  id: string;
  kind: "Out of stock" | "Low stock" | "Critical stock" | "Overdue return" | "Maintenance";
  at: string;
  href: string;
  text: string;
}
