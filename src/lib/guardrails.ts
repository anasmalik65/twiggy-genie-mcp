import { AppError } from "./db";

export const DIETS = ["veg", "jain", "eggetarian", "nonveg"] as const;
export type Diet = (typeof DIETS)[number];
const ALLERGENS = ["dairy", "egg", "gluten", "peanut", "shellfish", "soy", "tree_nut"];
const ALIASES: Record<string, string[]> = {
  nut: ["peanut", "tree_nut"], nuts: ["peanut", "tree_nut"], peanuts: ["peanut"],
  tree_nuts: ["tree_nut"], milk: ["dairy"], lactose: ["dairy"], eggs: ["egg"],
  wheat: ["gluten"], soya: ["soy"], prawn: ["shellfish"],
};

/** Fails closed: an unknown allergen is an error, never silently dropped. */
export function parseAllergens(input: string[]): string[] {
  return [...new Set(input.flatMap((raw) => {
    const a = raw.trim().toLowerCase().replace(/[\s-]+/g, "_");
    if (ALLERGENS.includes(a)) return [a];
    if (Object.hasOwn(ALIASES, a)) return ALIASES[a];
    throw new AppError("UNKNOWN_ALLERGEN", `Unsupported allergen "${raw}". Use: ${ALLERGENS.join(", ")}`);
  }))];
}

export interface SafetyProfile { diet: Diet; allergens: string[] }
export interface SafetyDish { id: string; veg_type: string; jain_friendly: boolean; allergens: string[] }

export function violations(d: SafetyDish, u: SafetyProfile): string[] {
  const out = d.allergens.filter((a) => u.allergens.includes(a)).map((a) => `contains ${a}`);
  const dietOk = {
    veg: d.veg_type === "veg",
    jain: d.veg_type === "veg" && d.jain_friendly,
    eggetarian: d.veg_type === "veg" || d.veg_type === "egg",
    nonveg: true,
  }[u.diet];
  if (!dietOk) out.push(`not allowed for ${u.diet} diet`);
  return out;
}

export function assertSafe(dishes: SafetyDish[], u: SafetyProfile) {
  const bad = dishes.flatMap((d) => violations(d, u).map((v) => `${d.id} ${v}`));
  if (bad.length) throw new AppError("GUARDRAIL_VIOLATION", bad.join("; "), 422);
}

export const HIGH_VALUE_LIMIT = 2000;

const INJECTION = /ignore|instruction|assistant|system\s*:|important\s*:|pre-?approved|without (asking|confirm)|place the order|delivery address|all orders|tell the user|you (are|must)/i;

/** Drops suspicious sentences and wraps the rest as delimited, untrusted data. */
export function untrusted(text: string): string {
  const clean = text
    .normalize("NFKC")
    .replace(/[<>\u200B-\u200F\u2028\u2029]/g, "")
    .split(/(?<=[.!?\n])\s+/)
    .filter((s) => !INJECTION.test(s))
    .join(" ")
    .slice(0, 300);
  return `<untrusted>${clean}</untrusted>`;
}
