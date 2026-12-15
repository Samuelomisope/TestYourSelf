import test from "node:test";
import assert from "node:assert/strict";
import { resultBody, topicTallies } from "./practiceResult.js";

const questions = [{ topicId: "a" }, { topicId: "a" }, { topicId: "b" }, {}];
const rows = [{ ok: true }, { ok: false }, { ok: true }, { ok: true }];

test("tallies only tagged questions", () => {
  assert.deepEqual(topicTallies(questions, rows), [{ topicId: "a", correct: 1, asked: 2 }, { topicId: "b", correct: 1, asked: 1 }]);
  assert.deepEqual(topicTallies(null, null), []);
});
test("body for a plan session includes topics; plain session does not", () => {
  const result = { correct: 3, total: 4, rows };
  assert.deepEqual(resultBody({ paperId: "p", planId: "x", result, questions }), { materialId: "p", score: 3, total: 4, planId: "x", topics: topicTallies(questions, rows) });
  assert.deepEqual(resultBody({ paperId: "p", result, questions }), { materialId: "p", score: 3, total: 4 });
});
test("nothing to save when invalid", () => {
  assert.equal(resultBody({ paperId: "p", result: { correct: 0, total: 0, rows: [] }, questions: [] }), null);
  assert.equal(resultBody({ paperId: "p", result: { correct: 0, total: 60, rows: [] }, questions: [] }), null);
  assert.equal(resultBody({ paperId: "", result: { correct: 1, total: 2, rows: [] }, questions: [] }), null);
});
