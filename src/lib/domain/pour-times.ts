import { trackerStatusIsClosed } from "../labels";
import { canMarkPourTime, canSeePourReport, caseOnStefanFeed, nextPourMark, pourCaseIsDone, type PourClock, type PourEdge, type PourStepKey } from "../pour-board";
import { addCaseEvent, fail, runAs, type ActionResult } from "./common";

export type PourCaseRow = {
  id: string;
  case_number: string;
  patient_name: string;
  pan_number: string;
  case_type: string;
  overall_status: string;
  tracker_status: string;
  tracker_due: string;
  tracker_intake: string;
  requested_delivery_at: Date | null;
  started_at: Date | null;
  finished_at: Date | null;
  pour_started_at: Date | null;
  pour_finished_at: Date | null;
  articulate_started_at: Date | null;
  articulate_finished_at: Date | null;
  scan_started_at: Date | null;
  scan_finished_at: Date | null;
};

const openStatuses = ["in_production", "ready_for_production", "awaiting_quality_control", "ready_for_dispatch", "on_hold", "rework_required"];

export async function pourClocksForCases(userId: string, caseIds: string[]) {
  if (caseIds.length === 0) return new Map<string, PourClock>();
  return runAs(userId, async (tx) => {
    const rows = await tx<(PourClock & { case_id: string })[]>`
      select case_id, pour_started_at, pour_finished_at, articulate_started_at, articulate_finished_at,
             scan_started_at, scan_finished_at, started_at, finished_at
      from nightguard_pour_times
      where case_id::text in ${tx(caseIds)}
    `;
    return new Map(rows.map((row) => [row.case_id, row]));
  });
}

export async function listPourCases(userId: string) {
  return runAs(userId, async (tx, actor) => {
    if (!canSeePourReport(actor)) return [];
    const rows = await tx<PourCaseRow[]>`
      select c.id, c.case_number, c.patient_name, c.pan_number, c.case_type,
             c.overall_status::text as overall_status, c.tracker_status, c.tracker_due, c.tracker_intake,
             c.requested_delivery_at, p.started_at, p.finished_at,
             p.pour_started_at, p.pour_finished_at,
             p.articulate_started_at, p.articulate_finished_at,
             p.scan_started_at, p.scan_finished_at
      from cases c
      left join nightguard_pour_times p on p.case_id = c.id
      where (
        (
          not c.historical
          and c.overall_status::text in ('in_production', 'ready_for_production', 'awaiting_quality_control', 'ready_for_dispatch', 'on_hold', 'rework_required')
        )
        or p.finished_at > now() - interval '30 days'
      )
      order by p.finished_at desc nulls first, p.started_at nulls last, c.case_number
    `;
    return rows.filter((row) => {
      if (!caseOnStefanFeed(row.tracker_intake)) return false;
      if (pourCaseIsDone(row)) return true;
      return !trackerStatusIsClosed(row.tracker_status);
    });
  });
}

async function nightguard(userId: string, caseId: string) {
  return runAs(userId, async (tx, actor) => {
    if (!canMarkPourTime(actor)) return { ok: false as const, message: "Only Stefan can time a pour." };
    const [row] = await tx<{ id: string; case_type: string; overall_status: string; historical: boolean; tracker_status: string; tracker_intake: string }[]>`
      select id, case_type, overall_status::text as overall_status, historical, tracker_status, tracker_intake
      from cases where id = ${caseId}
    `;
    if (!row || !caseOnStefanFeed(row.tracker_intake)) return { ok: false as const, message: "This case is not an impression." };
    if (row.historical || !openStatuses.includes(row.overall_status) || trackerStatusIsClosed(row.tracker_status)) {
      return { ok: false as const, message: "This case is no longer in the lab." };
    }
    return { ok: true as const, actorId: actor.id };
  });
}

const emptyClock = {
  pour_started_at: null,
  pour_finished_at: null,
  articulate_started_at: null,
  articulate_finished_at: null,
  scan_started_at: null,
  scan_finished_at: null,
  started_at: null,
  finished_at: null,
};

export async function markPourStep(userId: string, caseId: string, step: PourStepKey, edge: PourEdge): Promise<ActionResult> {
  try {
    const gate = await nightguard(userId, caseId);
    if (!gate.ok) return gate;
    return await runAs(userId, async (tx, actor) => {
      const [existing] = await tx<PourClock[]>`
        select pour_started_at, pour_finished_at, articulate_started_at, articulate_finished_at,
               scan_started_at, scan_finished_at, started_at, finished_at
        from nightguard_pour_times
        where case_id = ${caseId}
      `;
      const clock = existing ?? emptyClock;
      const next = nextPourMark(clock);
      if (!next || next.step !== step || next.edge !== edge) {
        return { ok: false, message: next ? `Next is ${next.label}.` : "This case is already finished." };
      }
      const now = new Date();
      if (!existing) {
        await tx`
          insert into nightguard_pour_times (case_id, technician_id, started_at, pour_started_at)
          values (${caseId}, ${actor.id}, ${now}, ${now})
        `;
      } else if (step === "pouring" && edge === "start") {
        await tx`
          update nightguard_pour_times
          set pour_started_at = ${now}, started_at = coalesce(started_at, ${now}), technician_id = ${actor.id}
          where case_id = ${caseId}
        `;
      } else if (step === "pouring" && edge === "finish") {
        await tx`
          update nightguard_pour_times
          set pour_finished_at = ${now}, technician_id = ${actor.id}
          where case_id = ${caseId}
        `;
      } else if (step === "articulation" && edge === "start") {
        await tx`
          update nightguard_pour_times
          set articulate_started_at = ${now}, technician_id = ${actor.id}
          where case_id = ${caseId}
        `;
      } else if (step === "articulation" && edge === "finish") {
        await tx`
          update nightguard_pour_times
          set articulate_finished_at = ${now}, technician_id = ${actor.id}
          where case_id = ${caseId}
        `;
      } else if (step === "scan" && edge === "start") {
        await tx`
          update nightguard_pour_times
          set scan_started_at = ${now}, technician_id = ${actor.id}
          where case_id = ${caseId}
        `;
      } else {
        await tx`
          update nightguard_pour_times
          set scan_finished_at = ${now}, finished_at = ${now}, technician_id = ${actor.id}
          where case_id = ${caseId}
        `;
      }
      await addCaseEvent(tx, caseId, actor.id, edge === "start" ? "pour_step_started" : "pour_step_finished", { step, technician: actor.fullName });
      return { ok: true as const };
    });
  } catch (error) {
    return fail(error);
  }
}

export async function startPourCase(userId: string, caseId: string): Promise<ActionResult> {
  return markPourStep(userId, caseId, "pouring", "start");
}

export async function finishPourCase(userId: string, caseId: string): Promise<ActionResult> {
  return markPourStep(userId, caseId, "pouring", "finish");
}
