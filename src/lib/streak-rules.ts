const millisecondsPerDay = 86_400_000;
const passCooldownDays = 7;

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

  const lastPass = coveredDays.findLast((day) => passDays.has(day));
  const nextPassDay = lastPass === undefined ? today : lastPass + passCooldownDays;
  const usedToday = passDays.has(today);
  const workedOutToday = workoutDays.has(today);

  return {
    current,
    longest,
    usedToday,
    workedOutToday,
    canUseToday: current > 0 && !workedOutToday && nextPassDay <= today,
    availableOn: nextPassDay > today ? new Date(nextPassDay * millisecondsPerDay) : null,
    today: new Date(today * millisecondsPerDay),
  };
}
