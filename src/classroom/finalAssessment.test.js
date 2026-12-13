import test from "node:test";
import assert from "node:assert/strict";
import { buildFinalAnswers, canSubmitFinal, describeFinal, emptyTheory, finalCardView, finalErrorMessage, finalReducer, initialFinal, reviseReason, THEORY_MAX } from "./finalAssessment.js";

const questions = [
  { id: "q1", kind: "MCQ", options: ["a", "b"] },
  { id: "q2", kind: "SHORT" },
  { id: "q3", kind: "MCQ", options: ["a", "b"] },
];

test("the test moves through loading, answering, sending and the result", () => {
  let s = finalReducer(initialFinal, { type: "open" });
  assert.equal(s.phase, "loading");
  s = finalReducer(s, { type: "loaded", assessment: { id: "a", questions } });
  s = finalReducer(s, { type: "answer", id: "q1", value: { choice: 1 } });
  s = finalReducer(s, { type: "go", index: 99 });
  assert.equal(s.index, 2);
  s = finalReducer(s, { type: "submitting" });
  s = finalReducer(s, { type: "result", result: { score: 1, total: 3 } });
  assert.equal(s.phase, "result");
  s = finalReducer(s, { type: "retry" });
  assert.deepEqual([s.phase, s.answers, s.index], ["answering", {}, 0]);
});

test("a late reply does not overwrite a closed or restarted test", () => {
  assert.equal(finalReducer(initialFinal, { type: "loaded", assessment: { id: "a", questions } }).phase, "idle");
  assert.equal(finalReducer(initialFinal, { type: "result", result: {} }).phase, "idle");
});

test("a failed send keeps the typed answers and can resume", () => {
  let s = finalReducer(finalReducer(initialFinal, { type: "open" }), { type: "loaded", assessment: { id: "a", questions } });
  s = finalReducer(s, { type: "answer", id: "q2", value: { text: "my answer" } });
  s = finalReducer(finalReducer(s, { type: "submitting" }), { type: "fail", message: "x" });
  s = finalReducer(s, { type: "resume" });
  assert.equal(s.phase, "answering");
  assert.equal(s.answers.q2.text, "my answer");
});

test("an earlier result can be shown without retaking", () => {
  const s = finalReducer(initialFinal, { type: "show", result: { score: 2, total: 3 } });
  assert.deepEqual([s.phase, s.result.score], ["result", 2]);
});

test("multiple choice must be answered, theory may be left", () => {
  assert.equal(canSubmitFinal(questions, { q1: { choice: 0 } }), false);
  const ok = { q1: { choice: 0 }, q3: { choice: 1 } };
  assert.equal(canSubmitFinal(questions, ok), true);
  assert.equal(emptyTheory(questions, ok), 1);
  assert.equal(emptyTheory(questions, { ...ok, q2: { text: "  " } }), 1);
  assert.equal(emptyTheory(questions, { ...ok, q2: { text: "done" } }), 0);
});

test("only answered questions are sent and theory text is trimmed to the limit", () => {
  const body = buildFinalAnswers(questions, { q1: { choice: 0 }, q2: { text: `  ${"x".repeat(THEORY_MAX + 50)}  ` } });
  assert.deepEqual(body[0], { questionId: "q1", choice: 0 });
  assert.equal(body[1].text.length, THEORY_MAX);
  assert.equal(body.length, 2);
});

test("the score line is honest at each level, and handles nothing marked", () => {
  assert.match(describeFinal(9, 10), /Strong result: 9 of 10 \(90%\)/);
  assert.match(describeFinal(6, 10), /most of it/);
  assert.match(describeFinal(2, 10), /with your tutor/);
  assert.match(describeFinal(0, 0), /nothing could be marked/);
});

test("revise reasons read as plain sentences", () => {
  assert.equal(reviseReason(["FINAL_WRONG"]), "A question on it was answered wrongly");
  assert.equal(reviseReason(["FINAL_WRONG", "NOT_FULLY_TAUGHT", "LOW_CHECK_IN"]), "A question on it was answered wrongly, the tutor did not cover all of it and your check-in score was low");
  assert.equal(reviseReason([]), "");
});

test("the card is hidden until the last step, says required for Premium, and offers a retake after a result", () => {
  assert.equal(finalCardView(null), null);
  assert.equal(finalCardView({ available: false }), null);
  const fresh = finalCardView({ available: true, required: true, taken: false, created: false });
  assert.match(fresh.line, /Required to complete/);
  assert.equal(fresh.primary, "Start the assessment");
  assert.match(finalCardView({ available: true, required: false, taken: false, created: false }).line, /^Optional/);
  assert.equal(finalCardView({ available: true, required: true, taken: false, created: true }).primary, "Continue the assessment");
  const done = finalCardView({ available: true, required: true, taken: true, latest: { score: 7, total: 10 } });
  assert.deepEqual([done.done, done.primary, done.secondary, done.line], [true, "Take it again", "See my result", "Last score: 7 of 10."]);
});

test("errors give the student something to do", () => {
  assert.match(finalErrorMessage({ serverMessage: "daily quota used" }), /tomorrow/);
  assert.equal(finalErrorMessage({ status: 409, serverMessage: "Reach the last step of the lesson first." }), "Reach the last step of the lesson first.");
  assert.match(finalErrorMessage({ status: 502 }), /turn was not used/);
  assert.match(finalErrorMessage({}), /could not load/);
});
