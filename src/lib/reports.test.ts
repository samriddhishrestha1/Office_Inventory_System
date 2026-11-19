import { describe, expect, it } from "vitest";
import { createSeed } from "@/lib/inventory";
import { buildReport } from "./reports";

const s = createSeed();

describe("reports", () => {
  it("low stock report lists the 6 items at or below minimum", () => {
    const r = buildReport(s, "low");
    expect(r.rows.map((x) => x["Item"]).sort()).toEqual(
      ["A4 Printer Paper (Ream)", "Canon LBP6030 Printer", "HDMI Cable 2m", "HP 85A Toner Cartridge", "Logitech Wireless Mouse", "Stapler with Pins"].sort(),
    );
  });
  it("category report counts 4 electronics items", () => {
    const r = buildReport(s, "category");
    expect(r.rows.find((x) => x["Category"] === "Electronics")?.["Items"]).toBe(4);
  });
  it("issued report only includes outstanding issues, filtered by department", () => {
    expect(buildReport(s, "issued").rows).toHaveLength(5);
    expect(buildReport(s, "issued", { departmentId: "dep-4" }).rows.map((r) => r["Code"]).sort()).toEqual(["ISS-0001", "ISS-0003", "ISS-0005"]);
  });
  it("available stock report excludes the out-of-stock toner", () => {
    expect(buildReport(s, "available").rows.some((r) => r["Item"] === "HP 85A Toner Cartridge")).toBe(false);
    expect(buildReport(s, "available").rows).toHaveLength(13);
  });
  it("return report includes the seeded return of 3 mice", () => {
    const r = buildReport(s, "returns");
    expect(r.rows).toHaveLength(1);
    expect(r.rows[0]?.["Qty Returned"]).toBe(3);
  });
});
