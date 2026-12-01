import Link from "next/link";
import { PourStepButton } from "@/components/pour-time-buttons";
import { PanMark, ProductMark } from "@/components/case-marks";
import { requireActorPage } from "@/lib/auth/current";
import { listPourCases, type PourCaseRow } from "@/lib/domain/pour-times";
import { canMarkPourTime, canSeePourReport, groupPoursByFinishDay, nextPourMark, pourCaseIsDone, pouringTime, pourStepTime } from "@/lib/pour-board";
import { intakeLabel } from "@/lib/crown-board";
import { formatStamp } from "@/lib/format";
import { dueSheetLabel } from "@/lib/scheduling/calendar";

export default async function NightguardsPage({ searchParams }: { searchParams: Promise<{ notice?: string }> }) {
  const actor = await requireActorPage();
  if (!canSeePourReport(actor)) return <p>This list is for impression pouring.</p>;
  const query = await searchParams;
  const canMark = canMarkPourTime(actor);
  const rows = await listPourCases(actor.id);
  const open = rows.filter((row) => !pourCaseIsDone(row));
  const done = rows.filter((row) => pourCaseIsDone(row));
  const days = groupPoursByFinishDay(done);
  return (
    <div className="grid gap-5">
      {query.notice ? <p className="rounded-md bg-amber-50 p-3 text-sm">{query.notice}</p> : null}
      <header>
        <p className="lab-kicker">Stefan</p>
        <h1 className="mt-1 text-3xl">{canMark ? "Cases" : "Pouring report"}</h1>
        <p className="mt-2 max-w-3xl text-sm">
          {canMark
            ? "Every Impression case is here. Pour it, then articulate, then scan. Finished cases are grouped by the day the scan was finished, newest day first."
            : "Stefan’s pouring, articulation, and scan times, arranged by the day he finished the scan."}
        </p>
      </header>
      {canMark ? <PourTable title="Open" rows={open} canMark empty="No open impression cases." /> : null}
      {canMark ? null : (
        <PourTable title="In progress" rows={open} canMark={false} empty="Nothing is being poured right now." />
      )}
      {days.map((day) => (
        <PourTable
          key={day.label}
          title={day.label}
          note={`${day.rows.length} ${day.rows.length === 1 ? "case" : "cases"} · ${day.total}`}
          rows={day.rows}
          canMark={false}
          showFinished
          empty="No cases finished this day."
        />
      ))}
      {days.length === 0 ? <p className="text-sm text-zinc-500">No impression case has been finished yet.</p> : null}
    </div>
  );
}

function PourTable({ title, note, rows, canMark, showFinished = false, empty }: { title: string; note?: string; rows: PourCaseRow[]; canMark: boolean; showFinished?: boolean; empty: string }) {
  return (
    <section className="lab-card lab-sheet">
      <div className="px-4 pt-4">
        <h2 className="text-xl">{title}</h2>
        <p className="mt-1 text-sm">{note ?? `${rows.length} ${rows.length === 1 ? "case" : "cases"}`}</p>
      </div>
      <table>
        <thead>
          <tr>
            <th>Case</th>
            <th>Patient</th>
            <th>PAN</th>
            <th>Type</th>
            <th>Digital / Impression</th>
            <th>Due</th>
            <th>Pouring</th>
            <th>Articulation</th>
            <th>Scan</th>
            {showFinished ? <th>Finished</th> : null}
            {canMark ? <th></th> : null}
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => {
            const next = canMark ? nextPourMark(row) : null;
            return (
            <tr key={row.id} className="bench-negar">
              <td data-label="Case"><Link className="text-teal-800" href={`/cases/${row.id}`}>{row.case_number}</Link></td>
              <td data-label="Patient">{row.patient_name}</td>
              <td data-label="PAN"><PanMark value={row.pan_number} status={row.overall_status} /></td>
              <td data-label="Type"><ProductMark name={row.case_type} /></td>
              <td data-label="Digital / Impression">{intakeLabel(row.tracker_intake)}</td>
              <td data-label="Due">{dueSheetLabel(row.tracker_due, row.requested_delivery_at)}</td>
              <td data-label="Pouring">{pouringTime(row)}</td>
              <td data-label="Articulation">{pourStepTime(row.articulate_started_at, row.articulate_finished_at)}</td>
              <td data-label="Scan">{pourStepTime(row.scan_started_at, row.scan_finished_at)}</td>
              {showFinished ? <td data-label="Finished">{formatStamp(row.finished_at)}</td> : null}
              {canMark ? (
                <td data-label="Timing">
                  {next ? <PourStepButton caseId={row.id} step={next.step} edge={next.edge} label={next.label} /> : null}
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
