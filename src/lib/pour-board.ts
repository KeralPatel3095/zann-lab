import { DateTime } from "luxon";
import { caseIsNightguard, PRODUCT_OWNERS } from "./product-routing";
import { LAB_ZONE } from "./scheduling/calendar";

export const STEFAN_EMAIL = "stefan.milisic@zann-lab.test";
export { caseIsNightguard };

/** Stefan's list is every product marked Impression. Digital cases stay off it. */
export function caseOnStefanFeed(intake: string | null | undefined) {
  return (intake ?? "").trim().toLowerCase() === "physical";
}

export type PourStepKey = "pouring" | "articulation" | "scan";
export type PourEdge = "start" | "finish";

export type PourClock = {
  pour_started_at: Date | string | null;
  pour_finished_at: Date | string | null;
  articulate_started_at: Date | string | null;
  articulate_finished_at: Date | string | null;
  scan_started_at: Date | string | null;
  scan_finished_at: Date | string | null;
  started_at: Date | string | null;
  finished_at: Date | string | null;
};

const pourStepFields = [
  { key: "pouring" as const, start: "pour_started_at" as const, finish: "pour_finished_at" as const, startLabel: "Start pouring", finishLabel: "Finish pouring" },
  { key: "articulation" as const, start: "articulate_started_at" as const, finish: "articulate_finished_at" as const, startLabel: "Start articulation", finishLabel: "Finish articulation" },
  { key: "scan" as const, start: "scan_started_at" as const, finish: "scan_finished_at" as const, startLabel: "Start scan", finishLabel: "Finish scan" },
];

/** Older rows stored one start and one finish for the whole case. */
export function pourCaseIsDone(row: Pick<PourClock, "finished_at" | "scan_finished_at" | "pour_started_at">) {
  if (row.scan_finished_at) return true;
  return Boolean(row.finished_at && !row.pour_started_at);
}

/** What Negar and Zoca see while Stefan works an impression. */
export function impressionBenchLabel(row: Partial<PourClock> | null | undefined) {
  if (!row) return "With Stefan";
  if (pourCaseIsDone(row as PourClock)) return "Scanning done";
  if (row.scan_started_at) return "Scanning";
  if (row.articulate_finished_at) return "Articulated";
  if (row.articulate_started_at) return "Articulating";
  if (row.pour_finished_at) return "Poured";
  if (row.pour_started_at || row.started_at) return "Pouring";
  return "With Stefan";
}

export function nextPourMark(row: PourClock): { step: PourStepKey; edge: PourEdge; label: string } | null {
  if (pourCaseIsDone(row)) return null;
  for (const step of pourStepFields) {
    if (!row[step.start]) return { step: step.key, edge: "start", label: step.startLabel };
    if (!row[step.finish]) return { step: step.key, edge: "finish", label: step.finishLabel };
  }
  return null;
}

export function pourStepTime(start: Date | string | null | undefined, finish: Date | string | null | undefined) {
  if (start && finish) return pourDurationLabel(start, finish);
  if (start) return "In progress";
  return "—";
}

/** Legacy rows kept one duration for the whole case. Show that under pouring. */
export function pouringTime(row: Partial<PourClock>) {
  const step = pourStepTime(row.pour_started_at, row.pour_finished_at);
  if (step !== "—") return step;
  if (row.started_at && row.finished_at && !row.pour_started_at) return pourDurationLabel(row.started_at, row.finished_at);
  return "—";
}

export function pourWorkMinutes(row: Partial<PourClock>) {
  const pairs: Array<[Date | string | null | undefined, Date | string | null | undefined]> = [
    [row.pour_started_at, row.pour_finished_at],
    [row.articulate_started_at, row.articulate_finished_at],
    [row.scan_started_at, row.scan_finished_at],
  ];
  let minutes = 0;
  let counted = false;
  for (const [start, finish] of pairs) {
    if (!start || !finish) continue;
    counted = true;
    const opened = start instanceof Date ? start : new Date(start);
    const closed = finish instanceof Date ? finish : new Date(finish);
    minutes += Math.max(0, (closed.getTime() - opened.getTime()) / 60000);
  }
  if (counted) return minutes;
  if (row.started_at && row.finished_at) {
    const opened = row.started_at instanceof Date ? row.started_at : new Date(row.started_at);
    const closed = row.finished_at instanceof Date ? row.finished_at : new Date(row.finished_at);
    return Math.max(0, (closed.getTime() - opened.getTime()) / 60000);
  }
  return 0;
}

const pourReportEmails = new Set([
  "ned.bogdanovic@zann-lab.test",
  "keral.patel@zann-lab.test",
]);

export function canMarkPourTime(actor: { email: string }) {
  return (actor.email ?? "").trim().toLowerCase() === STEFAN_EMAIL;
}

export function canSeePourReport(actor: { email: string }) {
  const email = (actor.email ?? "").trim().toLowerCase();
  return email === STEFAN_EMAIL || email === PRODUCT_OWNERS.ned || pourReportEmails.has(email);
}

export function formatPourMinutes(minutes: number) {
  const whole = Math.max(0, Math.round(minutes));
  const hours = Math.floor(whole / 60);
  const rest = whole % 60;
  if (hours === 0) return `${rest} min`;
  return `${hours}h ${rest}m`;
}

/** Whole minutes between the two clicks, shown as hours and minutes. */
export function pourDurationLabel(startedAt: Date | string, finishedAt: Date | string) {
  const start = startedAt instanceof Date ? startedAt : new Date(startedAt);
  const finish = finishedAt instanceof Date ? finishedAt : new Date(finishedAt);
  return formatPourMinutes((finish.getTime() - start.getTime()) / 60000);
}

function finishMillis(value: Date | string | null) {
  if (!value) return 0;
  const parsed = value instanceof Date ? value : new Date(value);
  return Number.isNaN(parsed.getTime()) ? 0 : parsed.getTime();
}

function pourInstant(value: Date | string) {
  const parsed = value instanceof Date ? DateTime.fromJSDate(value) : DateTime.fromISO(value);
  return parsed.isValid ? parsed.setZone(LAB_ZONE) : null;
}

/** Lab-local calendar day, used to group Ned and Keral's pouring report. */
export function pourDayKey(value: Date | string) {
  return pourInstant(value)?.toISODate() ?? "";
}

export function pourDayHeading(value: Date | string) {
  return pourInstant(value)?.toFormat("cccc d LLLL yyyy") ?? "Unknown day";
}

export function groupPoursByFinishDay<T extends { started_at: Date | string | null; finished_at: Date | string | null }>(rows: T[]) {
  const groups = new Map<string, T[]>();
  for (const row of rows) {
    if (!row.finished_at) continue;
    const key = pourDayKey(row.finished_at);
    const list = groups.get(key) ?? [];
    list.push(row);
    groups.set(key, list);
  }
  return [...groups.entries()]
    .sort((left, right) => right[0].localeCompare(left[0]))
    .map(([, dayRows]) => {
      dayRows.sort((left, right) => finishMillis(right.finished_at) - finishMillis(left.finished_at));
      const finishedAt = dayRows[0]?.finished_at;
      const minutes = dayRows.reduce((sum, row) => sum + pourWorkMinutes(row), 0);
      return {
        label: finishedAt ? pourDayHeading(finishedAt) : "Unknown day",
        rows: dayRows,
        total: formatPourMinutes(minutes),
      };
    });
}
