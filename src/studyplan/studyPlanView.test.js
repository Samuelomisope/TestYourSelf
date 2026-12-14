import test from "node:test";
import assert from "node:assert/strict";
import { activityRows, dayTypeLabel, emptyDayText, planFacts, planNotices, plainDayNote, readPlanInfo } from "./studyPlanView.js";

const info = { version: 1, topics: [{}, {}, {}], summary: { studyDays: 30, learnDays: 12, practiceDays: 8, recapDays: 4, finalDays: 3, totalHours: 60 }, warnings: ["Short period."], notCovered: [{ title: "Corrosion" }], combined: [["Heat", "Mass"]] };

test("simple plans have no plan info and still read", () => {
  assert.equal(readPlanInfo({ entries: [{ day: 1, focus: "x", tasks: [] }] }), null);
  assert.equal(readPlanInfo(null), null);
  assert.equal(readPlanInfo({ entries: [{ planInfo: { version: 2 } }] }), null);
  assert.deepEqual(planNotices(null), []);
  assert.deepEqual(planFacts(null), []);
  assert.deepEqual(activityRows({ tasks: ["a", "b"] }), [{ text: "a", minutes: null }, { text: "b", minutes: null }]);
});

test("reads plan info from the first entry", () => {
  assert.equal(readPlanInfo({ entries: [{ planInfo: info }] }), info);
});

test("notices list warnings first, then what is not covered and what is combined, in plain words", () => {
  assert.deepEqual(planNotices(info).map((n) => n.text), ["Short period.", "Not covered: Corrosion.", "Studied together: Heat; Mass."]);
  assert.deepEqual(planNotices(info).map((n) => n.kind), ["warning", "warning", "info"]);
});

test("the summary strip shows real counts", () => {
  const facts = Object.fromEntries(planFacts(info).map((f) => [f.label, f.value]));
  assert.deepEqual(facts, { Topics: 3, "Study days": 30, Learning: 12, Practice: 8, Recaps: 4, "Final prep": 3, Hours: 60 });
});

test("labels days and says something kind on rest and exam days", () => {
  assert.equal(dayTypeLabel("RECAP"), "Weekly recap");
  assert.equal(dayTypeLabel("nope"), null);
  assert.match(emptyDayText({ type: "EXAM" }), /Good luck/);
  assert.match(emptyDayText({ type: "REST" }), /Rest day/);
  assert.equal(emptyDayText({}), "No specific tasks for this day.");
});

test("minutes line up with tasks, and a plain day is flagged", () => {
  assert.deepEqual(activityRows({ tasks: ["t1"], activities: [{ minutes: 45 }] }), [{ text: "t1", minutes: 45 }]);
  assert.match(plainDayNote({ aiWritten: false, tasks: ["x"] }), /plainer/);
  assert.equal(plainDayNote({ aiWritten: true, tasks: ["x"] }), null);
  assert.equal(plainDayNote({ tasks: ["x"] }), null);
});
