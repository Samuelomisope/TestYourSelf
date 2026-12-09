import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { normalizeMathDelimiters as n } from "./mathDelimiters.js";

describe("normalizeMathDelimiters", () => {
  it("turns \\( \\) and \\[ \\] into $ and $$", () => {
    assert.equal(n("Find \\(x^2\\) now."), "Find $x^2$ now.");
    assert.equal(n("\\[E=mc^2\\]"), "$$E=mc^2$$");
    assert.equal(n("a \\(b\\) and \\(c\\)"), "a $b$ and $c$");
  });
  it("reads a bracket opened inside a formula as a set brace", () => {
    assert.equal(n("\\(\\Omega = \\(1,2,3,4,5,6\\)\\)"), "$\\Omega = \\{1,2,3,4,5,6\\}$");
    assert.equal(n("1. Identify \\(\\Omega = \\(1,2\\)\\). 2. Define \\(E = \\(2\\)\\) (even)."), "1. Identify $\\Omega = \\{1,2\\}$. 2. Define $E = \\{2\\}$ (even).");
  });
  it("leaves text that already uses $ and unbalanced input alone", () => {
    assert.equal(n("Already $x$ fine"), "Already $x$ fine");
    assert.equal(n("broken \\(x"), "broken \\(x");
    assert.equal(n("a stray \\) here"), "a stray \\) here");
    assert.equal(n(""), "");
    assert.equal(n(undefined), undefined);
  });
});
