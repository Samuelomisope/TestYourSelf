import test from "node:test";
import assert from "node:assert/strict";
import { CLEAR_CONFIRM, LEARNING_DATA_FREE, LEARNING_DATA_INTRO, REMEMBER_NOTE, clearedMessage, describeRow, readItems, summaryLine } from "./learningData.js";

test("rows show numbers only, never a label about the student", () => {
  assert.deepEqual(describeRow({ topicLabel: "Rock Mechanics — Stress", score: 72.4, attempts: 3 }), { label: "Rock Mechanics — Stress", detail: "72% across 3 check-ins" });
  assert.equal(describeRow({ topicLabel: "x", score: 10, attempts: 1 }).detail, "10% across 1 check-in");
  assert.equal(describeRow({}).label, "A topic");
  assert.equal(describeRow({ score: 400, attempts: 2 }).detail, "100% across 2 check-ins");
  for (const text of [describeRow({ score: 5, attempts: 2 }).detail, summaryLine(2)]) assert.doesNotMatch(text, /weak|struggl|poor|bad|slow/i);
});

test("summary and cleared messages cover empty, one and many", () => {
  assert.equal(summaryLine(0), "Nothing is stored about you right now.");
  assert.equal(summaryLine(1), "1 topic remembered.");
  assert.equal(summaryLine(4), "4 topics remembered.");
  assert.equal(clearedMessage(0), "Nothing was stored, so there was nothing to delete.");
  assert.equal(clearedMessage(1), "Deleted 1 remembered topic.");
  assert.equal(clearedMessage(3), "Deleted 3 remembered topics.");
});

test("readItems tolerates a bad response", () => {
  assert.deepEqual(readItems({ items: [{ score: 1 }] }), [{ score: 1 }]);
  assert.deepEqual(readItems(null), []);
  assert.deepEqual(readItems({ items: "x" }), []);
});

test("the notices are honest about scope and the delete is a danger action", () => {
  assert.match(LEARNING_DATA_INTRO, /Premium/);
  assert.match(LEARNING_DATA_INTRO, /one low score never decides/);
  assert.match(LEARNING_DATA_FREE, /not recorded/);
  assert.match(REMEMBER_NOTE, /delete/i);
  assert.equal(CLEAR_CONFIRM.danger, true);
  assert.match(CLEAR_CONFIRM.message, /permanently/);
  assert.match(CLEAR_CONFIRM.message, /cannot be undone/);
});
