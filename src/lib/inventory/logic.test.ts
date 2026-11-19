import { describe, expect, it } from "vitest";
import { createSeed } from "./seed";
import { actions, canAccess, issueStatus, isLowStock, outstanding, stockStatus, notificationsFor, byId } from "./logic";
import type { AppState } from "./types";

const as = (userId: string): AppState => ({ ...createSeed(), sessionUserId: userId });
const ADMIN = "usr-1";
const OFFICER = "usr-2";
const EMPLOYEE = "usr-3";
const qty = (s: AppState, id: string) => byId(s.items, id)!.quantity;
const issueInput = (over: Partial<Parameters<typeof actions.issue>[1]> = {}) => ({
  employeeId: "emp-2", itemId: "itm-11", quantity: 3, issueDate: "2026-11-18", expectedReturn: "", issuedBy: "", remarks: "", ...over,
});

describe("stock status", () => {
  it("flags items at or below the minimum as low stock", () => {
    expect(isLowStock({ quantity: 12, minStock: 12 })).toBe(true);
    expect(isLowStock({ quantity: 13, minStock: 12 })).toBe(false);
    expect(stockStatus(0, 6)).toBe("Out of Stock");
    expect(stockStatus(12, 15)).toBe("Low Stock");
    expect(stockStatus(20, 10)).toBe("In Stock");
  });
  it("becomes low stock automatically after stock is used", () => {
    let s = as(OFFICER);
    s = actions.adjustStock(s, "itm-11", -10); // 20 -> 10, min 10
    expect(isLowStock(byId(s.items, "itm-11")!)).toBe(true);
  });
});

describe("issue and return", () => {
  it("issuing reduces available stock", () => {
    const s = actions.issue(as(OFFICER), issueInput());
    expect(qty(s, "itm-11")).toBe(17);
    expect(s.issues[0]!.code).toBe("ISS-0007");
  });
  it("cannot issue more than available", () => {
    expect(() => actions.issue(as(OFFICER), issueInput({ quantity: 21 }))).toThrow("Only 20 available");
  });
  it("fixed assets are issued one unit at a time with a unique tag", () => {
    const s = actions.issue(as(OFFICER), issueInput({ itemId: "itm-1", quantity: 1 }));
    expect(s.issues[0]!.assetTag).toBe("EL-LAP-001-003");
    expect(() => actions.issue(as(OFFICER), issueInput({ itemId: "itm-1", quantity: 2 }))).toThrow("one unit at a time");
  });
  it("cannot issue to an inactive employee", () => {
    expect(() => actions.issue(as(OFFICER), issueInput({ employeeId: "emp-8" }))).toThrow("inactive");
  });
  it("partial then full return restores stock and updates status", () => {
    let s = actions.issue(as(OFFICER), issueInput());
    const id = s.issues[0]!.id;
    s = actions.recordReturn(s, id, { quantity: 1, date: "2026-11-18", remarks: "" });
    expect(qty(s, "itm-11")).toBe(18);
    expect(issueStatus(byId(s.issues, id)!, "2026-11-18")).toBe("Partially Returned");
    expect(() => actions.recordReturn(s, id, { quantity: 3, date: "2026-11-18", remarks: "" })).toThrow("Only 2 units are still out");
    s = actions.recordReturn(s, id, { quantity: 2, date: "2026-11-18", remarks: "" });
    expect(qty(s, "itm-11")).toBe(20);
    expect(outstanding(byId(s.issues, id)!)).toBe(0);
    expect(issueStatus(byId(s.issues, id)!)).toBe("Returned");
    expect(() => actions.recordReturn(s, id, { quantity: 1, date: "2026-11-18", remarks: "" })).toThrow("already been fully returned");
  });
  it("past expected return date shows Overdue", () => {
    const s = as(ADMIN);
    expect(issueStatus(byId(s.issues, "iss-2")!, "2026-11-18")).toBe("Overdue");
  });
});

describe("maintenance", () => {
  it("units under repair leave the store and come back when repaired", () => {
    let s = actions.reportMaintenance(as(OFFICER), { itemId: "itm-6", reportedBy: "Anita Karki", description: "Lock broken", reportDate: "2026-11-18", cost: 0, remarks: "" });
    expect(qty(s, "itm-6")).toBe(8);
    const id = s.maintenance[0]!.id;
    s = actions.updateMaintenance(s, id, "Under Repair", 10, "");
    expect(qty(s, "itm-6")).toBe(8);
    s = actions.updateMaintenance(s, id, "Repaired", 20, "Fixed");
    expect(qty(s, "itm-6")).toBe(9);
    expect(() => actions.updateMaintenance(s, id, "Pending", 0, "")).toThrow("closed");
  });
  it("unrepairable units stay out of stock", () => {
    let s = actions.reportMaintenance(as(OFFICER), { itemId: "itm-6", reportedBy: "X", description: "Bent", reportDate: "2026-11-18", cost: 0, remarks: "" });
    s = actions.updateMaintenance(s, s.maintenance[0]!.id, "Unrepairable", 0, "");
    expect(qty(s, "itm-6")).toBe(8);
  });
});

describe("categories", () => {
  it("cannot delete a category used by items", () => {
    expect(() => actions.deleteCategory(as(ADMIN), "electronics")).toThrow("used by 4 items");
    expect(actions.deleteCategory(as(ADMIN), "other").categories.some((c) => c.id === "other")).toBe(false);
  });
});

describe("roles", () => {
  it("employees cannot change inventory or issue items", () => {
    expect(() => actions.adjustStock(as(EMPLOYEE), "itm-11", 5)).toThrow("not allowed");
    expect(() => actions.issue(as(EMPLOYEE), issueInput())).toThrow("not allowed");
  });
  it("officers cannot manage categories, employees or users", () => {
    expect(() => actions.addCategory(as(OFFICER), { name: "New", description: "" })).toThrow("not allowed");
    expect(() => actions.deleteUser(as(OFFICER), "usr-3")).toThrow("not allowed");
  });
  it("page access follows the role", () => {
    expect(canAccess("Employee", "/inventory")).toBe(false);
    expect(canAccess("Employee", "/my-items")).toBe(true);
    expect(canAccess("Inventory Officer", "/settings")).toBe(false);
    expect(canAccess("Inventory Officer", "/employees/emp-1")).toBe(false);
    expect(canAccess("Administrator", "/employees/emp-1")).toBe(true);
  });
  it("employees only see their own overdue notifications", () => {
    let s = as(EMPLOYEE);
    const n = notificationsFor(s, byId(s.users, EMPLOYEE)!, "2027-12-31");
    expect(n.every((x) => x.kind === "Overdue return" || x.kind === "Maintenance")).toBe(true);
    expect(n.filter((x) => x.kind === "Overdue return")).toHaveLength(1); // iss-1 only (iss-5 has no due date)
    s = as(ADMIN);
    expect(notificationsFor(s, byId(s.users, ADMIN)!, "2026-11-18").some((x) => x.kind === "Out of stock")).toBe(true);
  });
});
