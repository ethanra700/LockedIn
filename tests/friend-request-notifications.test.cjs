/* eslint-disable @typescript-eslint/no-require-imports */
const assert = require("node:assert/strict");
const test = require("node:test");
const React = require("react");
const { renderToStaticMarkup } = require("react-dom/server");
const { loadTypeScript } = require("./load-typescript.cjs");

test("Activity displays a badge in both navigation menus only when requests are pending", () => {
  const Navigation = loadTypeScript("src/components/AppNavigation.tsx", {
    "next/navigation": { usePathname: () => "/activity", useRouter: () => ({ replace() {} }) },
    "next/link": { default: ({ children, ...props }) => React.createElement("a", props, children) },
  }).default;
  const render = (pendingFriendRequests) => renderToStaticMarkup(React.createElement(Navigation, { pendingFriendRequests }));

  assert.equal(render(0).includes("pending friend request"), false);
  assert.equal((render(1).match(/1 pending friend request</g) ?? []).length, 2);
  assert.equal((render(2).match(/2 pending friend requests</g) ?? []).length, 2);
});

test("Activity shows incoming pending requests in the feed", async () => {
  const createdAt = new Date("2026-12-01T12:00:00Z");
  const ActivityPage = loadTypeScript("src/app/activity/page.tsx", {
    "@/lib/auth": { getCurrentUser: async () => ({ id: "receiver" }) },
    "@/lib/db": { prisma: {
      friendship: { findMany: async ({ where }) => {
        if (where.status === "BLOCKED") return [];
        assert.deepEqual(where, { receiverId: "receiver", status: "PENDING" });
        return [{ id: "request-1", sender: { username: "sam" }, createdAt }];
      } },
      like: { findMany: async () => [] },
      comment: { findMany: async () => [] },
      personalRecord: { findMany: async () => [] },
    } },
    "@/components/AppShell": { default: "main" },
    "@/components/ActivityList": { default: "div" },
  }).default;

  const page = await ActivityPage();
  const list = React.Children.only(page.props.children);
  assert.deepEqual(list.props.items, [{
    id: "friend-request:request-1",
    title: "@sam sent you a friend request",
    detail: "",
    date: createdAt.toISOString(),
    friendRequestId: "request-1",
  }]);
});

test("friend requests have an inline Accept action and hide only their own timestamps", async () => {
  const calls = [];
  const ActivityList = loadTypeScript("src/components/ActivityList.tsx", {
    "next/navigation": { useRouter: () => ({ refresh: () => calls.push("refresh") }) },
    "next/link": { default: ({ children, ...props }) => React.createElement("a", props, children) },
    react: { ...React, useState: (initial) => [initial, () => {}], useSyncExternalStore: () => "[]" },
    "@/lib/client-api": {
      apiRequest: async (url, options) => calls.push({ url, ...options }),
      jsonBody: (body, method) => ({ method, body: JSON.stringify(body) }),
    },
  }).default;
  const date = "2026-12-01T12:00:00.000Z";
  const items = [
    { id: "request", title: "Friend request", detail: "", date, friendRequestId: "request-1" },
    { id: "like", title: "Post like", detail: "An update", date, href: "/posts/post" },
  ];
  const list = ActivityList({ items, userId: "receiver" });
  const requestHtml = renderToStaticMarkup(React.createElement(ActivityList, { items: items.slice(0, 1), userId: "receiver" }));
  const likeHtml = renderToStaticMarkup(React.createElement(ActivityList, { items: items.slice(1), userId: "receiver" }));
  assert.match(requestHtml, />Accept<\/button>/);
  assert.doesNotMatch(requestHtml, /<time/);
  assert.doesNotMatch(requestHtml, /href=/);
  assert.match(likeHtml, /<time/);

  const [requestCard] = list.props.children.find(Array.isArray);
  const [acceptAction] = requestCard.props.children[1].props.children;
  const [button] = acceptAction.type(acceptAction.props).props.children;
  await button.props.onClick();
  assert.deepEqual(calls, [
    { url: "/api/friends/requests/request-1", method: "PATCH", body: '{"action":"accept"}' },
    "refresh",
  ]);
});
