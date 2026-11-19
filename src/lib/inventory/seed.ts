import type { AppState, Item, Employee, ItemType } from "./types";

// Seed data mirrors the original Office Orbit Inventory demo exactly.
export const STORAGE_KEY = "oims-v2";
const BASE = Date.parse("2026-11-18T09:00:00Z");
const daysAgo = (d: number) => new Date(BASE - d * 864e5).toISOString();
const dateAgo = (d: number) => daysAgo(d).slice(0, 10);

const item = (
  n: number,
  name: string,
  code: string,
  categoryId: string,
  quantity: number,
  minStock: number,
  price: number,
  supplier: string,
  location: string,
  type: ItemType,
): Item => ({
  id: `itm-${n}`,
  name,
  code,
  categoryId,
  description: "",
  quantity,
  minStock,
  price,
  supplier,
  location,
  purchaseDate: dateAgo(200 - n * 9),
  type,
  updatedAt: daysAgo(n % 7),
});

const employee = (
  n: number,
  name: string,
  dep: number,
  designation: string,
  contact: string,
  status: Employee["status"] = "Active",
): Employee => {
  const [first, last] = name.toLowerCase().split(" ");
  return {
    id: `emp-${n}`,
    code: `EMP-${String(n).padStart(3, "0")}`,
    name,
    departmentId: `dep-${dep}`,
    designation,
    email: `${first}.${last}@institution.edu`,
    contact,
    status,
  };
};

export function createSeed(): AppState {
  return {
    categories: (
      [
      ["electronics", "Electronics", "Computers, projectors and devices"],
      ["furniture", "Furniture", "Desks, chairs and cabinets"],
      ["supplies", "Office Supplies", "Stationery and daily supplies"],
      ["accessories", "Computer Accessories", "Mice, keyboards, cables"],
      ["printing", "Printing Supplies", "Paper, toner and ink"],
      ["other", "Other", "Miscellaneous items"],
      ] as const
    ).map(([id, name, description]) => ({ id, name, description })),
    items: [
      item(1, "Dell Latitude 5440 Laptop", "EL-LAP-001", "electronics", 22, 5, 1150, "Dell Technologies", "IT Store Room A", "Fixed Asset"),
      item(2, "HP ProDesk 400 Desktop", "EL-DSK-002", "electronics", 17, 4, 820, "HP Inc.", "IT Store Room A", "Fixed Asset"),
      item(3, "Epson EB-X51 Projector", "EL-PRJ-003", "electronics", 4, 2, 640, "Epson Nepal", "AV Room", "Fixed Asset"),
      item(4, "Canon LBP6030 Printer", "EL-PRN-004", "electronics", 2, 2, 210, "Canon Distributors", "Admin Block, Shelf 2", "Fixed Asset"),
      item(5, "Ergonomic Office Chair", "FU-CHR-005", "furniture", 42, 10, 145, "Comfort Furnishers", "Warehouse B", "Fixed Asset"),
      item(6, "Steel Filing Cabinet", "FU-CAB-006", "furniture", 9, 3, 260, "Comfort Furnishers", "Warehouse B", "Fixed Asset"),
      item(7, "Logitech Wireless Mouse", "CA-MOU-007", "accessories", 12, 15, 18, "Logitech Partners", "IT Store Room A", "Consumable"),
      item(8, "Logitech K120 Keyboard", "CA-KEY-008", "accessories", 30, 10, 15, "Logitech Partners", "IT Store Room A", "Consumable"),
      item(9, "A4 Printer Paper (Ream)", "PS-PAP-009", "printing", 8, 40, 5.5, "Paper World Supplies", "Stationery Store", "Consumable"),
      item(10, "HP 85A Toner Cartridge", "PS-TON-010", "printing", 0, 6, 72, "HP Inc.", "Stationery Store", "Consumable"),
      item(11, "Ballpoint Pens (Box of 50)", "OS-PEN-011", "supplies", 20, 10, 9, "Stationery Hub", "Stationery Store", "Consumable"),
      item(12, "Stapler with Pins", "OS-STP-012", "supplies", 12, 12, 6, "Stationery Hub", "Stationery Store", "Consumable"),
      item(13, "Whiteboard Markers (Pack)", "OS-MRK-013", "supplies", 35, 15, 4, "Stationery Hub", "Stationery Store", "Consumable"),
      item(14, "HDMI Cable 2m", "CA-HDM-014", "accessories", 4, 10, 7, "Cable Mart", "AV Room", "Consumable"),
    ],
    departments: ["Administration", "Finance", "IT Department", "Academics", "Human Resources", "Library"].map(
      (name, i) => ({ id: `dep-${i + 1}`, name }),
    ),
    employees: [
      employee(1, "John Doe", 1, "Office Manager", "+977 9800000001"),
      employee(2, "Anita Karki", 2, "Accountant", "+977 9800000002"),
      employee(3, "Rajesh Thapa", 3, "System Administrator", "+977 9800000003"),
      employee(4, "Sita Gurung", 4, "Lecturer", "+977 9800000004"),
      employee(5, "Bikash Rai", 4, "Senior Lecturer", "+977 9800000005"),
      employee(6, "Priya Sharma", 5, "HR Officer", "+977 9800000006"),
      employee(7, "Manoj Adhikari", 6, "Librarian", "+977 9800000007"),
      employee(8, "Kiran Basnet", 3, "IT Support Technician", "+977 9800000008", "Inactive"),
    ],
    users: [
      { id: "usr-1", username: "admin", password: "admin123", name: "John Doe", role: "Administrator", employeeId: "emp-1" },
      { id: "usr-2", username: "officer", password: "officer123", name: "Rajesh Thapa", role: "Inventory Officer", employeeId: "emp-3" },
      { id: "usr-3", username: "employee", password: "employee123", name: "Sita Gurung", role: "Employee", employeeId: "emp-4" },
    ],
    issues: [
      { id: "iss-1", code: "ISS-0001", employeeId: "emp-4", itemId: "itm-1", quantity: 1, assetTag: "EL-LAP-001-001", issueDate: dateAgo(40), expectedReturn: dateAgo(-60), issuedBy: "Rajesh Thapa", remarks: "Teaching laptop", returns: [] },
      { id: "iss-2", code: "ISS-0002", employeeId: "emp-2", itemId: "itm-1", quantity: 1, assetTag: "EL-LAP-001-002", issueDate: dateAgo(30), expectedReturn: dateAgo(5), issuedBy: "Rajesh Thapa", remarks: "Audit season", returns: [] },
      { id: "iss-3", code: "ISS-0003", employeeId: "emp-5", itemId: "itm-3", quantity: 1, assetTag: "EL-PRJ-003-001", issueDate: dateAgo(12), expectedReturn: dateAgo(2), issuedBy: "John Doe", remarks: "Seminar hall", returns: [] },
      { id: "iss-4", code: "ISS-0004", employeeId: "emp-6", itemId: "itm-2", quantity: 1, assetTag: "EL-DSK-002-001", issueDate: dateAgo(90), expectedReturn: dateAgo(-200), issuedBy: "John Doe", remarks: "", returns: [] },
      { id: "iss-5", code: "ISS-0005", employeeId: "emp-4", itemId: "itm-11", quantity: 2, assetTag: null, issueDate: dateAgo(8), expectedReturn: "", issuedBy: "Rajesh Thapa", remarks: "Exam duty", returns: [] },
      {
        id: "iss-6", code: "ISS-0006", employeeId: "emp-7", itemId: "itm-7", quantity: 3, assetTag: null, issueDate: dateAgo(20), expectedReturn: dateAgo(10), issuedBy: "Rajesh Thapa", remarks: "Library PCs",
        returnedAt: daysAgo(11), returnRemarks: "Good condition",
        returns: [{ id: "ret-1", date: dateAgo(11), quantity: 3, remarks: "Good condition", receivedBy: "Rajesh Thapa", recordedAt: daysAgo(11) }],
      },
    ],
    maintenance: [
      {
        id: "mnt-1", itemId: "itm-4", reportedBy: "Anita Karki", description: "Paper jam and roller noise", reportDate: dateAgo(6), status: "Under Repair", cost: 35, remarks: "Sent to Canon service centre",
        history: [
          { at: daysAgo(6), status: "Pending", note: "Reported" },
          { at: daysAgo(4), status: "Under Repair", note: "Sent to Canon service centre" },
        ],
      },
      {
        id: "mnt-2", itemId: "itm-3", reportedBy: "Bikash Rai", description: "Lamp flickering", reportDate: dateAgo(3), status: "Pending", cost: 0, remarks: "",
        history: [{ at: daysAgo(3), status: "Pending", note: "Reported" }],
      },
      {
        id: "mnt-3", itemId: "itm-5", reportedBy: "Priya Sharma", description: "Broken armrest", reportDate: dateAgo(25), status: "Repaired", cost: 18, remarks: "Armrest replaced",
        history: [
          { at: daysAgo(25), status: "Pending", note: "Reported" },
          { at: daysAgo(20), status: "Repaired", note: "Armrest replaced" },
        ],
      },
    ],
    notes: [{ id: "n-mnt-1", at: daysAgo(4), text: "Maintenance: Canon LBP6030 Printer is now Under Repair" }],
    readIds: [],
    activities: [
      { id: "a1", at: daysAgo(0.1), text: "Stock updated: A4 Printer Paper (Ream) → 8" },
      { id: "a2", at: daysAgo(0.6), text: "Issued Ballpoint Pens (Box of 50) ×2 to Sita Gurung" },
      { id: "a3", at: daysAgo(1.2), text: "Edited item: Dell Latitude 5440 Laptop" },
      { id: "a4", at: daysAgo(2), text: "Stock updated: HP 85A Toner Cartridge → 0" },
    ],
    sessionUserId: null,
    orgName: "Kathmandu Institute of Management",
  };
}

/** Upgrades records saved by the earlier version (no partial-return history). */
export function normalizeState(raw: Partial<AppState>): AppState {
  const seed = createSeed();
  const s = { ...seed, ...raw } as AppState;
  s.issues = (s.issues ?? []).map((i) => {
    if (Array.isArray(i.returns)) return i;
    const returns = i.returnedAt
      ? [{ id: `ret-${i.id}`, date: i.returnedAt.slice(0, 10), quantity: i.quantity, remarks: i.returnRemarks ?? "", receivedBy: "", recordedAt: i.returnedAt }]
      : [];
    return { ...i, returns };
  });
  s.items = s.items.map((i) => ({ ...i, description: i.description ?? "" }));
  s.users = s.users.map((u) => ({ ...u, employeeId: u.employeeId ?? null }));
  return s;
}
