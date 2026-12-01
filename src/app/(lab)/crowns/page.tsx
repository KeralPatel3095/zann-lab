import Link from "next/link";
import { AdvanceCrownButton, StartCrownButton } from "@/components/crown-step-button";
import { PanMark, ProductMark } from "@/components/case-marks";
import { ScanMark } from "@/components/scan-mark";
import { requireActorPage } from "@/lib/auth/current";
import {
  canRunCrownStep,
  canSeeCrownBoard,
  crownAdvanceLabels,
  crownDayLabel,
  crownSchedule,
  crownStepDay,
  crownPathLabels,
  crownStepLabels,
  sheetIntakePath,
  shownCrownStep,
  zocaStepAfterScan,
  type CrownStep,
} from "@/lib/crown-board";
import { impressionBenchLabel, pourCaseIsDone } from "@/lib/pour-board";
import { listCrownCases, type CrownListRow } from "@/lib/domain/crown-production";
import { dueSheetLabel } from "@/lib/scheduling/calendar";
import { canViewClinicIdentity } from "@/lib/privacy";

export default async function CrownsPage({ searchParams }: { searchParams: Promise<{ notice?: string }> }) {
  const actor = await requireActorPage();
  if (!canSeeCrownBoard(actor)) return <p>This list is for crowns and bridges.</p>;
  const query = await searchParams;
  const showOffice = canViewClinicIdentity(actor);
  const canRun = canRunCrownStep(actor);
  const rows = await listCrownCases(actor.id, showOffice);
  const fresh = rows.filter((row) => !row.step);
  const started = rows.filter((row) => row.step);
  return (
    <div className="grid gap-5">
      {query.notice ? <p className="rounded-md bg-amber-50 p-3 text-sm">{query.notice}</p> : null}
      <header>
        <p className="lab-kicker">Zoca</p>
        <h1 className="mt-1 text-3xl">Crowns and bridges</h1>
      </header>
      <CrownTable title="New" rows={fresh} showOffice={showOffice} canRun={canRun} empty="No new crowns or bridges." />
      <CrownTable title="In production" rows={started} showOffice={showOffice} canRun={canRun} empty="No crowns or bridges have been started." />
    </div>
  );
}

function CrownTable({
  title,
  rows,
  showOffice,
  canRun,
  empty,
}: {
  title: string;
  rows: CrownListRow[];
  showOffice: boolean;
  canRun: boolean;
  empty: string;
}) {
  return (
    <section className="lab-card lab-sheet">
      <div className="px-4 pt-4">
        <h2 className="text-xl">{title}</h2>
        <p className="mt-1 text-sm">{rows.length} {rows.length === 1 ? "case" : "cases"}</p>
      </div>
      <table>
        <thead>
          <tr>
            <th>Case</th>
            {showOffice ? <th>Office</th> : null}
            <th>Patient</th>
            <th>PAN</th>
            <th>Type</th>
            <th>Path</th>
            <th>Scan</th>
            <th>Step</th>
            <th>Production</th>
            <th>Sheet due</th>
            {canRun ? <th></th> : null}
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => {
            const schedule = crownSchedule(row.received_at);
            const fromSheet = sheetIntakePath(row.tracker_intake);
            const known = row.path || fromSheet || null;
            const scanFinished = pourCaseIsDone({
              scan_finished_at: row.scan_finished_at,
              finished_at: row.pour_case_finished_at,
              pour_started_at: row.pour_started_at,
            });
            const stored = zocaStepAfterScan(row.step, row.path || known, scanFinished);
            const step = stored ? shownCrownStep(stored, row.tracker_status) : null;
            const linePath = row.path || (known === "physical" || known === "digital" ? known : null);
            const waitingOnScan = known === "physical" && !scanFinished;
            const openStep = !row.step && known === "physical" ? (scanFinished ? "designing" : "pouring") : !row.step && known === "digital" ? "designing" : null;
            const scanClock = {
              pour_started_at: row.pour_started_at,
              pour_finished_at: row.pour_finished_at,
              articulate_started_at: row.articulate_started_at,
              articulate_finished_at: row.articulate_finished_at,
              scan_started_at: row.scan_started_at,
              scan_finished_at: row.scan_finished_at,
              started_at: row.pour_case_started_at,
              finished_at: row.pour_case_finished_at,
            };
            return (
              <tr key={row.id} className="bench-zoca">
                <td data-label="Case">
                  <span className="inline-flex flex-wrap items-center gap-2">
                    <Link className="text-teal-800" href={`/cases/${row.id}`}>{row.case_number}</Link>
                    {row.step ? null : <span className="crown-new">(new)</span>}
                    {!row.step && canRun && !waitingOnScan ? <StartCrownButton caseId={row.id} path={fromSheet} label="Start case" /> : null}
                  </span>
                </td>
                {showOffice ? <td data-label="Office">{row.clinic_name || "—"}</td> : null}
                <td data-label="Patient">{row.patient_name}</td>
                <td data-label="PAN"><PanMark value={row.pan_number} status={row.overall_status} /></td>
                <td data-label="Type"><ProductMark name={row.case_type} /></td>
                <td data-label="Path">{known === "physical" ? "Impression" : known === "digital" ? "Digital" : "—"}</td>
                <td data-label="Scan"><ScanMark intake={row.tracker_intake} clock={scanClock} /></td>
                <td data-label="Step">{row.step && linePath ? <CrownPathLine path={linePath} current={step} /> : known === "physical" ? impressionBenchLabel(scanClock) : "Not started"}</td>
                <td data-label="Production">
                  {step ? crownDayLabel(crownStepDay(step, schedule)) : openStep ? crownDayLabel(crownStepDay(openStep, schedule)) : `Design ${crownDayLabel(schedule.design)}`}
                  <span className="block text-xs text-zinc-500">Due {crownDayLabel(schedule.due)}</span>
                </td>
                <td data-label="Sheet due">{dueSheetLabel(row.tracker_due, row.requested_delivery_at)}</td>
                {canRun ? (
                  <td data-label="Action">
                    {row.step && step && step !== "done" && !waitingOnScan ? <AdvanceCrownButton caseId={row.id} label={crownAdvanceLabels[step]} /> : null}
                  </td>
                ) : null}
              </tr>
            );
          })}
        </tbody>
      </table>
      {rows.length === 0 ? <p className="px-4 py-4 text-sm text-zinc-500">{empty}</p> : null}
    </section>
  );
}

function CrownPathLine({ path, current }: { path: "digital" | "physical"; current: CrownStep | null }) {
  const names = crownPathLabels(path);
  const currentLabel = !current ? "" : current === "away" || current === "sending" ? "Streamline" : current === "finish" ? "Finish" : crownStepLabels[current];
  return (
    <span>
      {names.map((label, index) => (
        <span key={label}>
          {index > 0 ? " → " : ""}
          <span className={label === currentLabel ? "font-semibold" : undefined}>{label}</span>
        </span>
      ))}
    </span>
  );
}

