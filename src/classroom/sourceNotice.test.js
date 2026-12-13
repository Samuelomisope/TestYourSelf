import test from "node:test";
import assert from "node:assert/strict";
import { ignoresMaterials, IGNORED_MATERIALS_MESSAGE } from "./sourceNotice.js";

const ready = [{ id: "d1", status: "READY" }];

test("warns when a general-knowledge lesson with a plan has a ready document", () => {
  assert.equal(ignoresMaterials({ sourceMode: "GENERAL", hasPlan: true, documents: ready }), true);
});

test("says nothing before the plan exists, because the server switches the lesson to notes", () => {
  assert.equal(ignoresMaterials({ sourceMode: "GENERAL", hasPlan: false, documents: ready }), false);
});

test("says nothing for lessons that already use notes or library materials", () => {
  assert.equal(ignoresMaterials({ sourceMode: "UPLOADED", hasPlan: true, documents: ready }), false);
  assert.equal(ignoresMaterials({ sourceMode: "LIBRARY", hasPlan: true, documents: ready }), false);
});

test("ignores documents that are not ready and bad input", () => {
  assert.equal(ignoresMaterials({ sourceMode: "GENERAL", hasPlan: true, documents: [{ status: "FAILED" }, { status: "PROCESSING" }] }), false);
  assert.equal(ignoresMaterials({ sourceMode: "GENERAL", hasPlan: true, documents: null }), false);
  assert.equal(ignoresMaterials({ sourceMode: "GENERAL", hasPlan: true, documents: [null] }), false);
});

test("the message names the fix", () => {
  assert.match(IGNORED_MATERIALS_MESSAGE, /My notes/);
});
