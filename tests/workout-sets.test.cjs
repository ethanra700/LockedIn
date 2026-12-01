/* eslint-disable @typescript-eslint/no-require-imports */
const assert = require("node:assert/strict");
const test = require("node:test");
const { loadTypeScript } = require("./load-typescript.cjs");

function setRequest(user, prisma, body) {
  const { POST } = loadTypeScript("src/app/api/workouts/[workoutId]/sets/route.ts", {
    "@/lib/auth": { getCurrentUser: async () => user },
    "@/lib/db": { prisma },
  });
  const request = new Request("http://localhost/api/workouts/workout-1/sets", {
    method: "POST",
    body: JSON.stringify(body),
  });
  return POST(request, { params: Promise.resolve({ workoutId: "workout-1" }) });
}

test("logging a set requires an authenticated user and an owned workout", async () => {
  assert.equal((await setRequest(null, {}, {})).status, 401);
  const prisma = { workout: { findFirst: async ({ where }) => {
    assert.deepEqual(where, { id: "workout-1", userId: "alice" });
    return null;
  } } };
  assert.equal((await setRequest({ id: "alice" }, prisma, {})).status, 404);
});

test("logging a set rejects completed workouts and invalid reps before writing", async () => {
  const user = { id: "alice" };
  const body = { exerciseId: "bench", reps: 0 };
  const closed = { workout: { findFirst: async () => ({ completedAt: new Date() }) } };
  const open = { workout: { findFirst: async () => ({ completedAt: null }) } };
  assert.match((await (await setRequest(user, closed, body)).json()).error, /already completed/i);
  const response = await setRequest(user, open, body);
  assert.equal(response.status, 400);
  assert.match((await response.json()).error, /reps must be a whole number/i);
});
