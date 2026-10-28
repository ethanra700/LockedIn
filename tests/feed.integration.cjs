/* eslint-disable @typescript-eslint/no-require-imports -- Node CommonJS loader is required to run the generated Prisma TypeScript in these integration tests. */
// Opt in with RUN_DB_TESTS=1. All fixtures live in a rolled-back transaction.
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");
const Module = require("node:module");
const { randomUUID } = require("node:crypto");
const ts = require("typescript");

function loadRoute(file, dependencies) {
  const routeModule = { exports: {} };
  const source = ts.transpileModule(fs.readFileSync(path.join(__dirname, "..", file), "utf8"), {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
  }).outputText;
  const execute = vm.runInThisContext(`(function(require,module,exports){${source}\n})`);
  execute(name => dependencies[name] ?? require(name), routeModule, routeModule.exports);
  return routeModule.exports;
}

function prismaClient() {
  const previous = Module._extensions[".ts"];
  Module._extensions[".ts"] = (module, filename) => {
    const source = fs.readFileSync(filename, "utf8").replaceAll("import.meta.url", 'require("node:url").pathToFileURL(__filename).href');
    module._compile(ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 } }).outputText, filename);
  };
  try { return require("../src/generated/prisma/client.ts").PrismaClient; }
  finally { if (previous) Module._extensions[".ts"] = previous; else delete Module._extensions[".ts"]; }
}

test("feed includes self and accepted friends, respects privacy, and paginates newest first", { skip: process.env.RUN_DB_TESTS !== "1" }, async () => {
  require("dotenv").config({ path: path.join(__dirname, "..", ".env.local"), quiet: true });
  const PrismaClient = prismaClient();
  const { PrismaPg } = require("@prisma/adapter-pg");
  const prisma = new PrismaClient({ adapter: new PrismaPg({ connectionString: process.env.DATABASE_URL }) });
  const rollback = new Error("Roll back test fixtures");
  try {
    await assert.rejects(prisma.$transaction(async tx => {
      const users = [];
      for (let i = 0; i < 7; i++) {
        const id = randomUUID();
        users.push(await tx.user.create({ data: { id, username: `test-${id}`, email: `${id}@example.invalid`, privacy: i === 0 || i === 3 ? "PRIVATE" : i === 5 ? "PUBLIC" : "FRIENDS" } }));
      }
      const [self, outgoing, incoming, privateFriend, pending, stranger, blocked] = users;
      await tx.friendship.createMany({ data: [
        { senderId: self.id, receiverId: outgoing.id, status: "ACCEPTED" },
        { senderId: incoming.id, receiverId: self.id, status: "ACCEPTED" },
        { senderId: self.id, receiverId: privateFriend.id, status: "ACCEPTED" },
        { senderId: pending.id, receiverId: self.id, status: "PENDING" },
        { senderId: self.id, receiverId: blocked.id, status: "BLOCKED" },
      ] });
      const allowed = [];
      for (let i = 0; i < 25; i++) {
        allowed.push(await tx.post.create({ data: { userId: [self, outgoing, incoming][i % 3].id, caption: `Test post ${i}`, createdAt: new Date(Date.UTC(2020, 0, 1, 0, Math.floor(i / 2))) } }));
      }
      allowed.push(await tx.post.create({ data: { userId: privateFriend.id, caption: "Private update for accepted friends", createdAt: new Date("2020-01-02") } }));
      for (const user of [pending, stranger, blocked]) {
        await tx.post.create({ data: { userId: user.id, caption: "Must not appear", createdAt: new Date("2030-01-01") } });
      }
      const exercise = await tx.exercise.create({ data: { name: `Test exercise ${randomUUID()}` } });
      const workout = await tx.workout.create({ data: { userId: self.id, title: "Saved workout", sets: { create: [{ exerciseId: exercise.id, setNumber: 1, reps: 8 }, { exerciseId: exercise.id, setNumber: 2, reps: 10 }] }, photos: { create: { storageKey: "integration-test/unavailable.webp", imageUrl: "supabase://test/unavailable.webp" } } } });
      await tx.post.update({ where: { id: allowed[0].id }, data: { workoutId: workout.id } });
      await tx.post.update({ where: { id: allowed[allowed.length - 1].id }, data: { workoutId: workout.id } });
      const dependencies = {
        "@/lib/db": { prisma: tx },
        "@/lib/supabase/server-client": { createSupabaseServerClient: async () => ({ auth: { getUser: async () => ({ data: { user: self }, error: null }) } }) },
        "@/lib/supabase-storage": { PHOTO_BUCKET: "test", getSupabaseStorage: () => { throw new Error("Storage should not be needed for text posts"); } },
      };
      const { GET } = loadRoute("src/app/api/feed/route.ts", dependencies);
      const first = await (await GET(new Request("http://localhost/api/feed"))).json();
      assert.equal(first.posts.length, 20);
      assert.ok(first.nextCursor);
      const second = await (await GET(new Request(`http://localhost/api/feed?cursor=${first.nextCursor}`))).json();
      assert.equal(second.posts.length, 6);
      assert.equal(second.nextCursor, null);
      const expected = allowed.sort((a, b) => b.createdAt - a.createdAt || b.id.localeCompare(a.id)).map(post => post.id);
      assert.deepEqual([...first.posts, ...second.posts].map(post => post.id), expected);
      assert.ok(first.posts.some(post => post.author.id === self.id), "own PRIVATE profile posts remain visible to self");

      assert.ok(first.posts.some(post => post.author.id === privateFriend.id), "accepted friends can see PRIVATE profiles");
      const workoutPost = [...first.posts, ...second.posts].find(post => post.id === allowed.find(post => post.caption === "Test post 0").id);
      assert.equal(first.posts.find(post => post.author.id === privateFriend.id).workout, null, "a post cannot expose another author’s workout");
      assert.equal(workoutPost.workout.title, "Saved workout");
      assert.equal(workoutPost.workout.exerciseCount, 1);
      assert.equal(workoutPost.workout.setCount, 2);
      assert.deepEqual(workoutPost.workout.exercises, [exercise.name]);
      assert.equal(workoutPost.workout.photos[0].url, null, "unavailable storage does not break the feed");
      assert.ok(Object.hasOwn(workoutPost.author, "profileImage"));
      assert.equal(Object.hasOwn(workoutPost.author, "email"), false);
      const access = loadRoute("src/lib/post-access.ts", { "server-only": {}, "@/lib/db": { prisma: tx } });
      for (const friend of [self, outgoing, incoming, privateFriend]) {
        const post = await tx.post.findFirst({ where: { userId: friend.id } });
        assert.equal(await access.canAccessPost(post.id, self.id), true);
      }
      for (const nonFriend of [pending, stranger, blocked]) {
        const post = await tx.post.findFirst({ where: { userId: nonFriend.id } });
        assert.equal(await access.canAccessPost(post.id, self.id), false);
      }
      assert.equal(await access.canAccessPost(randomUUID(), self.id), false);

      // Losing all friendships must not hide the user's own posts.
      await tx.friendship.deleteMany({ where: { OR: [{ senderId: self.id }, { receiverId: self.id }] } });
      const alone = await (await GET(new Request("http://localhost/api/feed"))).json();
      assert.equal(alone.posts.length, allowed.filter(post => post.userId === self.id).length);
      assert.ok(alone.posts.every(post => post.author.id === self.id));

      const postRoute = loadRoute("src/app/api/posts/route.ts", { "@/lib/db": { prisma: tx }, "@/lib/auth": { getCurrentUser: async () => self } });
      const createRequest = body => new Request("http://localhost/api/posts", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
      assert.equal((await postRoute.POST(createRequest({ caption: "  " }))).status, 400);
      assert.equal((await postRoute.POST(createRequest({ caption: "x".repeat(2001) }))).status, 400);
      const response = await postRoute.POST(createRequest({ caption: "  My workout update  ", userId: stranger.id }));
      assert.equal(response.status, 201);
      const created = (await response.json()).post;
      assert.equal(created.userId, self.id, "post ownership comes from the session");
      assert.equal(created.caption, "My workout update");
      const noAuth = loadRoute("src/app/api/posts/route.ts", { "@/lib/db": { prisma: tx }, "@/lib/auth": { getCurrentUser: async () => null } });
      assert.equal((await noAuth.POST(createRequest({ caption: "No session" }))).status, 401);
      throw rollback;
    }, { timeout: 45000 }), error => error === rollback);
  } finally { await prisma.$disconnect(); }
});
