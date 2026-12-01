import { advanceCrownAction, startCrownAction } from "@/server/actions";
import type { CrownPath } from "@/lib/crown-board";

export function StartCrownButton({
  caseId,
  path,
  label,
  returnTo = "/crowns",
}: {
  caseId: string;
  path: CrownPath | "";
  label: string;
  returnTo?: string;
}) {
  return (
    <form action={startCrownAction}>
      <input type="hidden" name="case_id" value={caseId} />
      <input type="hidden" name="path" value={path} />
      <input type="hidden" name="return_to" value={returnTo} />
      <button className="lab-btn lab-btn-compact" type="submit">{label}</button>
    </form>
  );
}

export function AdvanceCrownButton({ caseId, label }: { caseId: string; label: string }) {
  return (
    <form action={advanceCrownAction}>
      <input type="hidden" name="case_id" value={caseId} />
      <button className="lab-btn lab-btn-compact lab-btn-finish" type="submit">{label}</button>
    </form>
  );
}
