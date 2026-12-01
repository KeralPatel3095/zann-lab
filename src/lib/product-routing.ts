import type { Actor } from "./privacy";

/** Bench ownership by product family. Emails match seeded technician accounts. */
export const PRODUCT_OWNERS = {
  negar: "negar.ghasemi@zann-lab.test",
  zoca: "zoca.bogdanovic@zann-lab.test",
  ned: "ned.bogdanovic@zann-lab.test",
} as const;

/**
 * Nightguard / sportsguard / bleaching / ortho / proform → Negar
 * Crown / bridge → Zoca
 * Denture / gold crown / implant → Ned
 */
export function ownerEmailsForCaseType(caseType: string | null | undefined): string[] {
  const text = (caseType ?? "").trim().toLowerCase();
  if (!text) return [];
  if (/\bimplants?\b/.test(text)) return [PRODUCT_OWNERS.ned];
  const owner = exclusiveOwner(text);
  return owner ? [owner] : [];
}

/** The one technician who owns this product, when the type is routed. */
export function ownerEmailForCaseType(caseType: string | null | undefined): string | null {
  const owners = ownerEmailsForCaseType(caseType);
  return owners.length === 1 ? owners[0] : null;
}

function exclusiveOwner(text: string): string | null {
  if (/pro[\s-]*form/.test(text)) return PRODUCT_OWNERS.negar;
  if (/gold\s*crown/.test(text)) return PRODUCT_OWNERS.ned;
  if (/denture|partial|repair\s*\/?\s*reline|reline|flipper/.test(text)) return PRODUCT_OWNERS.ned;

  if (/crown_bridge|bridge|veneer|post\s*\/\s*core|(^|[^a-z])crown([^a-z]|$)/.test(text) && !/gold/.test(text)) {
    return PRODUCT_OWNERS.zoca;
  }

  if (
    /night\s*guard|ng design|nti|sports|mouth\s*guard|bleach|bleaching|essix|ortho|lingual|space\s*maintainer|custom\s*trays?|dual\s*lem/.test(
      text,
    )
  ) {
    return PRODUCT_OWNERS.negar;
  }

  return null;
}

export type BenchTone = "negar" | "zoca" | "ned" | "shared" | "other";

/** Row color for the bench that owns this product. */
export function benchTone(caseType: string | null | undefined): BenchTone {
  const owners = ownerEmailsForCaseType(caseType);
  if (owners.length > 1) return "shared";
  if (owners[0] === PRODUCT_OWNERS.negar) return "negar";
  if (owners[0] === PRODUCT_OWNERS.zoca) return "zoca";
  if (owners[0] === PRODUCT_OWNERS.ned) return "ned";
  return "other";
}

export function benchRowClass(caseType: string | null | undefined) {
  return `bench-${benchTone(caseType)}`;
}

/** Cases Ned works: dentures and implants. Repairs, flippers, and gold crowns stay off his lists. */
export function caseOnNedCaseList(caseType: string | null | undefined) {
  const text = (caseType ?? "").trim().toLowerCase();
  if (!text) return false;
  return /\bimplants?\b/.test(text) || /\bdentures?\b/.test(text);
}

/** Cases list for Zoca: crowns, bridges, and implants. Gold crowns stay with Ned. */
export function caseOnZocaCaseList(caseType: string | null | undefined) {
  const text = (caseType ?? "").trim().toLowerCase();
  if (!text) return false;
  if (/\bimplants?\b/.test(text)) return true;
  if (/pro[\s-]*form/.test(text)) return false;
  if (/gold\s*crown/.test(text)) return false;
  return /crown_bridge|(^|[^a-z])bridge([^a-z]|$)|(^|[^a-z])crown([^a-z]|$)/.test(text);
}

/** Nightguards Stefan pours and articulates. Sports guards, bleach, and Proform stay with Negar. */
export function caseIsNightguard(caseType: string | null | undefined) {
  const text = (caseType ?? "").trim().toLowerCase();
  return /night\s*guards?/.test(text) || /\bng\b/.test(text) || /ng\s*design/.test(text);
}

const STEFAN_EMAIL = "stefan.milisic@zann-lab.test";

/** Admins see every product. Technicians see their routed products plus unrouted types. Stefan sees Impression cases only; pass intake to canViewCase. */
export function canViewCaseType(actor: Pick<Actor, "email" | "role">, caseType: string | null | undefined, intake?: string | null) {
  if (actor.role !== "technician") return true;
  const email = (actor.email ?? "").trim().toLowerCase();
  if (email === STEFAN_EMAIL) return (intake ?? "").trim().toLowerCase() === "physical";
  if (email === PRODUCT_OWNERS.ned) return caseOnNedCaseList(caseType);
  const owners = ownerEmailsForCaseType(caseType);
  if (owners.length === 0) return true;
  return owners.includes(email);
}

export const technicianDepartments: Record<string, string> = {
  [PRODUCT_OWNERS.negar]: "Nightguards and Sports Guards",
  [STEFAN_EMAIL]: "Nightguards and Sports Guards",
  [PRODUCT_OWNERS.zoca]: "Crowns and Bridges",
  [PRODUCT_OWNERS.ned]: "Dentures, Partials, and Repairs",
};
