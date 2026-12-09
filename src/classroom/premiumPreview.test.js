import test from "node:test";
import assert from "node:assert/strict";
import { DISMISS_FOR_MS, PREVIEW_KEY, SHOW_EVERY_MS, readPreview, recordCompleted, shouldShowPreview, writePreview } from "./premiumPreview.js";

const NOW = 1_800_000_000_000;
const base = { premium: false, premiumKnown: true, now: NOW };
const done = { completed: ["s1"], shownAt: 0, dismissedAt: 0 };
const memory = () => { const m = new Map(); return { getItem: (k) => m.get(k) ?? null, setItem: (k, v) => m.set(k, v) }; };

test("shows to a free student after one finished lesson", () => {
  assert.equal(shouldShowPreview({ ...base, state: done }), true);
});

test("never shows before a lesson is finished", () => {
  assert.equal(shouldShowPreview({ ...base, state: { ...done, completed: [] } }), false);
});

test("never shows to Premium students, or while the plan is unknown", () => {
  assert.equal(shouldShowPreview({ ...base, premium: true, state: done }), false);
  assert.equal(shouldShowPreview({ ...base, premiumKnown: false, state: done }), false);
});

test("shows at most once a week", () => {
  assert.equal(shouldShowPreview({ ...base, state: { ...done, shownAt: NOW - SHOW_EVERY_MS + 1000 } }), false);
  assert.equal(shouldShowPreview({ ...base, state: { ...done, shownAt: NOW - SHOW_EVERY_MS - 1000 } }), true);
});

test("a dismissal hides it for 30 days", () => {
  assert.equal(shouldShowPreview({ ...base, state: { ...done, dismissedAt: NOW - DISMISS_FOR_MS + 1000 } }), false);
  assert.equal(shouldShowPreview({ ...base, state: { ...done, dismissedAt: NOW - DISMISS_FOR_MS - 1000 } }), true);
});

test("a lesson counts once and the list stays short", () => {
  const once = recordCompleted(recordCompleted({ completed: [], shownAt: 0, dismissedAt: 0 }, "a"), "a");
  assert.deepEqual(once.completed, ["a"]);
  let s = once;
  for (let i = 0; i < 30; i++) s = recordCompleted(s, `x${i}`);
  assert.equal(s.completed.length, 20);
});

test("saved state round-trips and bad or missing storage gives a clean state", () => {
  const storage = memory();
  writePreview(storage, { completed: ["a"], shownAt: 5, dismissedAt: 6 });
  assert.deepEqual(readPreview(storage), { completed: ["a"], shownAt: 5, dismissedAt: 6 });
  storage.setItem(PREVIEW_KEY, "not json");
  assert.deepEqual(readPreview(storage), { completed: [], shownAt: 0, dismissedAt: 0 });
  assert.deepEqual(readPreview(undefined), { completed: [], shownAt: 0, dismissedAt: 0 });
  assert.doesNotThrow(() => writePreview(undefined, done));
});
