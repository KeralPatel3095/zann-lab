import { canRunCrownStep, caseIsZocaProduct, crownSheetDueKey, firstCrownStepForCase, nextCrownStep, sheetIntakePath, shownCrownStep, zocaStepAfterScan, type CrownPath, type CrownStep } from "../crown-board";
import { pourCaseIsDone } from "../pour-board";
import { caseOnZocaCaseList } from "../product-routing";
import { trackerStatusIsClosed } from "../labels";
import { addCaseEvent, fail, runAs, type ActionResult } from "./common";
import type { Tx } from "../db/sql";

export type CrownListRow = {
  id: string;
  case_number: string;
  patient_name: string;
  pan_number: string;
  case_type: string;
  prescription: string;
  overall_status: string;
  tracker_status: string;
  tracker_due: string;
  received_at: Date | null;
  requested_delivery_at: Date | null;
  dentist_code: string;
  clinic_name: string | null;
  tracker_intake: string;
  path: CrownPath | null;
  step: CrownStep | null;
  started_at: Date | null;
  pour_started_at: Date | null;
  pour_finished_at: Date | null;
  articulate_started_at: Date | null;
  articulate_finished_at: Date | null;
  scan_started_at: Date | null;
  scan_finished_at: Date | null;
  pour_case_started_at: Date | null;
  pour_case_finished_at: Date | null;
};

const openStatuses = ["in_production", "ready_for_production", "awaiting_quality_control", "ready_for_dispatch", "on_hold", "rework_required"];

function hideClinic(rows: CrownListRow[], showClinic: boolean) {
  if (showClinic) return rows;
  return rows.map((row) => ({ ...row, clinic_name: null }));
}

export async function listCrownCases(userId: string, showClinic: boolean) {
  return runAs(userId, async (tx) => {
    const rows = await tx<CrownListRow[]>`
      select c.id, c.case_number, c.patient_name, c.pan_number, c.case_type, c.prescription,
             c.overall_status::text as overall_status, c.tracker_status, c.tracker_due,
             c.received_at, c.requested_delivery_at, c.dentist_code, c.tracker_intake,
             a.clinic_name,
             p.path, p.step, p.started_at,
             pour.pour_started_at, pour.pour_finished_at,
             pour.articulate_started_at, pour.articulate_finished_at,
             pour.scan_started_at, pour.scan_finished_at,
             pour.started_at as pour_case_started_at, pour.finished_at as pour_case_finished_at
      from cases c
      left join crown_production p on p.case_id = c.id
      left join nightguard_pour_times pour on pour.case_id = c.id
      left join case_clinic_links l on l.case_id = c.id
      left join clinic_accounts a on a.id = l.clinic_account_id
      where not c.historical
        and c.overall_status::text in ('in_production', 'ready_for_production', 'awaiting_quality_control', 'ready_for_dispatch', 'on_hold', 'rework_required')
      order by c.requested_delivery_at asc nulls last, c.case_number
    `;
    const open = rows.filter((row) => caseIsZocaProduct(row.case_type) && !trackerStatusIsClosed(row.tracker_status) && row.step !== "done");
    open.sort((left, right) => crownSheetDueKey(left.tracker_due, left.requested_delivery_at).localeCompare(crownSheetDueKey(right.tracker_due, right.requested_delivery_at)) || left.case_number.localeCompare(right.case_number, undefined, { numeric: true }));
    return hideClinic(open, showClinic);
  });
}

async function openCrown(tx: Tx, caseId: string) {
  const [row] = await tx<{ id: string; case_type: string; overall_status: string; historical: boolean; tracker_status: string; tracker_intake: string }[]>`
    select id, case_type, overall_status::text as overall_status, historical, tracker_status, tracker_intake
    from cases
    where id = ${caseId}
  `;
  return row ?? null;
}

export async function startCrownCase(userId: string, caseId: string, path: CrownPath | ""): Promise<ActionResult> {
  try {
    return await runAs(userId, async (tx, actor) => {
      if (!canRunCrownStep(actor)) return { ok: false, message: "Only Zoca can start a case." };
      const row = await openCrown(tx, caseId);
      if (!row) return { ok: false, message: "Case not found." };
      const chosen = path === "digital" || path === "physical" ? path : sheetIntakePath(row.tracker_intake);
      if (chosen !== "digital" && chosen !== "physical") {
        return { ok: false, message: "Set Digital or Impression on the tracker, then start the case." };
      }
      path = chosen;
      if (!caseOnZocaCaseList(row.case_type)) return { ok: false, message: "This case is not a crown, bridge, or implant." };
      if (row.historical || !openStatuses.includes(row.overall_status) || trackerStatusIsClosed(row.tracker_status)) {
        return { ok: false, message: "This case is no longer in the lab." };
      }
      const [existing] = await tx<{ case_id: string }[]>`select case_id from crown_production where case_id = ${caseId}`;
      if (existing) return { ok: false, message: "This case is already started." };
      const scanFinished = path === "physical" && await impressionScanFinished(tx, caseId);
      if (path === "physical" && !scanFinished) {
        return { ok: false, message: "Stefan has not finished scanning this impression." };
      }
      const step = firstCrownStepForCase(path, scanFinished);
      await tx`
        insert into crown_production (case_id, path, step)
        values (${caseId}, ${path}, ${step})
      `;
      await addCaseEvent(tx, caseId, actor.id, "crown_started", { path, step });
      return { ok: true as const };
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : "";
    if (/crown_production_pkey|duplicate key/i.test(message)) return { ok: false, message: "This case is already started." };
    return fail(error);
  }
}

export async function advanceCrownCase(userId: string, caseId: string): Promise<ActionResult> {
  try {
    return await runAs(userId, async (tx, actor) => {
      if (!canRunCrownStep(actor)) return { ok: false, message: "Only Zoca can move a crown or bridge forward." };
      const row = await openCrown(tx, caseId);
      if (!row || !caseIsZocaProduct(row.case_type)) return { ok: false, message: "This case is not a crown or bridge." };
      const [current] = await tx<{ path: CrownPath; step: CrownStep }[]>`
        select path, step from crown_production where case_id = ${caseId}
      `;
      if (!current) return { ok: false, message: "Start the case first." };
      const scanFinished = current.path === "physical" && await impressionScanFinished(tx, caseId);
      const step = zocaStepAfterScan(current.step, current.path, scanFinished) ?? current.step;
      const shown = shownCrownStep(step, row.tracker_status);
      const next = nextCrownStep(current.path, shown);
      if (!next) return { ok: false, message: "This case is already finished." };
      await tx`
        update crown_production
        set step = ${next}, updated_at = now()
        where case_id = ${caseId}
      `;
      await addCaseEvent(tx, caseId, actor.id, "crown_step", { from: shown, step: next });
      return { ok: true as const };
    });
  } catch (error) {
    return fail(error);
  }
}

async function impressionScanFinished(tx: Tx, caseId: string) {
  const [row] = await tx<{ scan_finished_at: Date | null; finished_at: Date | null; pour_started_at: Date | null }[]>`
    select scan_finished_at, finished_at, pour_started_at
    from nightguard_pour_times
    where case_id = ${caseId}
  `;
  return pourCaseIsDone({
    scan_finished_at: row?.scan_finished_at ?? null,
    finished_at: row?.finished_at ?? null,
    pour_started_at: row?.pour_started_at ?? null,
  });
}

export async function crownProgress(userId: string, caseId: string) {
  return runAs(userId, async (tx) => {
    const [row] = await tx<{ path: CrownPath; step: CrownStep; started_at: Date }[]>`
      select path, step, started_at from crown_production where case_id = ${caseId}
    `;
    return row ?? null;
  });
}
