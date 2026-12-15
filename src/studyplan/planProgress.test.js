import test from "node:test";
import assert from "node:assert/strict";
import { catchUpLines, needsCatchUp, weakMessage, classroomRequest, progressFacts, progressMessage, resourceLinks, sortedTopics, topicStatusLabel } from "./planProgress.js";
import { readPlanInfo } from "./studyPlanView.js";

const p = { overall: { percent: 40 }, days: { studyDays: 20, completedDays: 8, remainingDays: 12, missedDays: 0 }, topicTotals: { done: 2, partial: 1, notStarted: 3 }, topics: [{ id: "a", status: "DONE" }, { id: "b", status: "NOT_STARTED" }, { id: "c", status: "IN_PROGRESS", behind: true }], behindTopicIds: [] };

test("facts and labels", () => {
  assert.deepEqual(progressFacts(p).map((f) => f.value), ["40%", "8 of 20", 12, "2 of 3"]);
  assert.equal(progressFacts(null).length, 0);
  assert.equal(topicStatusLabel("DONE"), "Done");
  assert.equal(topicStatusLabel("x"), "Not started");
});
test("message is honest", () => {
  assert.match(progressMessage({ ...p, behindTopicIds: ["c"] }), /behind on 1 topic\./);
  assert.match(progressMessage({ ...p, days: { ...p.days, missedDays: 2 } }), /missed 2 days/);
  assert.equal(progressMessage(p), "You are on track.");
  assert.equal(progressMessage({ days: { completedDays: 0, missedDays: 0 } }), null);
});
test("topics: behind first, done last", () => {
  assert.deepEqual(sortedTopics(p).map((t) => t.id), ["c", "b", "a"]);
  assert.deepEqual(sortedTopics(null), []);
});
test("links only when the thing exists", () => {
  const links = resourceLinks({ material: { id: "m 1" }, pastQuestions: { available: false, count: 0, course: "MNE 301" }, flashcards: { available: false, count: 0 } });
  assert.equal(links[0].to, "/study-material?open=m%201");
  assert.equal(links[1].available, false);
  assert.match(links[1].note, /MNE 301/);
  assert.equal(links[2].available, false);
  const ok = resourceLinks({ material: null, pastQuestions: { available: true, count: 4, course: "MNE 301" }, flashcards: { available: true, count: 12 } });
  assert.deepEqual(ok.map((l) => l.key), ["practice", "flashcards"]);
  assert.deepEqual(ok[0].state, { filter: "MNE 301" });
  assert.deepEqual(resourceLinks({ pastQuestions: { available: true, count: 1, course: "X" } }, "p1")[0].state, { filter: "X", planId: "p1" });
  assert.deepEqual(resourceLinks(null), []);
});
test("classroom request needs a library material", () => {
  assert.equal(classroomRequest({ title: "T" }, { material: null }), null);
  const r = classroomRequest({ title: "Rock mechanics" }, { material: { id: "m" } });
  assert.equal(r.materialId, "m");
  assert.equal(r.session.sourceMode, "LIBRARY");
});
test("plan info prefers meta, falls back to the first entry", () => {
  assert.equal(readPlanInfo({ meta: { version: 1, a: 1 }, entries: [{ planInfo: { version: 1, a: 2 } }] }).a, 1);
  assert.equal(readPlanInfo({ meta: null, entries: [{ planInfo: { version: 1, a: 2 } }] }).a, 2);
  assert.equal(readPlanInfo({ entries: [{}] }), null);
});

test("catch-up is offered only when something is behind", () => {
  assert.equal(needsCatchUp({ behindTopicIds: [], days: { missedDays: 0 } }), false);
  assert.equal(needsCatchUp({ behindTopicIds: ["a"], days: { missedDays: 0 } }), true);
  assert.equal(needsCatchUp({ behindTopicIds: [], days: { missedDays: 2 } }), true);
  assert.equal(needsCatchUp(null), false);
});
test("weak topics and preview lines are plain", () => {
  assert.equal(weakMessage({ weakTopics: [] }), null);
  assert.match(weakMessage({ weakTopics: [{ title: "Beta", percent: 20 }] }), /Beta \(20%\)\. Go over it again/);
  const lines = catchUpLines({ applied: false, topics: ["A"], days: [{ type: "LEARN", topics: ["A"] }, { type: "EXAM", topics: [] }], notCovered: ["Z"], warnings: ["w"], note: "n" });
  assert.deepEqual(lines, ["1 topic left to cover over 2 days (1 learning and practice day).", "There is not enough time for: Z.", "w", "n"]);
  assert.deepEqual(catchUpLines({ applied: true }), []);
});
