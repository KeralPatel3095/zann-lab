import { DateTime } from "luxon";
import { PRODUCT_OWNERS, ownerEmailForCaseType } from "./product-routing";
import { LAB_ZONE } from "./scheduling/calendar";

/** Ana, Keral, and Parneet can open Zoca's list with her. */
const crownDeskEmails = new Set([
  "keral.patel@zann-lab.test",
  "ana.bogdanovic@zann-lab.test",
  "parneet.kaur@zann-lab.test",
]);

export type CrownPath = "digital" | "physical";
export type CrownStep = "pouring" | "scanning" | "designing" | "sending" | "away" | "finish" | "done";

const digitalSteps: CrownStep[] = ["designing", "sending", "away", "finish", "done"];
const physicalSteps: CrownStep[] = ["pouring", "scanning", "designing", "sending", "away", "finish", "done"];

export const crownStepLabels: Record<CrownStep, string> = {
  pouring: "Pouring model",
  scanning: "Scanning",
  designing: "Designing",
  sending: "Sending to Streamline",
  away: "At Streamline",
  finish: "Finish the crown",
  done: "Finished",
};

export const crownAdvanceLabels: Record<Exclude<CrownStep, "done">, string> = {
  pouring: "Poured",
  scanning: "Scanned",
  designing: "Designed",
  sending: "Sent to Streamline",
  away: "Received back",
  finish: "Finished",
};

export function caseIsZocaProduct(caseType: string | null | undefined) {
  return ownerEmailForCaseType(caseType) === PRODUCT_OWNERS.zoca;
}

export function canSeeCrownBoard(actor: { email: string; role: string }) {
  if (actor.role !== "technician") return true;
  return (actor.email ?? "").trim().toLowerCase() === PRODUCT_OWNERS.zoca;
}

export function canRunCrownStep(actor: { email: string }) {
  const email = (actor.email ?? "").trim().toLowerCase();
  return email === PRODUCT_OWNERS.zoca || crownDeskEmails.has(email);
}

/** Digital or Impression, as written in the tracker column. Blank stays blank. */
export function intakeLabel(value: string | null | undefined) {
  const path = sheetIntakePath(value);
  if (path === "physical") return "Impression";
  if (path === "digital") return "Digital";
  return "—";
}

/** The tracker column Digital/Impression. Blank means the sheet has not chosen yet. */
export function sheetIntakePath(value: string | null | undefined): CrownPath | "" {
  const text = (value ?? "").trim().toLowerCase();
  if (!text || text === "digital/impression") return "";
  const impression = /\bimpressions?\b|\bphysical\b|\bpvs\b|\balginate\b/.test(text);
  const digital = /\bdigital\b/.test(text);
  if (impression && !digital) return "physical";
  if (digital && !impression) return "digital";
  return "";
}

/** Sheet choice wins. Notes are only used when the Digital/Impression cell is empty. */
export function crownPathForCase(sheetValue: string | null | undefined, notes: string | null | undefined): CrownPath | null {
  const fromSheet = sheetIntakePath(sheetValue);
  if (fromSheet) return fromSheet;
  return guessCrownPath(notes);
}

/** Impression work is physical. A scan or digital note with no impression is digital. */
export function guessCrownPath(text: string | null | undefined): CrownPath | null {
  const value = (text ?? "").toLowerCase();
  if (!value.trim()) return null;
  const physical = /impression|physical|\bpvs\b|alginate|\bpour/.test(value);
  const digital = /digital|\bios\b|itero|3shape|medit|trios|\bstl\b|\bscan\b/.test(value);
  if (physical && !digital) return "physical";
  if (digital && !physical) return "digital";
  return null;
}

export function crownSteps(path: CrownPath) {
  return path === "physical" ? physicalSteps : digitalSteps;
}

export function firstCrownStep(path: CrownPath): CrownStep {
  return crownSteps(path)[0];
}

export function nextCrownStep(path: CrownPath, step: CrownStep): CrownStep | null {
  const steps = crownSteps(path);
  const index = steps.indexOf(step);
  if (index < 0 || index >= steps.length - 1) return null;
  return steps[index + 1];
}

/** The sheet status "back from Streamline" moves a sent case onto finishing. */
export function shownCrownStep(step: CrownStep, trackerStatus: string): CrownStep {
  if ((step === "sending" || step === "away") && /streamline/i.test(trackerStatus)) return "finish";
  return step;
}

function onWeekday(day: DateTime) {
  let cursor = day.setZone(LAB_ZONE).startOf("day");
  while (cursor.weekday > 5) cursor = cursor.plus({ days: 1 });
  return cursor;
}

/** Move forward by working days. Weekends are not production days. */
export function addWeekdays(day: DateTime, count: number) {
  let cursor = onWeekday(day);
  let left = count;
  while (left > 0) {
    cursor = cursor.plus({ days: 1 });
    while (cursor.weekday > 5) cursor = cursor.plus({ days: 1 });
    left -= 1;
  }
  return cursor;
}

export type CrownSchedule = {
  received: DateTime;
  design: DateTime;
  send: DateTime;
  due: DateTime;
};

/**
 * Six working days from the day the case entered the lab.
 * Day 1 is received. Designing is the second working day. Finish is day 6.
 */
export function crownSchedule(receivedAt: Date | string | null | undefined, now = DateTime.now()): CrownSchedule {
  const parsed = !receivedAt
    ? now.setZone(LAB_ZONE)
    : receivedAt instanceof Date
      ? DateTime.fromJSDate(receivedAt).setZone(LAB_ZONE)
      : DateTime.fromISO(String(receivedAt), { zone: LAB_ZONE });
  const received = onWeekday(parsed.isValid ? parsed : now.setZone(LAB_ZONE));
  return {
    received,
    design: addWeekdays(received, 1),
    send: addWeekdays(received, 2),
    due: addWeekdays(received, 5),
  };
}

export function crownStepDay(step: CrownStep, schedule: CrownSchedule) {
  if (step === "pouring" || step === "scanning") return schedule.received;
  if (step === "designing") return schedule.design;
  if (step === "sending") return schedule.send;
  return schedule.due;
}

export function crownDayLabel(day: DateTime) {
  return day.setZone(LAB_ZONE).toFormat("ccc d LLL");
}
