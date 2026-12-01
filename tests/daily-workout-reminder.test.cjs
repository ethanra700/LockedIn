/* eslint-disable @typescript-eslint/no-require-imports */
const assert = require("node:assert/strict");
const test = require("node:test");
const { loadTypeScript } = require("./load-typescript.cjs");

function reminderFixture() {
  let now = "2026-12-01T23:59:59Z";
  let completedWorkout = null;
  const jar = new Map();
  const queries = [];
  const Reminder = loadTypeScript("src/components/DailyWorkoutReminder.tsx", {
    "@/lib/auth": { getCurrentUser: async () => ({ id: "alice" }) },
    "@/lib/db": { prisma: { workout: { findFirst: async (query) => {
      queries.push(query);
      return completedWorkout;
    } } } },
    "next/headers": { cookies: async () => ({
      get: (key) => jar.get(key),
      set: (key, value) => jar.set(key, { value }),
    }) },
    "next/link": { default: "a" },
  }, {
    Date: class extends Date {
      constructor(value = now) { super(value); }
    },
  }).default;

  return {
    queries,
    render: (userId = "alice") => Reminder({ userId }),
    finishWorkout: () => { completedWorkout = { id: "workout" }; },
    advanceToTomorrow: () => { now = "2026-12-02T00:00:00Z"; },
  };
}

test("dashboard reminder looks for an account's completed workouts within today's UTC bounds", async () => {
  const fixture = reminderFixture();
  assert.equal((await fixture.render()).type, "aside");
  const { where } = fixture.queries[0];
  assert.equal(where.userId, "alice");
  assert.equal(where.completedAt.gte.toISOString(), "2026-12-01T00:00:00.000Z");
  assert.equal(where.completedAt.lt.toISOString(), "2026-12-02T00:00:00.000Z");
  fixture.finishWorkout();
  assert.equal(await fixture.render(), null);
});

test("dismissing today's reminder affects only the signed-in account and current UTC day", async () => {
  const fixture = reminderFixture();
  const reminder = await fixture.render();
  const controls = reminder.props.children.find((child) => child.type === "div");
  const form = controls.props.children.find((child) => child.type === "form");
  await form.props.action();
  assert.equal(await fixture.render(), null);
  assert.equal((await fixture.render("bob")).type, "aside");
  fixture.advanceToTomorrow();
  await form.props.action();
  assert.equal((await fixture.render()).type, "aside");
});
