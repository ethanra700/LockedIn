const millisecondsPerDay = 86_400_000;
const weeklyPassLimit = 2;

function utcDay(date: Date) {
  return Math.floor(date.getTime() / millisecondsPerDay);
}

export function calculateStreak(
  completedWorkouts: Date[],
  restDayPasses: Date[],
  now: Date,
) {
  const today = utcDay(now);
  const workoutDays = new Set(completedWorkouts.map(utcDay).filter((day) => day <= today));
  const passDays = new Set(restDayPasses.map(utcDay).filter((day) => day <= today));
  const coveredDays = [...new Set([...workoutDays, ...passDays])].sort((a, b) => a - b);

  let longest = 0;
  let current = 0;
  let previousDay = -Infinity;
  for (const day of coveredDays) {
    if (day !== previousDay + 1) current = 0;
    if (workoutDays.has(day)) current++;
    longest = Math.max(longest, current);
    previousDay = day;
  }
  if (previousDay < today - 1) current = 0;

  const daysSinceMonday = (now.getUTCDay() + 6) % 7;
  const weekStart = today - daysSinceMonday;
  const passesUsedThisWeek = [...passDays].filter((day) => day >= weekStart).length;
  const hasTwoConsecutiveWorkoutDays = workoutDays.has(today - 2) && workoutDays.has(today - 1);
  const usedToday = passDays.has(today);
  const workedOutToday = workoutDays.has(today);

  return {
    current,
    longest,
    usedToday,
    workedOutToday,
    hasTwoConsecutiveWorkoutDays,
    passesUsedThisWeek,
    weeklyPassLimit,
    canUseToday: hasTwoConsecutiveWorkoutDays && !workedOutToday && !usedToday &&
      passesUsedThisWeek < weeklyPassLimit,
    today: new Date(today * millisecondsPerDay),
  };
}
