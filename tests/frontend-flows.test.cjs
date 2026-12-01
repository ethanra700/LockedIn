/* eslint-disable @typescript-eslint/no-require-imports -- Node test runner uses CommonJS module loading. */
const test = require('node:test');
const assert = require('node:assert/strict');
const { loadTypeScript } = require('./load-typescript.cjs');
const current = { id: 'owner' };
const auth = { getCurrentUser: async () => current };
const request = (body, method = 'POST') => new Request('http://localhost/api', { method, headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
const context = id => ({ params: Promise.resolve({ workoutId: id, postId: id, friendshipId: id }) });

test('sharing a workout requires ownership and completion; text posts remain supported', async () => {
 let created;
 const prisma = { workout: { findFirst: async query => { assert.equal(query.where.userId, 'owner'); assert.deepEqual(query.where.completedAt, { not: null }); return null; } }, post: { create: async value => { created = value; return value.data; } } };
 const route = loadTypeScript('src/app/api/posts/route.ts', { '@/lib/auth': auth, '@/lib/db': { prisma } });
 assert.equal((await route.POST(request({ workoutId: 'someone-elses-workout' }))).status, 400);
 assert.equal(created, undefined);
 assert.equal((await route.POST(request({ caption: '  Progress  ', userId: 'stranger' }))).status, 201);
 assert.deepEqual(created.data, { userId: 'owner', caption: 'Progress' });
 assert.equal((await route.POST(request({ caption: '   ' }))).status, 400);
});

test('post removal is scoped to the session author, never a supplied author', async () => {
 let where;
 const route = loadTypeScript('src/app/api/posts/[postId]/route.ts', { '@/lib/auth': auth, '@/lib/db': { prisma: { post: { deleteMany: async query => { where = query.where; return { count: 0 }; } } } } });
 assert.equal((await route.DELETE(request({ userId: 'stranger' }, 'DELETE'), context('post'))).status, 404);
 assert.deepEqual(where, { id: 'post', userId: 'owner' });
 const denied = loadTypeScript('src/app/api/posts/[postId]/route.ts', { '@/lib/auth': { getCurrentUser: async () => null }, '@/lib/db': {} });
 assert.equal((await denied.DELETE(request({}, 'DELETE'), context('post'))).status, 401);
});

test('comment removal requires the exact post, comment, and session author', async () => {
 let where;
 const route = loadTypeScript('src/app/api/posts/[postId]/comments/route.ts', { '@/lib/post-access': {}, '@/lib/supabase/server-client': { createSupabaseServerClient: async () => ({ auth: { getUser: async () => ({ data: { user: current }, error: null }) } }) }, '@/lib/db': { prisma: { comment: { deleteMany: async query => { where = query.where; return { count: 1 }; } } } } });
 const response = await route.DELETE(new Request('http://localhost/api?commentId=comment'), context('post'));
 assert.equal(response.status, 200);
 assert.deepEqual(where, { id: 'comment', postId: 'post', userId: 'owner' });
});

test('workout editing rejects invalid sets before any transaction', async () => {
 let writes = 0;
 const workout = { id: 'workout', title: 'Workout', startedAt: new Date('2020-01-01'), completedAt: null, sets: [{ id: 'set' }], exercises: [] };
 const route = loadTypeScript('src/app/api/workouts/[workoutId]/route.ts', { '@/lib/auth': auth, '@/lib/rebuild-records': {}, '@/lib/supabase-storage': {}, '@/lib/db': { prisma: { workout: { findFirst: async query => { assert.equal(query.where.userId, 'owner'); return workout; } }, $transaction: async () => { writes++; } } } });
 for (const sets of [[{ id: 'set', reps: 0, weight: 20 }], [{ id: 'set', reps: 2, weight: -1 }], [{ id: 'foreign-set', reps: 2, weight: 20 }], [{ id: 'set', reps: 2, weight: 20 }, { id: 'set', reps: 3, weight: 20 }]]) {
  assert.equal((await route.PATCH(request({ title: 'Updated', sets }, 'PATCH'), context('workout'))).status, 400);
 }
 assert.equal(writes, 0);
});

test('completing a workout does not publish a social post', async () => {
 let published = 0; let recorded = 0;
 const prisma = { workout: { findFirst: async () => ({ id: 'workout', userId: 'owner', completedAt: null, sets: [] }), findUnique: async () => ({ id: 'workout' }) }, $transaction: async callback => callback({ workout: { updateMany: async () => ({ count: 1 }) }, post: { create: async () => { published++; } } }) };
 const route = loadTypeScript('src/app/api/workouts/[workoutId]/complete/route.ts', { '@/lib/auth': auth, '@/lib/db': { prisma }, '@/lib/pr-detection': { detectAndSaveWorkoutPRs: async () => { recorded++; return []; } } });
 assert.equal((await route.POST(request({}), context('workout'))).status, 200);
 assert.equal(recorded, 1); assert.equal(published, 0);
});

test('shared navigation connects all five destinations and separate create actions', () => {
 const React = require('react'); const { renderToStaticMarkup } = require('react-dom/server');
 const Navigation = loadTypeScript('src/components/AppNavigation.tsx', { 'next/navigation': { usePathname: () => '/profile', useRouter: () => ({ replace() {} }) }, 'next/link': { default: ({ children, ...props }) => React.createElement('a', props, children) } }).default;
 const html = renderToStaticMarkup(React.createElement(Navigation));
 for (const href of ['/dashboard','/search','/activity','/profile','/create','/workouts?new=1']) assert.ok(html.includes(`href="${href}"`), href);
 assert.ok(html.includes('aria-haspopup="dialog"'));
 assert.ok(html.includes('aria-current="page"'));
});

test('removing an exercise is limited to the current user’s active workout', async () => {
 let writes = 0;
 const route = loadTypeScript('src/app/api/workouts/[workoutId]/exercises/route.ts', { '@/lib/auth': auth, '@/lib/db': { prisma: { workout: { findFirst: async query => { assert.deepEqual(query.where, { id: 'workout', userId: 'owner' }); return { completedAt: new Date() }; } }, $transaction: async () => { writes++; } } } });
 assert.equal((await route.DELETE(request({ exerciseId: 'exercise' }, 'DELETE'), context('workout'))).status, 404);
 assert.equal(writes, 0);
});

test('record rebuilding derives improvements in historical order, rather than incrementing a counter', async () => {
 const logic = loadTypeScript('src/lib/pr-detection.ts', { '@/lib/db': {}, '@/lib/pr-rules': loadTypeScript('src/lib/pr-rules.ts') });
 const { rebuildRecords } = loadTypeScript('src/lib/rebuild-records.ts', { '@/lib/pr-detection': logic });
 let removed; let created;
 const workouts = [
  { id: 'first', completedAt: new Date('2020-01-01'), sets: [{ exerciseId: 'exercise', reps: 5, weight: 100 }] },
  { id: 'tie', completedAt: new Date('2020-01-02'), sets: [{ exerciseId: 'exercise', reps: 5, weight: 100 }] },
  { id: 'best', completedAt: new Date('2020-01-03'), sets: [{ exerciseId: 'exercise', reps: 5, weight: 120 }] },
 ];
 await rebuildRecords('owner', { workout: { findMany: async () => workouts }, personalRecord: { deleteMany: async query => { removed = query.where; }, createMany: async query => { created = query.data; } } });
 assert.deepEqual(removed, { userId: 'owner' });
 assert.ok(created.length > 0);
 assert.ok(created.every(record => record.userId === 'owner' && record.workoutId !== 'tie'));
 assert.equal(created.find(record => record.workoutId === 'best' && record.recordType === 'MAX_WEIGHT').value, 120);
});

test('password callback only permits local approved destinations', async () => {
 const route = loadTypeScript('src/app/auth/callback/route.ts', { '@/lib/supabase/server-client': { createSupabaseServerClient: async () => ({ auth: { exchangeCodeForSession: async () => ({ error: null }) } }) } });
 const response = await route.GET(new Request('http://localhost/auth/callback?code=test&next=https://example.invalid/steal'));
 assert.equal(response.headers.get('location'), 'http://localhost/dashboard');
 const recovery = await route.GET(new Request('http://localhost/auth/callback?code=test&next=/reset-password'));
 assert.equal(recovery.headers.get('location'), 'http://localhost/reset-password');
});
