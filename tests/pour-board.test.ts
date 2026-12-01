import { describe, expect, it } from "vitest";
import { caseIsNightguard, caseOnStefanFeed, groupPoursByFinishDay, impressionBenchLabel, nextPourMark, pourCaseIsDone, pourDurationLabel, pourWorkMinutes, type PourClock } from "../src/lib/pour-board";

describe("nightguard pour timing", () => {
  it("treats nightguards as Stefan's cases", () => {
    expect(caseIsNightguard("Nightguard")).toBe(true);
    expect(caseIsNightguard("Night Guard")).toBe(true);
    expect(caseIsNightguard("NG design")).toBe(true);
    expect(caseIsNightguard("Proform")).toBe(false);
    expect(caseIsNightguard("Crown")).toBe(false);
    expect(caseIsNightguard("Sports Mouthguards")).toBe(false);
    expect(caseOnStefanFeed("physical")).toBe(true);
    expect(caseOnStefanFeed("Impression")).toBe(false);
    expect(caseOnStefanFeed("digital")).toBe(false);
    expect(caseOnStefanFeed("")).toBe(false);
  });

  it("measures the time between start and finish", () => {
    const start = new Date("2026-11-27T15:00:00Z");
    const finish = new Date("2026-11-27T16:24:00Z");
    expect(pourDurationLabel(start, finish)).toBe("1h 24m");
    expect(pourDurationLabel(start, new Date("2026-11-27T15:42:00Z"))).toBe("42 min");
  });

  it("groups finished pours by the lab day", () => {
    const days = groupPoursByFinishDay([
      { started_at: new Date("2026-11-27T16:00:00Z"), finished_at: new Date("2026-11-27T17:00:00Z") },
      { started_at: new Date("2026-11-27T18:00:00Z"), finished_at: new Date("2026-11-27T19:30:00Z") },
      { started_at: new Date("2026-11-26T16:00:00Z"), finished_at: new Date("2026-11-26T16:40:00Z") },
    ]);
    expect(days.map((day) => day.label)).toEqual(["Friday 27 November 2026", "Thursday 26 November 2026"]);
    expect(days[0]?.rows).toHaveLength(2);
    expect(days[0]?.rows[0]?.finished_at).toEqual(new Date("2026-11-27T19:30:00Z"));
    expect(days[0]?.total).toBe("2h 30m");
    expect(days[1]?.total).toBe("40 min");
  });

  it("walks pouring, articulation, and scan one step at a time", () => {
    const blank: PourClock = {
      pour_started_at: null,
      pour_finished_at: null,
      articulate_started_at: null,
      articulate_finished_at: null,
      scan_started_at: null,
      scan_finished_at: null,
      started_at: null,
      finished_at: null,
    };
    expect(nextPourMark(blank)?.label).toBe("Start pouring");
    expect(nextPourMark({ ...blank, pour_started_at: new Date(), started_at: new Date() })?.label).toBe("Finish pouring");
    expect(nextPourMark({
      ...blank,
      pour_started_at: new Date("2026-12-01T15:00:00Z"),
      pour_finished_at: new Date("2026-12-01T15:20:00Z"),
      started_at: new Date("2026-12-01T15:00:00Z"),
    })?.label).toBe("Start articulation");
    const finished = {
      ...blank,
      pour_started_at: new Date("2026-12-01T15:00:00Z"),
      pour_finished_at: new Date("2026-12-01T15:20:00Z"),
      articulate_started_at: new Date("2026-12-01T15:25:00Z"),
      articulate_finished_at: new Date("2026-12-01T15:40:00Z"),
      scan_started_at: new Date("2026-12-01T15:41:00Z"),
      scan_finished_at: new Date("2026-12-01T15:55:00Z"),
      started_at: new Date("2026-12-01T15:00:00Z"),
      finished_at: new Date("2026-12-01T15:55:00Z"),
    };
    expect(nextPourMark(finished)).toBeNull();
    expect(pourCaseIsDone(finished)).toBe(true);
    expect(pourWorkMinutes(finished)).toBe(49);
    expect(pourCaseIsDone({ ...blank, finished_at: new Date(), pour_started_at: null })).toBe(true);
    expect(nextPourMark({ ...blank, finished_at: new Date(), pour_started_at: null })).toBeNull();
  });

  it("tells Negar and Zoca where Stefan left the impression", () => {
    const blank: PourClock = {
      pour_started_at: null,
      pour_finished_at: null,
      articulate_started_at: null,
      articulate_finished_at: null,
      scan_started_at: null,
      scan_finished_at: null,
      started_at: null,
      finished_at: null,
    };
    expect(impressionBenchLabel(null)).toBe("With Stefan");
    expect(impressionBenchLabel({ ...blank, pour_started_at: new Date() })).toBe("Pouring");
    expect(impressionBenchLabel({ ...blank, pour_started_at: new Date(), pour_finished_at: new Date() })).toBe("Poured");
    expect(impressionBenchLabel({
      ...blank,
      pour_started_at: new Date(),
      pour_finished_at: new Date(),
      articulate_started_at: new Date(),
    })).toBe("Articulating");
    expect(impressionBenchLabel({
      ...blank,
      pour_started_at: new Date(),
      pour_finished_at: new Date(),
      articulate_started_at: new Date(),
      articulate_finished_at: new Date(),
    })).toBe("Articulated");
    expect(impressionBenchLabel({
      ...blank,
      pour_started_at: new Date(),
      pour_finished_at: new Date(),
      articulate_started_at: new Date(),
      articulate_finished_at: new Date(),
      scan_started_at: new Date(),
    })).toBe("Scanning");
    expect(impressionBenchLabel({
      ...blank,
      pour_started_at: new Date(),
      scan_finished_at: new Date(),
      finished_at: new Date(),
    })).toBe("Scanning done");
  });
});
