import { prisma } from "@/lib/db";
import {
  PR_RULES,
  beatsPreviousBest,
  isRepBasedRecordType,
  scoreSetForRule,
  type PRRecordType,
  type PRRule,
  type PRSetInput,
} from "@/lib/pr-rules";

export type DetectedPR = {
  exerciseId: string;
  recordType: PRRecordType;
  value: number;
  reps: number;
  weight: number | null;
};

function keyOf(exerciseId: string, recordType: string) {
  return `${exerciseId}:${recordType}`;
}

// map each (exercise, rule) to the user's current best
export function buildBestMap(
  records: { exerciseId: string; recordType: string; value: number }[]
) {
  const bests = new Map<string, number>();
  for (const r of records) {
    const k = keyOf(r.exerciseId, r.recordType);
    if ((bests.get(k) ?? -Infinity) < r.value) bests.set(k, r.value);
  }
  return bests;
}

// keep only the best set per exercise/rule in this workout
function detectForRules(
  sets: PRSetInput[],
  rules: PRRule[],
  existingBests: Map<string, number>
): DetectedPR[] {
  const sessionBests = new Map<string, DetectedPR>();

  for (const set of sets) {
    for (const rule of rules) {
      const value = scoreSetForRule(set, rule);
      if (value === null) continue;

      const k = keyOf(set.exerciseId, rule.recordType);
      const current = sessionBests.get(k);
      if (!current || value > current.value) {
        sessionBests.set(k, {
          exerciseId: set.exerciseId,
          recordType: rule.recordType,
          value,
          reps: set.reps,
          weight: set.weight,
        });
      }
    }
  }

  return Array.from(sessionBests.entries())
    .filter(([k, pr]) => beatsPreviousBest(pr.value, existingBests.get(k)))
    .map(([, pr]) => pr);
}

// rep-based PRs only (1, 3, 5, 8, 10, 12 reps)
export function detectRepBasedPRs(sets: PRSetInput[], existingBests: Map<string, number>) {
  return detectForRules(
    sets,
    PR_RULES.filter((r) => isRepBasedRecordType(r.recordType)),
    existingBests
  );
}

export function detectPersonalRecords(sets: PRSetInput[], existingBests: Map<string, number>) {
  const coreRules = PR_RULES.filter((r) => !isRepBasedRecordType(r.recordType));
  return [
    ...detectForRules(sets, coreRules, existingBests),
    ...detectRepBasedPRs(sets, existingBests),
  ];
}

// check all PR rules against past records and save any new ones
export async function detectAndSaveWorkoutPRs(
  userId: string,
  workoutId: string,
  sets: PRSetInput[],
  achievedAt = new Date()
) {
  if (sets.length === 0) return [];

  const exerciseIds = [...new Set(sets.map((s) => s.exerciseId))];
  const prior = await prisma.personalRecord.findMany({
    where: { userId, exerciseId: { in: exerciseIds } },
    select: { exerciseId: true, recordType: true, value: true },
  });

  const detected = detectPersonalRecords(sets, buildBestMap(prior));
  return Promise.all(
    detected.map((pr) =>
      prisma.personalRecord.create({
        data: { userId, workoutId, achievedAt, ...pr },
        include: { exercise: true },
      })
    )
  );
}
