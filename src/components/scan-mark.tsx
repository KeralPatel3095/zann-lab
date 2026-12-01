import { sheetIntakePath } from "@/lib/crown-board";
import { impressionBenchLabel, type PourClock } from "@/lib/pour-board";

export function ScanMark({ intake, clock }: { intake: string | null | undefined; clock: Partial<PourClock> | null | undefined }) {
  if (sheetIntakePath(intake) !== "physical") return "—";
  const label = impressionBenchLabel(clock);
  return <span className={label === "Scanning done" ? "font-semibold" : undefined}>{label}</span>;
}
