import test from "node:test";
import assert from "node:assert/strict";
import { countdownView } from "./examCountdown.js";

const now = new Date(2026, 10, 2, 9, 0); // 2 Nov 2026, local
const plan = (examDate) => ({ subject: "MME 311", examDate });

test("no exam date, no countdown", () => {
  assert.equal(countdownView({ subject: "x", examDate: null }, now), null);
  assert.equal(countdownView(null, now), null);
  assert.equal(countdownView({ examDate: "not a date" }, now), null);
});

test("counts whole calendar days and gets more urgent as the exam nears", () => {
  const far = countdownView(plan(new Date(2026, 11, 14, 12).toISOString()), now);
  assert.deepEqual([far.big, far.tone, far.label], ["42", "calm", "days to MME 311"]);
  assert.match(far.detail, /6 weeks/);
  assert.equal(countdownView(plan(new Date(2026, 10, 12, 12).toISOString()), now).tone, "soon");
  assert.equal(countdownView(plan(new Date(2026, 10, 5, 12).toISOString()), now).tone, "urgent");
});

test("says tomorrow, today and passed in plain words", () => {
  const tomorrow = countdownView(plan(new Date(2026, 10, 3, 12).toISOString()), now);
  assert.deepEqual([tomorrow.big, tomorrow.label], ["1", "day to MME 311"]);
  assert.match(tomorrow.detail, /Tomorrow/);
  const today = countdownView(plan(new Date(2026, 10, 2, 12).toISOString()), now);
  assert.deepEqual([today.big, today.tone], ["Today", "today"]);
  const past = countdownView(plan(new Date(2026, 10, 1, 12).toISOString()), now);
  assert.deepEqual([past.big, past.tone], ["Done", "passed"]);
});
