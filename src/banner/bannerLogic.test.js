import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { bannerToShow, readDismissed, rememberDismissed, safeBannerLink, DISMISSED_KEY } from "./bannerLogic.js";

const memory = () => {
  const data = {};
  return { getItem: (k) => data[k] ?? null, setItem: (k, v) => { data[k] = v; }, raw: data };
};
const banner = { id: "b1", title: "New", message: "Try it", ctaLabel: "Open", ctaUrl: "/classroom" };

describe("banner links", () => {
  it("allows in-app paths and https only", () => {
    assert.deepEqual(safeBannerLink("/classroom"), { kind: "internal", href: "/classroom" });
    assert.equal(safeBannerLink("https://unilib.com.ng/premium").kind, "external");
    for (const bad of ["javascript:alert(1)", "//evil.com", "http://x.com", "data:text/html,x", "https://u:p@x.com", "", null, 5]) {
      assert.equal(safeBannerLink(bad), null, String(bad));
    }
  });
});

describe("banner display", () => {
  it("shows a good banner with its button", () => {
    assert.deepEqual(bannerToShow(banner, []), { id: "b1", title: "New", message: "Try it", cta: { label: "Open", kind: "internal", href: "/classroom" } });
  });
  it("hides a dismissed banner", () => {
    assert.equal(bannerToShow(banner, ["b1"]), null);
  });
  it("shows the message without a button when the link is unsafe or missing", () => {
    assert.equal(bannerToShow({ ...banner, ctaUrl: "javascript:x" }, []).cta, null);
    assert.equal(bannerToShow({ ...banner, ctaLabel: null, ctaUrl: null }, []).cta, null);
  });
  it("ignores malformed responses", () => {
    for (const bad of [null, undefined, {}, "x", { id: "1", title: " ", message: "m" }, { id: 1, title: "t", message: "m" }]) {
      assert.equal(bannerToShow(bad, []), null);
    }
  });
});

describe("dismissal memory", () => {
  it("remembers ids newest first, without duplicates, capped", () => {
    const s = memory();
    rememberDismissed(s, "a"); rememberDismissed(s, "b"); rememberDismissed(s, "a");
    assert.deepEqual(readDismissed(s), ["a", "b"]);
    for (let i = 0; i < 40; i++) rememberDismissed(s, `x${i}`);
    assert.equal(readDismissed(s).length, 30);
  });
  it("survives broken or missing storage", () => {
    assert.deepEqual(readDismissed(null), []);
    assert.deepEqual(readDismissed({ getItem: () => "{not json" }), []);
    assert.deepEqual(readDismissed({ getItem: () => JSON.stringify({ a: 1 }) }), []);
    assert.doesNotThrow(() => rememberDismissed({ getItem: () => null, setItem: () => { throw new Error("full"); } }, "a"));
    const s = memory(); rememberDismissed(s, "a");
    assert.ok(s.raw[DISMISSED_KEY]);
  });
});
