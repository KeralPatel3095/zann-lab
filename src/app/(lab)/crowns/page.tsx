import Link from "next/link";
import { AdvanceCrownButton, StartCrownButton } from "@/components/crown-step-button";
import { PanMark, ProductMark } from "@/components/case-marks";
import { requireActorPage } from "@/lib/auth/current";
import {
  canRunCrownStep,
  canSeeCrownBoard,
  crownAdvanceLabels,
  crownDayLabel,
  crownSchedule,
  crownStepDay,
  crownStepLabels,
  crownSteps,
  sheetIntakePath,
  shownCrownStep,
  type CrownStep,
} from "@/lib/crown-board";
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
        <p className="mt-2 max-w-3xl text-sm">
          Start case follows Digital or Impression on the tracker. A blank cell stays <span className="crown-new">(new)</span> until that column is filled.
          Digital work starts at designing. An impression is poured and scanned on the day it arrives, then designed the next working day.
          Both go to Streamline, and Zoca finishes the crown when it comes back.
        </p>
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
            const step = row.step ? shownCrownStep(row.step, row.tracker_status) : null;
            const openStep = !row.step && known === "physical" ? "pouring" : !row.step && known === "digital" ? "designing" : null;
            return (
              <tr key={row.id} className="bench-zoca">
                <td data-label="Case">
                  <span className="inline-flex flex-wrap items-center gap-2">
                    <Link className="text-teal-800" href={`/cases/${row.id}`}>{row.case_number}</Link>
                    {row.step ? null : <span className="crown-new">(new)</span>}
                    {!row.step && canRun ? <StartCrownButton caseId={row.id} path={fromSheet} label="Start case" /> : null}
                  </span>
                </td>
                {showOffice ? <td data-label="Office">{row.clinic_name || "—"}</td> : null}
                <td data-label="Patient">{row.patient_name}</td>
                <td data-label="PAN"><PanMark value={row.pan_number} status={row.overall_status} /></td>
                <td data-label="Type"><ProductMark name={row.case_type} /></td>
                <td data-label="Path">{known === "physical" ? "Impression" : known === "digital" ? "Digital" : "—"}</td>
                <td data-label="Step">{step ? <CrownPathLine path={row.path} current={step} /> : "Not started"}</td>
                <td data-label="Production">
                  {step ? crownDayLabel(crownStepDay(step, schedule)) : openStep ? crownDayLabel(crownStepDay(openStep, schedule)) : `Design ${crownDayLabel(schedule.design)}`}
                  <span className="block text-xs text-zinc-500">Due {crownDayLabel(schedule.due)}</span>
                </td>
                <td data-label="Sheet due">{dueSheetLabel(row.tracker_due, row.requested_delivery_at)}</td>
                {canRun ? (
                  <td data-label="Action">
                    {row.step && step && step !== "done" ? <AdvanceCrownButton caseId={row.id} label={crownAdvanceLabels[step]} /> : null}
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

function CrownPathLine({ path, current }: { path: CrownListRow["path"]; current: CrownStep }) {
  if (!path) return crownStepLabels[current];
  const names = crownSteps(path).filter((step) => step !== "done" && step !== "away");
  return (
    <span>
      {names.map((step, index) => (
        <span key={step}>
          {index > 0 ? " → " : ""}
          <span className={step === current || (current === "away" && step === "sending") || (current === "finish" && step === "finish") ? "font-semibold" : undefined}>
            {step === "sending" ? "Streamline" : step === "finish" ? "Finish" : crownStepLabels[step]}
          </span>
        </span>
      ))}
    </span>
  );
}

