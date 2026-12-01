import ExcelJS from "exceljs";
import { describe, expect, it } from "vitest";
import { officeCode, parseTrackerWorkbook } from "../src/lib/sheet/tracker";

async function workbook() {
  const book = new ExcelJS.Workbook();
  const october = book.addWorksheet("October");
  october.addRow(["Case Number", "Patient Name", "Dental Office", "Pan Number", "Case Type", "Status", "Due Date", "Notes"]);
  october.addRow([new Date(Date.UTC(2026, 9, 1)), "", "", "", "", "", "", ""]);
  october.addRow([44001, "Ada Sample", "Harbourview Dental", "PAN-1", "Nightguard", "Delivered", new Date(Date.UTC(2026, 9, 3)), "Shade A2"]);
  october.addRow([44002, "Ben Sample", "Harbourview Dental", "PAN-2", "Crown", "In Lab", "Due date not mentioned", ""]);
    october.addRow([44002, "Ben Sample", "Harbourview Dental", "PAN-2", "Crown", "Packing", "Oct 6 by 12pm", "Rush note"]);
    october.addRow([44003, "Cara Sample", "Harbourview Dental", "PAN-3", "Nightguard", "Packing", "No due date mentioned / 28 Oct", ""]);
    october.addRow([44004, "Golrokh Sample", "Chaplin Dental", "753", "Nightguard", "In Lab", "Nov10 by 11:30 am", ""]);
    october.addRow([44005, "John Sample", "Kingsview Dental", "586", "Nightguard", "In Lab", "Nov 23by 11am", ""]);
  const pickups = book.addWorksheet("October Pickups");
  pickups.addRow(["October 2nd"]);
  pickups.addRow(["Pickup slip 100"]);
  return Buffer.from(await book.xlsx.writeBuffer());
}

describe("case tracker workbook", () => {
  it("keeps the latest row for a case and reads pickup lines", async () => {
    const parsed = await parseTrackerWorkbook(await workbook());
    expect(parsed.cases.map((row) => row.caseNumber)).toEqual(["44001", "44002", "44003", "44004", "44005"]);
    expect(parsed.cases[2].dueOn).toBe("2026-10-28");
    expect(parsed.cases[3].dueOn).toBe("2026-11-10");
    expect(parsed.cases[3].dueRaw).toBe("Nov10 by 11:30 am");
    expect(parsed.cases[4].dueOn).toBe("2026-11-23");
    expect(parsed.cases[4].dueRaw).toBe("Nov 23by 11am");
    const delivered = parsed.cases[0];
    const open = parsed.cases[1];
    expect(delivered.receivedOn).toBe("2026-10-01");
    expect(delivered.dueOn).toBe("2026-10-03");
    expect(delivered.notes).toBe("Shade A2");
    expect(open.status).toBe("Packing");
    expect(open.dueOn).toBe("2026-10-06");
    expect(parsed.pickups).toHaveLength(1);
    expect(parsed.pickups[0].detail).toBe("Pickup slip 100");
    expect(parsed.pickups[0].pickupOn).toBe("2026-10-02");
    expect(officeCode("Harbourview Dental")).toBe(officeCode("harbourview dental"));
    expect(officeCode("Harbourview Dental")).not.toContain("harbourview");
  });

  it("reads Digital/Impression without moving status or the due date", async () => {
    const book = new ExcelJS.Workbook();
    const november = book.addWorksheet("November");
    november.addRow(["Case Number", "Patient Name", "Dental Office", "Pan Number", "Case Type", "Digital/Impression", "Status", "Due Date", "Notes"]);
    november.addRow([45001, "Ada Sample", "Harbourview Dental", "PAN-1", "Crown", "Digital", "In Lab", "Nov 30", ""]);
    november.addRow([45002, "Ben Sample", "Harbourview Dental", "PAN-2", "Crown", "Impression", "In Lab", "Dec 2", ""]);
    november.addRow([45003, "Cara Sample", "Harbourview Dental", "PAN-3", "Bridge", "", "Packing", "Dec 4", "Shade"]);
    const parsed = await parseTrackerWorkbook(Buffer.from(await book.xlsx.writeBuffer()));
    const digital = parsed.cases.find((row) => row.caseNumber === "45001");
    const impression = parsed.cases.find((row) => row.caseNumber === "45002");
    const blank = parsed.cases.find((row) => row.caseNumber === "45003");
    expect(digital).toMatchObject({ intake: "digital", status: "In Lab", dueOn: "2026-11-30" });
    expect(impression).toMatchObject({ intake: "physical", status: "In Lab", dueOn: "2026-12-02" });
    expect(blank).toMatchObject({ intake: "", status: "Packing", notes: "Shade", dueOn: "2026-12-04" });
  });
});
