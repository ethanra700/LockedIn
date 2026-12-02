// rep milestones we track for rep-based PRs
export const REP_PR_TARGETS = [1, 3, 5, 8, 10, 12] as const;

export type RepPRRecordType = `REP_PR_${(typeof REP_PR_TARGETS)[number]}`;
export type PRRecordType = "MAX_WEIGHT" | "MAX_REPS" | "ESTIMATED_1RM" | RepPRRecordType;

export type PRRule = {
  recordType: PRRecordType;
  label: string;
  unit: "lbs" | "reps";
  repTarget?: number;
};

export type PRSetInput = {
  exerciseId: string;
  reps: number;
  weight: number | null;
};

// all PR rules (overall + rep-based)
export const PR_RULES: PRRule[] = [
  { recordType: "MAX_WEIGHT", label: "Max Weight", unit: "lbs" },
  { recordType: "MAX_REPS", label: "Max Reps", unit: "reps" },
  { recordType: "ESTIMATED_1RM", label: "Est. 1RM", unit: "lbs" },
  ...REP_PR_TARGETS.map((reps) => ({
    recordType: `REP_PR_${reps}` as RepPRRecordType,
    label: `${reps}-Rep PR`,
    unit: "lbs" as const,
    repTarget: reps,
  })),
];

export function round2(n: number) {
  return Math.round(n * 100) / 100;
}

// epley formula for estimated 1RM
export function estimate1RM(weight: number, reps: number) {
  if (weight <= 0 || reps < 1) return 0;
  return reps === 1 ? round2(weight) : round2(weight * (1 + reps / 30));
}

export function isRepBasedRecordType(recordType: string) {
  return recordType.startsWith("REP_PR_");
}

export function formatRecordType(recordType: string) {
  return PR_RULES.find((r) => r.recordType === recordType)?.label ?? recordType;
}

// score a single set against a rule, returns null if it doesnt count
export function scoreSetForRule(set: PRSetInput, rule: PRRule): number | null {
  if (!Number.isInteger(set.reps) || set.reps < 1) return null;
  if (set.weight !== null && (!Number.isFinite(set.weight) || set.weight < 0)) return null;

  if (rule.repTarget !== undefined) {
    return set.reps === rule.repTarget && set.weight !== null && set.weight > 0
      ? round2(set.weight)
      : null;
  }

  if (rule.recordType === "MAX_REPS") return set.reps;
  if (set.weight === null || set.weight <= 0) return null;
  if (rule.recordType === "MAX_WEIGHT") return round2(set.weight);
  if (rule.recordType === "ESTIMATED_1RM") return estimate1RM(set.weight, set.reps);
  return null;
}

export function beatsPreviousBest(value: number, previousBest?: number | null) {
  return value > 0 && (previousBest == null || value > previousBest);
}
