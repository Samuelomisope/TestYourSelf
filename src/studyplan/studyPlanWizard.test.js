import test from "node:test";
import assert from "node:assert/strict";
import { buildBody, canBuild, canRead, confirmedTopics, examProblem, initialWizard, parseSubtopics, previewStudyDays, removedTopics, sourceSummary, wizardError, wizardReducer } from "./studyPlanWizard.js";

const syllabus = { syllabusId: "sid", source: { title: "Notes.pdf", chars: 84213, pagesRead: 120, totalPages: 120 }, warnings: [], topics: [
  { id: "t1", title: "Stress", subtopics: ["Strain"] }, { id: "t2", title: "Fatigue", subtopics: [] }, { id: "t3", title: "Creep", subtopics: ["Stages"] }] };
const ready = (over = {}) => ({ ...initialWizard, course: "Materials", syllabus, examDate: "2026-12-14", ...over });

test("a source is usable only when exactly the chosen one is given", () => {
  assert.equal(canRead({ ...initialWizard, course: "x", sourceMode: "library" }), false);
  assert.equal(canRead({ ...initialWizard, course: "x", sourceMode: "library", materialId: "m" }), true);
  assert.equal(canRead({ ...initialWizard, course: "", sourceMode: "library", materialId: "m" }), false);
  assert.equal(canRead({ ...initialWizard, course: "x", sourceMode: "upload", file: {} }), true);
  assert.equal(canRead({ ...initialWizard, course: "x", sourceMode: "paste", text: "short" }), false);
  assert.equal(canRead({ ...initialWizard, course: "x", sourceMode: "paste", text: "a".repeat(300) }), true);
});

test("switching source clears the other sources", () => {
  const s = wizardReducer({ ...initialWizard, materialId: "m", text: "abc" }, { type: "mode", mode: "paste" });
  assert.deepEqual([s.sourceMode, s.materialId, s.text], ["paste", "", ""]);
});

test("the student's edits apply, and removed topics are kept so they can be restored and are reported", () => {
  let s = ready();
  s = wizardReducer(s, { type: "rename", id: "t1", title: "  Stress and strain " });
  s = wizardReducer(s, { type: "subtopics", id: "t1", text: "Hooke's law\n\n Young's modulus \nHooke's law" });
  s = wizardReducer(s, { type: "remove", id: "t2" });
  assert.deepEqual(confirmedTopics(s.syllabus, s.edits).map((t) => [t.id, t.title, t.subtopics]), [["t1", "Stress and strain", ["Hooke's law", "Young's modulus"]], ["t3", "Creep", ["Stages"]]]);
  assert.deepEqual(removedTopics(s.syllabus, s.edits).map((t) => t.id), ["t2"]);
  s = wizardReducer(s, { type: "restore", id: "t2" });
  assert.equal(confirmedTopics(s.syllabus, s.edits).length, 3);
});

test("a blank rename keeps the original title", () => {
  const s = wizardReducer(ready(), { type: "rename", id: "t1", title: "   " });
  assert.equal(confirmedTopics(s.syllabus, s.edits)[0].title, "Stress");
});

test("subtopics: one per line, at most 12, trimmed", () => {
  assert.deepEqual(parseSubtopics(" a \n\nb\n"), ["a", "b"]);
  assert.equal(parseSubtopics(Array.from({ length: 30 }, (_, i) => `s${i}`).join("\n")).length, 12);
});

test("the exam date is required, in the future, and leaves enough study days", () => {
  assert.match(examProblem("", "2026-11-02"), /Enter your exam date/);
  assert.match(examProblem("2026-11-02", "2026-11-02"), /after today/);
  assert.match(examProblem("2026-11-03", "2026-11-02"), /fewer than 2 study days/);
  assert.match(examProblem("2027-12-01", "2026-11-02"), /too far/);
  assert.equal(examProblem("2026-12-14", "2026-11-02"), "");
  assert.match(examProblem("2026-11-09", "2026-11-02", [0]), /fewer than 2 study days/); // one Sunday only
});

test("previews study days on the chosen weekdays, before the exam day", () => {
  assert.equal(previewStudyDays("2026-11-02", "2026-11-09", [0, 1, 2, 3, 4, 5, 6]), 7);
  assert.equal(previewStudyDays("2026-11-02", "2026-11-09", [1, 2, 3, 4, 5]), 5);
});

test("the plan can be built only with topics, a valid date, valid hours and at least one study day", () => {
  assert.equal(canBuild(ready(), "2026-11-02"), true);
  assert.equal(canBuild(ready({ examDate: "" }), "2026-11-02"), false);
  assert.equal(canBuild(ready({ hoursPerDay: "0" }), "2026-11-02"), false);
  assert.equal(canBuild(ready({ hoursPerDay: "13" }), "2026-11-02"), false);
  assert.equal(canBuild(ready({ weekdays: [] }), "2026-11-02"), false);
  let s = ready();
  for (const id of ["t1", "t2", "t3"]) s = wizardReducer(s, { type: "remove", id });
  assert.equal(canBuild(s, "2026-11-02"), false);
});

test("the request carries the confirmed topics and the exam date", () => {
  let s = ready({ courseCode: " MME 311 ", hoursPerDay: "2.5" });
  s = wizardReducer(s, { type: "remove", id: "t2" });
  assert.deepEqual(buildBody(s), { syllabusId: "sid", course: "Materials", courseCode: "MME 311", examDate: "2026-12-14", hoursPerDay: 2.5, studyWeekdays: [1, 2, 3, 4, 5, 6, 0], topics: [{ id: "t1", title: "Stress", subtopics: ["Strain"] }, { id: "t3", title: "Creep", subtopics: ["Stages"] }] });
});

test("the flow moves forward and back, and a failure returns to where the student was", () => {
  let s = wizardReducer(initialWizard, { type: "reading" });
  assert.equal(s.step, "reading");
  s = wizardReducer(s, { type: "readFailed", message: "no" });
  assert.deepEqual([s.step, s.error], ["source", "no"]);
  s = wizardReducer(s, { type: "read", syllabus });
  s = wizardReducer(s, { type: "confirm" });
  assert.equal(s.step, "details");
  s = wizardReducer(wizardReducer(s, { type: "building" }), { type: "buildFailed", message: "x" });
  assert.deepEqual([s.step, s.error], ["details", "x"]);
  assert.equal(wizardReducer(s, { type: "back" }).step, "review");
});

test("says how much of the material was read, and errors in words the student can act on", () => {
  assert.equal(sourceSummary(syllabus.source), "Notes.pdf: 120 of 120 pages, 84,213 characters read");
  assert.equal(sourceSummary({ title: "Outline", chars: 900 }), "Outline: 900 characters read");
  assert.match(wizardError({ status: 403 }, "f"), /Premium/);
  assert.match(wizardError({ status: 404 }, "f"), /expired/);
  assert.equal(wizardError({ status: 400, serverMessage: "The exam date must be after today." }, "f"), "The exam date must be after today.");
  assert.match(wizardError({ status: 502 }, "f"), /Nothing was saved/);
  assert.equal(wizardError({ status: 504 }, "fallback"), "fallback (error 504)");
  assert.match(wizardError({}, "fallback"), /^fallback \(no answer/);
});
