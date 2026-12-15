// node scripts/test-publish-gate.mjs
import assert from "node:assert/strict";
import { publishReason } from "./publish-gate.mjs";

const now = Date.parse("2026-12-16T12:30:00Z");
const set = (game, keys = [], fetchedAt = "2026-12-16T10:00:00Z") => [
  { fetchedAt, games: [{ gmkey: "A", date: "d", time: "19:00", homeShort: "SK", awayShort: "KT", ...game }] },
  { byGmkey: Object.fromEntries(keys.map((k) => [k, {}])) },
];
const sched = { status: "scheduled" };
const final = { status: "final", homeScore: 75, awayScore: 92 };

assert.equal(publishReason(set(sched), set(sched), now), null);
assert.equal(publishReason(set(sched), set({ status: "live", homeScore: 10, awayScore: 8 }, ["A"]), now), null);
assert.ok(publishReason(set(sched), set(final), now));
assert.ok(publishReason(set(final), set(final, ["A"]), now), "박스스코어 늦게 도착");
assert.ok(publishReason(set(sched), set({ ...sched, time: "14:00" }), now), "시간 변경");
assert.ok(publishReason(set(sched, [], "2026-12-15T12:00:00Z"), set(sched), now), "24시간 경과");
console.log("publish-gate OK");
