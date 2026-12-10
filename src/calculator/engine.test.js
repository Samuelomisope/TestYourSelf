import test from "node:test";
import assert from "node:assert/strict";
import {
  evaluate, tryEvaluate, formatNumber, toFraction, formatFraction, solveQuadratic, solveCubic,
  solveLinear, describe as stats, regression, parseList, parseBase, toBases, bitwise, convertUnit, nCr, nPr, factorial,
} from "./engine.js";

const near = (a, b, tol = 1e-9) => assert.ok(Math.abs(a - b) <= tol * Math.max(1, Math.abs(b)), `${a} vs ${b}`);
const ev = (s, o) => evaluate(s, o);

test("basic arithmetic and precedence", () => {
  assert.equal(ev("2+3*4"), 14);
  assert.equal(ev("(2+3)*4"), 20);
  assert.equal(ev("10/4"), 2.5);
  assert.equal(ev("0.1+0.2"), 0.3);
  assert.equal(ev("2^3^2"), 512);
  assert.equal(ev("-2^2"), -4);
  assert.equal(ev("2^-2"), 0.25);
  assert.equal(ev("(-2)^2"), 4);
  assert.equal(ev("7 mod 3"), 1);
  assert.equal(ev("-7 mod 3"), 2);
  assert.equal(ev("5×4÷2−1"), 9);
});

test("implicit multiplication follows calculator rules", () => {
  assert.equal(ev("2(3+4)"), 14);
  assert.equal(ev("(1+2)(3+4)"), 21);
  near(ev("2π"), 2 * Math.PI);
  near(ev("1/2π"), 1 / (2 * Math.PI)); // 1/(2π), like a Casio
  assert.equal(ev("3sin(90)"), 3);
});

test("angle modes and exact trig values", () => {
  assert.equal(ev("sin(30)"), 0.5);
  assert.equal(ev("cos(60)"), 0.5);
  assert.equal(ev("sin(180)"), 0);
  assert.equal(ev("cos(90)"), 0);
  assert.equal(ev("tan(45)"), 1);
  assert.equal(ev("sin(270)"), -1);
  assert.equal(ev("cos(360)"), 1);
  assert.equal(ev("sin(-90)"), -1);
  near(ev("sin(1)", { angle: "RAD" }), Math.sin(1));
  assert.equal(ev("sin(π)", { angle: "RAD" }), 0);
  assert.equal(ev("cos(π/2)", { angle: "RAD" }), 0);
  near(ev("sin(100)", { angle: "GRAD" }), 1);
  near(ev("sin(30°)", { angle: "RAD" }), 0.5);
  near(ev("asin(1)"), 90);
  near(ev("acos(0.5)"), 60);
  near(ev("atan(1)"), 45);
  near(ev("atan(1)", { angle: "RAD" }), Math.PI / 4);
  assert.equal(tryEvaluate("tan(90)").error, "Math Error");
  assert.equal(tryEvaluate("tan(π/2)", { angle: "RAD" }).error, "Math Error");
  near(ev("tan(89.9)"), 572.9572133543);
});

test("logs, roots, powers and hyperbolics", () => {
  assert.equal(ev("log(1000)"), 3);
  assert.equal(ev("log(2,8)"), 3);
  assert.equal(ev("ln(e)"), 1);
  near(ev("ln(10)"), Math.LN10);
  assert.equal(ev("sqrt(144)"), 12);
  assert.equal(ev("√(2)^2"), 2);
  assert.equal(ev("∛(27)"), 3);
  assert.equal(ev("∛(-8)"), -2);
  assert.equal(ev("nroot(4,16)"), 2);
  assert.equal(ev("(-8)^(1/3)"), -2);
  assert.equal(ev("exp(0)"), 1);
  near(ev("exp(1)"), Math.E);
  assert.equal(ev("10^3"), 1000);
  near(ev("sinh(1)"), Math.sinh(1));
  near(ev("asinh(sinh(2))"), 2);
  near(ev("atanh(0.5)"), Math.atanh(0.5));
  assert.equal(ev("sqrt 9"), 3);
  assert.equal(ev("sin30"), 0.5);
});

test("factorial, permutations, combinations, gcd, lcm, percent", () => {
  assert.equal(ev("5!"), 120);
  assert.equal(ev("0!"), 1);
  assert.equal(ev("3!+2"), 8);
  assert.equal(ev("5 nCr 2"), 10);
  assert.equal(ev("5 nPr 2"), 20);
  assert.equal(nCr(52, 5), 2598960);
  assert.equal(nPr(10, 3), 720);
  assert.equal(ev("gcd(12,18)"), 6);
  assert.equal(ev("lcm(4,6)"), 12);
  assert.equal(ev("50%"), 0.5);
  assert.equal(ev("200*15%"), 30);
  assert.equal(factorial(170) > 1e306, true);
  assert.equal(tryEvaluate("171!").error, "Math Error");
  assert.equal(tryEvaluate("(-1)!").error, "Math Error");
  assert.equal(tryEvaluate("2.5!").error, "Math Error");
  assert.equal(tryEvaluate("3 nCr 5").error, "Math Error");
});

test("scientific notation, Ans and memory", () => {
  assert.equal(ev("1.5E3"), 1500);
  assert.equal(ev("2E-3*1000"), 2);
  assert.equal(ev("3ᴇ2"), 300);
  assert.equal(ev("Ans*2", { ans: 21 }), 42);
  assert.equal(ev("M+1", { memory: 9 }), 10);
});

test("unclosed brackets are closed at the end", () => {
  assert.equal(ev("2*(3+4"), 14);
  assert.equal(ev("sin(30"), 0.5);
});

test("errors are reported, never thrown as NaN", () => {
  for (const bad of ["1/0", "0/0", "ln(0)", "ln(-1)", "log(0)", "sqrt(-4)", "asin(2)", "acos(-2)", "0^0", "0^-1", "(-8)^0.5", "10^400", "acosh(0.5)", "atanh(1)", "5 mod 0"]) {
    assert.equal(tryEvaluate(bad).ok, false, bad);
    assert.equal(tryEvaluate(bad).error, "Math Error", bad);
  }
  for (const bad of ["", "2+", "*3", "(", ")", "2++", "sin()", "sin", "3 3 +", "abc", "2$3", "log(1,2,3)", "E", "1..2"]) {
    const r = tryEvaluate(bad);
    // "2++3" style repeats are valid unary plus; only listed ones must fail
    if (bad === "2++") assert.equal(r.ok, false); else assert.equal(r.ok, false, bad);
  }
});

test("display formatting", () => {
  assert.equal(formatNumber(1 / 3), "0.333333333333");
  assert.equal(formatNumber(0.3), "0.3");
  assert.equal(formatNumber(1234567), "1234567");
  assert.equal(formatNumber(1.5e15), "1.5E+15");
  assert.equal(formatNumber(1e-9), "1E-9");
  assert.equal(formatNumber(0.0000005), "5E-7");
  assert.equal(formatNumber(0), "0");
  assert.equal(formatNumber(2 / 3, { mode: "fix", digits: 3 }), "0.667");
  assert.equal(formatNumber(12345.678, { mode: "sci", digits: 3 }), "1.235E+4");
  assert.equal(formatNumber(0.00123, { mode: "sci", digits: 2 }), "1.23E-3");
  assert.equal(formatNumber(NaN), "Math Error");
});

test("fractions", () => {
  assert.equal(formatFraction(toFraction(0.75)), "3/4");
  assert.equal(formatFraction(toFraction(1 / 3)), "1/3");
  assert.equal(formatFraction(toFraction(-2.5)), "-2 1/2");
  assert.equal(formatFraction(toFraction(3.125)), "3 1/8");
  assert.equal(toFraction(5), null);
  assert.equal(toFraction(Math.PI), null);
});

test("quadratic equations", () => {
  assert.deepEqual(solveQuadratic(1, -3, 2), [{ re: 1, im: 0 }, { re: 2, im: 0 }]);
  assert.deepEqual(solveQuadratic(1, 2, 1), [{ re: -1, im: 0 }, { re: -1, im: 0 }]);
  assert.deepEqual(solveQuadratic(1, 0, 4), [{ re: 0, im: -2 }, { re: 0, im: 2 }]);
  assert.deepEqual(solveQuadratic(2, 4, 10), [{ re: -1, im: -2 }, { re: -1, im: 2 }]);
  assert.deepEqual(solveQuadratic(0, 2, -4), [{ re: 2, im: 0 }]);
  const r = solveQuadratic(1, 1e8, 1); // cancellation case
  near(r[0].re, -1e8, 1e-9); near(r[1].re, -1e-8, 1e-6);
  assert.throws(() => solveQuadratic(0, 0, 5));
});

test("cubic equations", () => {
  const re = (roots) => roots.map((r) => r.re);
  assert.deepEqual(re(solveCubic(1, -6, 11, -6)), [1, 2, 3]);
  assert.deepEqual(re(solveCubic(1, -3, 3, -1)), [1, 1, 1]);
  assert.deepEqual(re(solveCubic(1, -4, 5, -2)), [1, 1, 2]);
  const c = solveCubic(1, 0, 0, -8); // x^3 = 8
  near(c.find((r) => r.im === 0).re, 2);
  assert.equal(c.filter((r) => r.im !== 0).length, 2);
  near(c.find((r) => r.im > 0).re, -1); near(c.find((r) => r.im > 0).im, Math.sqrt(3));
  assert.deepEqual(re(solveCubic(2, -4, -22, 24)), [-3, 1, 4]);
  assert.deepEqual(re(solveCubic(1, 0, 0, 0)), [0, 0, 0]);
});

test("simultaneous linear equations", () => {
  assert.deepEqual(solveLinear([[1, 1, 3], [1, -1, 1]]), [2, 1]);
  assert.deepEqual(solveLinear([[2, 1, -1, 8], [-3, -1, 2, -11], [-2, 1, 2, -3]]), [2, 3, -1]);
  assert.throws(() => solveLinear([[1, 1, 2], [2, 2, 4]]));
});

test("statistics", () => {
  const d = stats([2, 4, 4, 4, 5, 5, 7, 9]);
  assert.equal(d.n, 8); assert.equal(d.mean, 5); assert.equal(d.popSd, 2);
  near(d.sampSd, 2.138089935299395);
  assert.equal(d.median, 4.5); assert.equal(d.q1, 4); assert.equal(d.q3, 6); assert.equal(d.range, 7);
  assert.deepEqual(parseList("1, 2 3\n4/2"), [1, 2, 3, 2]);
  assert.equal(stats([5]).sampSd, null);
  const r = regression([1, 2, 3, 4], [2, 4, 6, 8]);
  assert.deepEqual([r.a, r.b, r.r], [0, 2, 1]);
  assert.throws(() => regression([1, 1, 1], [1, 2, 3]));
});

test("number bases and bitwise", () => {
  assert.deepEqual(toBases(parseBase("FF", 16)), { dec: "255", hex: "FF", oct: "377", bin: "11111111" });
  assert.deepEqual(toBases(parseBase("1010", 2)), { dec: "10", hex: "A", oct: "12", bin: "1010" });
  assert.equal(toBases(parseBase("-10", 10)).hex, "-A");
  assert.throws(() => parseBase("12", 2));
  assert.throws(() => parseBase("", 10));
  assert.equal(bitwise("AND", 12n, 10n), 8n);
  assert.equal(bitwise("OR", 12n, 10n), 14n);
  assert.equal(bitwise("XOR", 12n, 10n), 6n);
  assert.equal(bitwise("NOT", 0n), -1n);
  assert.equal(bitwise("SHL", 1n, 4n), 16n);
  assert.equal(bitwise("SHR", 256n, 4n), 16n);
});

test("unit conversion", () => {
  near(convertUnit("Length", 1, "mi", "km"), 1.609344);
  near(convertUnit("Length", 12, "in", "ft"), 1);
  near(convertUnit("Mass", 1, "kg", "lb"), 2.2046226218);
  near(convertUnit("Pressure", 1, "atm", "kPa"), 101.325);
  near(convertUnit("Pressure", 1, "MPa", "psi"), 145.0377377);
  assert.equal(convertUnit("Temperature", 100, "°C", "°F"), 212);
  assert.equal(convertUnit("Temperature", 32, "°F", "°C"), 0);
  near(convertUnit("Temperature", 0, "°C", "K"), 273.15);
  near(convertUnit("Angle", 180, "deg", "rad"), Math.PI);
  near(convertUnit("Volume", 1, "gal (US)", "L"), 3.785411784);
  near(convertUnit("Energy", 1, "kWh", "MJ"), 3.6);
  near(convertUnit("Speed", 36, "km/h", "m/s"), 10);
  assert.throws(() => convertUnit("Temperature", -300, "°C", "K"));
  assert.throws(() => convertUnit("Length", 1, "m", "kg"));
});
