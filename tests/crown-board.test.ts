import { DateTime } from "luxon";
import { describe, expect, it } from "vitest";
import {
  addWeekdays,
  crownSchedule,
  crownStepDay,
  firstCrownStep,
  firstCrownStepForCase,
  zocaStepAfterScan,
  intakeLabel,
  crownPathForCase,
  crownPathLabels,
  crownDueSortKey,
  crownSheetDueKey,
  guessCrownPath,
  nextCrownStep,
  sheetIntakePath,
  shownCrownStep,
} from "../src/lib/crown-board";
import { LAB_ZONE } from "../src/lib/scheduling/calendar";

function day(iso: string) {
  const parsed = DateTime.fromISO(iso, { zone: LAB_ZONE });
  if (!parsed.isValid) throw new Error(iso);
  return parsed;
}

describe("crown and bridge schedule", () => {
  it("designs on the second working day and finishes on day 6", () => {
    const monday = day("2026-11-23T12:00:00");
    const schedule = crownSchedule(monday.toJSDate(), monday);
    expect(schedule.received.toISODate()).toBe("2026-11-23");
    expect(schedule.design.toISODate()).toBe("2026-11-24");
    expect(schedule.send.toISODate()).toBe("2026-11-25");
    expect(schedule.due.toISODate()).toBe("2026-11-30");
    expect(crownStepDay("designing", schedule).toISODate()).toBe("2026-11-24");
    expect(crownStepDay("pouring", schedule).toISODate()).toBe("2026-11-23");
    expect(crownStepDay("finish", schedule).toISODate()).toBe("2026-11-30");
  });

  it("skips the weekend when the case arrives on Friday", () => {
    const friday = day("2026-11-27T15:00:00");
    expect(addWeekdays(friday, 1).toISODate()).toBe("2026-11-30");
    expect(crownSchedule(friday.toISO() ?? "", friday).due.toISODate()).toBe("2026-12-04");
  });

  it("starts a digital case at designing and an impression at pouring", () => {
    expect(firstCrownStep("digital")).toBe("designing");
    expect(crownPathLabels("digital")).toEqual(["Designing", "Streamline", "Finish"]);
    expect(crownPathLabels("physical")).toEqual(["Pouring model", "Scanning", "Designing", "Streamline", "Finish"]);
    expect(nextCrownStep("digital", "designing")).toBe("sending");
    expect(nextCrownStep("digital", "sending")).toBe("finish");
    expect(nextCrownStep("physical", "pouring")).toBe("scanning");
    expect(nextCrownStep("physical", "scanning")).toBe("designing");
    expect(firstCrownStepForCase("physical", false)).toBe("pouring");
    expect(firstCrownStepForCase("physical", true)).toBe("designing");
    expect(firstCrownStepForCase("digital", true)).toBe("designing");
    expect(zocaStepAfterScan("pouring", "physical", true)).toBe("designing");
    expect(zocaStepAfterScan("scanning", "physical", true)).toBe("designing");
    expect(zocaStepAfterScan("designing", "physical", true)).toBe("designing");
    expect(zocaStepAfterScan("pouring", "physical", false)).toBe("pouring");
    expect(zocaStepAfterScan(null, "physical", true)).toBeNull();
    expect(nextCrownStep("physical", "done")).toBeNull();
    expect(crownDueSortKey(new Date("2026-12-12T15:00:00Z"))).toBeLessThan(crownDueSortKey(new Date("2026-12-18T15:00:00Z")));
    expect(crownDueSortKey(null)).toBeGreaterThan(crownDueSortKey(new Date("2026-12-12T15:00:00Z")));
    expect(crownSheetDueKey("18 Nov", null)).toBe("2026-11-18");
    expect(crownSheetDueKey("12/7/2026 by 2pm", null)).toBe("2026-12-07");
    expect(crownSheetDueKey("Dec 3 by 10am", null) < crownSheetDueKey("4 Dec", null)).toBe(true);
    expect(crownSheetDueKey("", null)).toBe("9999-99-99");
  });

  it("moves a sent case to finish when the sheet says it is back from Streamline", () => {
    expect(shownCrownStep("away", "Back from Streamline")).toBe("finish");
    expect(shownCrownStep("sending", "at streamline")).toBe("finish");
    expect(shownCrownStep("designing", "Back from Streamline")).toBe("designing");
  });

  it("reads digital and impression from the tracker text", () => {
    expect(guessCrownPath("iTero scan")).toBe("digital");
    expect(guessCrownPath("Physical impression")).toBe("physical");
    expect(guessCrownPath("Crown")).toBeNull();
    expect(sheetIntakePath("Digital")).toBe("digital");
    expect(sheetIntakePath("Impression")).toBe("physical");
    expect(sheetIntakePath("")).toBe("");
    expect(intakeLabel("Digital")).toBe("Digital");
    expect(intakeLabel("Impression")).toBe("Impression");
    expect(intakeLabel("")).toBe("—");
    expect(crownPathForCase("Impression", "iTero scan")).toBe("physical");
    expect(crownPathForCase("", "iTero scan")).toBe("digital");
  });
});
