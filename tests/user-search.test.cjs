/* eslint-disable @typescript-eslint/no-require-imports */
const assert = require("node:assert/strict");
const test = require("node:test");
const { loadTypeScript } = require("./load-typescript.cjs");

function search(term, user, prisma) {
  const { GET } = loadTypeScript("src/app/api/users/route.ts", {
    "@/lib/auth": { getCurrentUser: async () => user },
    "@/lib/db": { prisma },
  });
  const url = new URL("http://localhost/api/users");
  url.searchParams.set("query", term);
  return GET(new Request(url));
}

test("search requires sign-in and skips queries shorter than two characters", async () => {
  assert.equal((await search("alice", null, {})).status, 401);
  const short = await search("@a", { id: "viewer" }, {});
  assert.equal(short.status, 200);
  assert.deepEqual(await short.json(), { users: [] });
});

test("search supports names and handles while excluding the viewer and blocks in either direction", async () => {
  const user = { id: "viewer" };
  const result = { id: "match", username: "alice_fit", displayName: "Alice", profileImage: null };
  const queries = [];
  const prisma = {
    friendship: {
      findMany: async ({ where }) => {
        assert.deepEqual(where, {
          status: "BLOCKED",
          OR: [{ senderId: user.id }, { receiverId: user.id }],
        });
        return [
          { senderId: user.id, receiverId: "blocked-by-viewer" },
          { senderId: "blocked-viewer", receiverId: user.id },
        ];
      },
    },
    user: { findMany: async (query) => { queries.push(query); return [result]; } },
  };
  for (const term of ["  ALICE  ", "@Alice_Fit"]) {
    const response = await search(term, user, prisma);
    assert.equal(response.status, 200);
    assert.deepEqual(await response.json(), { users: [result] });
  }
  const name = { contains: "ALICE", mode: "insensitive" };
  assert.deepEqual(queries[0].where.OR, [{ username: name }, { displayName: name }]);
  assert.deepEqual(queries[1].where.OR, [{ username: { contains: "Alice\\_Fit", mode: "insensitive" } }]);
  assert.deepEqual(queries[1].where.id.notIn, [user.id, "blocked-by-viewer", "blocked-viewer"]);
});
