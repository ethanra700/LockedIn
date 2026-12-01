/* eslint-disable @typescript-eslint/no-require-imports */
const assert = require("node:assert/strict");
const test = require("node:test");
const { loadTypeScript } = require("./load-typescript.cjs");
const { calculateStreak } = loadTypeScript("src/lib/streak-rules.ts");

function streak(workouts, passes, now) {
  return calculateStreak(workouts.map((day) => new Date(day)), passes.map((day) => new Date(day)), new Date(now));
}

test("streak counts distinct workout dates and resets after an uncovered day", () => {
  const workouts = ["2026-12-01T01:00Z", "2026-12-01T23:00Z", "2026-12-02"];
  const active = streak(workouts, [], "2026-12-03");
  assert.equal(active.current, 2);
  assert.equal(active.longest, 2);
  const broken = streak(workouts, [], "2026-12-04");
  assert.equal(broken.current, 0);
  assert.equal(broken.longest, 2);
});

test("a pass preserves the streak but cannot substitute for a qualifying workout day", () => {
  const workouts = ["2026-12-01", "2026-12-02"];
  assert.equal(streak(workouts, [], "2026-12-03").canUseToday, true);
  const claimed = streak(workouts, ["2026-12-03"], "2026-12-03");
  assert.equal(claimed.current, 2);
  assert.equal(claimed.canUseToday, false);
  assert.equal(streak(workouts, ["2026-12-03"], "2026-12-04").canUseToday, false);
  const resumed = streak([...workouts, "2026-12-04"], ["2026-12-03"], "2026-12-04");
  assert.equal(resumed.current, 3);
  assert.equal(resumed.workedOutToday, true);
  assert.equal(resumed.canUseToday, false);
});

test("two passes exhaust the quota until Monday at midnight UTC", () => {
  const passes = ["2026-12-01", "2026-12-03"];
  const sunday = streak(["2026-12-04", "2026-12-05"], passes, "2026-12-06T23:59:59Z");
  assert.equal(sunday.passesUsedThisWeek, 2);
  assert.equal(sunday.canUseToday, false);
  const monday = streak(["2026-12-05", "2026-12-06"], passes, "2026-12-07T00:00:00Z");
  assert.equal(monday.passesUsedThisWeek, 0);
  assert.equal(monday.canUseToday, true);
});
