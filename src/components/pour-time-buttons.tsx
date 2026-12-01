import type { PourEdge, PourStepKey } from "@/lib/pour-board";
import { finishPourAction, pourStepAction, startPourAction } from "@/server/actions";

export function StartPourButton({ caseId, returnTo = "/nightguards" }: { caseId: string; returnTo?: string }) {
  return (
    <form action={startPourAction}>
      <input type="hidden" name="case_id" value={caseId} />
      <input type="hidden" name="return_to" value={returnTo} />
      <button className="lab-btn lab-btn-compact" type="submit">Start case</button>
    </form>
  );
}

export function PourStepButton({
  caseId,
  step,
  edge,
  label,
  returnTo = "/nightguards",
}: {
  caseId: string;
  step: PourStepKey;
  edge: PourEdge;
  label: string;
  returnTo?: string;
}) {
  return (
    <form action={pourStepAction}>
      <input type="hidden" name="case_id" value={caseId} />
      <input type="hidden" name="step" value={step} />
      <input type="hidden" name="edge" value={edge} />
      <input type="hidden" name="return_to" value={returnTo} />
      <button className={edge === "finish" ? "lab-btn lab-btn-compact lab-btn-finish" : "lab-btn lab-btn-compact"} type="submit">{label}</button>
    </form>
  );
}

export function FinishPourButton({ caseId, returnTo = "/nightguards" }: { caseId: string; returnTo?: string }) {
  return (
    <form action={finishPourAction}>
      <input type="hidden" name="case_id" value={caseId} />
      <input type="hidden" name="return_to" value={returnTo} />
      <button className="lab-btn lab-btn-compact lab-btn-finish" type="submit">Finish case</button>
    </form>
  );
}
