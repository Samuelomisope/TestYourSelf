// Calculator engine: a small expression parser and the maths behind the
// Library calculator. Pure functions only, so everything here is unit tested.
//
// Behaviour follows a typical university scientific calculator:
//  - implicit multiplication binds tighter than "/" ("1/2π" is 1/(2π))
//  - unary minus binds looser than "^" ("-2^2" is -4)
//  - angle modes DEG / RAD / GRAD apply to trig functions and their inverses
//  - results are cleaned to 15 significant digits so 0.1+0.2 shows 0.3
//  - anything undefined (1/0, ln(-1), asin(2), 0^0 ...) is a Math Error

export class CalcError extends Error {
  constructor(kind) { super(kind); this.kind = kind; }
}
const syntax = () => new CalcError("Syntax Error");
const math = () => new CalcError("Math Error");

const clean = (v) => {
  if (!Number.isFinite(v)) return v;
  if (v === 0) return 0;
  return Number(v.toPrecision(15));
};

const TO_RAD = { DEG: Math.PI / 180, RAD: 1, GRAD: Math.PI / 200 };

// Snap angles that are an exact multiple of a quarter turn so sin(180°) is 0,
// not 1.2e-16, and tan(90°) is a Math Error rather than 1.6e16.
function trig(fn, angle, mode) {
  const r = angle * TO_RAD[mode];
  const k = r / (Math.PI / 2);
  const kr = Math.round(k);
  if (Math.abs(k - kr) < 1e-11 * Math.max(1, Math.abs(k))) {
    const q = ((kr % 4) + 4) % 4;
    if (fn === "sin") return [0, 1, 0, -1][q];
    if (fn === "cos") return [1, 0, -1, 0][q];
    if (q % 2 === 1) throw math(); // tan at 90°, 270°
    return 0;
  }
  return Math[fn](r);
}
const fromRad = (r, mode) => r / TO_RAD[mode];

export function factorial(n) {
  if (!Number.isInteger(n) || n < 0 || n > 170) throw math();
  let out = 1;
  for (let i = 2; i <= n; i++) out *= i;
  return out;
}
export function nPr(n, r) {
  if (![n, r].every(Number.isInteger) || n < 0 || r < 0 || r > n) throw math();
  let out = 1;
  for (let i = 0; i < r; i++) out *= n - i;
  if (!Number.isFinite(out)) throw math();
  return out;
}
export function nCr(n, r) {
  if (![n, r].every(Number.isInteger) || n < 0 || r < 0 || r > n) throw math();
  const k = Math.min(r, n - r);
  let out = 1;
  for (let i = 1; i <= k; i++) out = (out * (n - k + i)) / i;
  if (!Number.isFinite(out)) throw math();
  return Math.round(out);
}
export function gcd(a, b) {
  if (![a, b].every(Number.isInteger)) throw math();
  a = Math.abs(a); b = Math.abs(b);
  while (b) [a, b] = [b, a % b];
  return a;
}
export function lcm(a, b) {
  if (![a, b].every(Number.isInteger)) throw math();
  if (a === 0 || b === 0) return 0;
  return Math.abs(a * b) / gcd(a, b);
}

export function power(base, exp) {
  if (base === 0 && exp === 0) throw math();
  if (base === 0 && exp < 0) throw math();
  if (base < 0 && !Number.isInteger(exp)) {
    // an odd root of a negative number is real: (-8)^(1/3) = -2
    const inv = 1 / exp;
    if (Number.isInteger(Math.round(inv)) && Math.abs(inv - Math.round(inv)) < 1e-12 && Math.round(inv) % 2 !== 0) {
      return -Math.pow(-base, exp);
    }
    throw math();
  }
  return Math.pow(base, exp);
}

const FUNCS = {
  sin: { n: 1, f: (m, x) => trig("sin", x, m) },
  cos: { n: 1, f: (m, x) => trig("cos", x, m) },
  tan: { n: 1, f: (m, x) => trig("tan", x, m) },
  asin: { n: 1, f: (m, x) => { if (Math.abs(x) > 1) throw math(); return fromRad(Math.asin(x), m); } },
  acos: { n: 1, f: (m, x) => { if (Math.abs(x) > 1) throw math(); return fromRad(Math.acos(x), m); } },
  atan: { n: 1, f: (m, x) => fromRad(Math.atan(x), m) },
  sinh: { n: 1, f: (_, x) => Math.sinh(x) },
  cosh: { n: 1, f: (_, x) => Math.cosh(x) },
  tanh: { n: 1, f: (_, x) => Math.tanh(x) },
  asinh: { n: 1, f: (_, x) => Math.asinh(x) },
  acosh: { n: 1, f: (_, x) => { if (x < 1) throw math(); return Math.acosh(x); } },
  atanh: { n: 1, f: (_, x) => { if (Math.abs(x) >= 1) throw math(); return Math.atanh(x); } },
  ln: { n: 1, f: (_, x) => { if (x <= 0) throw math(); return Math.log(x); } },
  log: { n: [1, 2], f: (_, a, b) => {
    if (b === undefined) { if (a <= 0) throw math(); return Math.log10(a); }
    // log(base, value), like most scientific calculators
    if (a <= 0 || a === 1 || b <= 0) throw math();
    return Math.log(b) / Math.log(a);
  } },
  exp: { n: 1, f: (_, x) => Math.exp(x) },
  sqrt: { n: 1, f: (_, x) => { if (x < 0) throw math(); return Math.sqrt(x); } },
  cbrt: { n: 1, f: (_, x) => Math.cbrt(x) },
  nroot: { n: 2, f: (_, n, x) => { if (n === 0) throw math(); return power(x, 1 / n); } },
  abs: { n: 1, f: (_, x) => Math.abs(x) },
  floor: { n: 1, f: (_, x) => Math.floor(x) },
  ceil: { n: 1, f: (_, x) => Math.ceil(x) },
  round: { n: 1, f: (_, x) => Math.round(x) },
  gcd: { n: 2, f: (_, a, b) => gcd(a, b) },
  lcm: { n: 2, f: (_, a, b) => lcm(a, b) },
};

const CONSTS = { pi: Math.PI, e: Math.E };

const NUMBER = /^(?:\d+\.?\d*|\.\d+)(?:E[+-]?\d+)?/;

function tokenize(src) {
  const text = String(src)
    .replace(/×|·|⋅/g, "*").replace(/÷/g, "/").replace(/[−–—]/g, "-")
    .replace(/π/g, " pi ").replace(/√/g, " sqrt ").replace(/∛/g, " cbrt ")
    .replace(/ᴇ/g, "E").replace(/²/g, "^2").replace(/³/g, "^3").replace(/°/g, " deg ")
    .replace(/\s+/g, " ").trim();
  if (/\.\d*\./.test(text)) throw syntax();
  const tokens = [];
  let i = 0;
  while (i < text.length) {
    const ch = text[i];
    if (ch === " ") { i++; continue; }
    const rest = text.slice(i);
    const num = rest.match(NUMBER);
    if (num) { tokens.push({ t: "num", v: Number(num[0]) }); i += num[0].length; continue; }
    const id = rest.match(/^[A-Za-z]+/);
    if (id) {
      const raw = id[0];
      const lower = raw.toLowerCase();
      let name = raw === "Ans" || lower === "ans" ? "Ans" : raw === "M" ? "M" : lower;
      if (raw === "E") name = "E";
      if (raw === "nCr" || lower === "ncr") name = "ncr";
      if (raw === "nPr" || lower === "npr") name = "npr";
      tokens.push({ t: "id", v: name }); i += raw.length; continue;
    }
    if ("+-*/^()%!,".includes(ch)) { tokens.push({ t: "op", v: ch }); i++; continue; }
    throw syntax();
  }
  return tokens;
}

/**
 * Evaluate an expression string.
 * @param {string} src
 * @param {{angle?: "DEG"|"RAD"|"GRAD", ans?: number, memory?: number}} [opts]
 * @returns {number}
 */
export function evaluate(src, opts = {}) {
  const mode = opts.angle || "DEG";
  const ans = opts.ans ?? 0;
  const memory = opts.memory ?? 0;
  const toks = tokenize(src);
  if (toks.length === 0) throw syntax();
  let p = 0;
  const peek = () => toks[p];
  const isOp = (v) => peek() && peek().t === "op" && peek().v === v;
  const takeOp = (v) => { if (!isOp(v)) throw syntax(); p++; };
  const idIs = (v) => peek() && peek().t === "id" && peek().v === v;

  const startsOperand = () => {
    const t = peek();
    if (!t) return false;
    if (t.t === "num") return true;
    if (t.t === "id") return !["mod", "ncr", "npr", "deg"].includes(t.v);
    return t.t === "op" && t.v === "(";
  };

  function expr() {
    let v = term();
    while (isOp("+") || isOp("-")) {
      const op = peek().v; p++;
      const r = term();
      v = clean(op === "+" ? v + r : v - r);
    }
    return v;
  }
  function term() {
    let v = implicit();
    for (;;) {
      if (isOp("*")) { p++; v = clean(v * implicit()); }
      else if (isOp("/")) { p++; const d = implicit(); if (d === 0) throw math(); v = clean(v / d); }
      else if (idIs("mod")) { p++; const d = implicit(); if (d === 0) throw math(); v = clean(v - d * Math.floor(v / d)); }
      else break;
    }
    return v;
  }
  // implicit multiplication: 2π, 3(4+5), 2sin(30), (1+2)(3+4)
  function implicit() {
    let v = combi();
    while (startsOperand()) v = clean(v * combi());
    return v;
  }
  function combi() {
    let v = unary();
    while (idIs("ncr") || idIs("npr")) {
      const which = peek().v; p++;
      const r = unary();
      v = which === "ncr" ? nCr(v, r) : nPr(v, r);
    }
    return v;
  }
  function unary() {
    if (isOp("-")) { p++; return -unary(); }
    if (isOp("+")) { p++; return unary(); }
    return pow();
  }
  function pow() {
    const base = postfix();
    if (isOp("^")) { p++; return clean(power(base, expUnary())); }
    return base;
  }
  function expUnary() {
    if (isOp("-")) { p++; return -expUnary(); }
    if (isOp("+")) { p++; return expUnary(); }
    return pow();
  }
  function postfix() {
    let v = primary();
    for (;;) {
      if (isOp("!")) { p++; v = factorial(v); }
      else if (isOp("%")) { p++; v = clean(v / 100); }
      else if (idIs("deg")) { p++; v = clean(v * Math.PI / 180 / TO_RAD[mode]); }
      else break;
    }
    return v;
  }
  function args() {
    takeOp("(");
    const out = [];
    if (isOp(")")) throw syntax();
    out.push(expr());
    while (isOp(",")) { p++; out.push(expr()); }
    if (isOp(")")) p++; // an unclosed bracket at the very end is closed for you
    else if (p < toks.length) throw syntax();
    return out;
  }
  function primary() {
    const t = peek();
    if (!t) throw syntax();
    if (t.t === "num") { p++; return t.v; }
    if (t.t === "op" && t.v === "(") {
      p++;
      const v = expr();
      if (isOp(")")) p++;
      else if (p < toks.length) throw syntax();
      return v;
    }
    if (t.t === "id") {
      if (t.v === "ans") throw syntax();
      if (t.v === "Ans") { p++; return ans; }
      if (t.v === "M") { p++; return memory; }
      if (Object.prototype.hasOwnProperty.call(CONSTS, t.v)) { p++; return CONSTS[t.v]; }
      const fn = FUNCS[t.v];
      if (fn) {
        p++;
        let a;
        if (isOp("(")) a = args();
        else if (peek() && (peek().t === "num" || peek().t === "id")) a = [pow()]; // "sin30", "sqrt 9"
        else throw syntax();
        const ok = Array.isArray(fn.n) ? fn.n.includes(a.length) : fn.n === a.length;
        if (!ok) throw syntax();
        const r = fn.f(mode, ...a);
        if (!Number.isFinite(r)) throw math();
        return r;
      }
    }
    throw syntax();
  }

  const result = clean(expr());
  if (p !== toks.length) throw syntax();
  if (!Number.isFinite(result)) throw math();
  return result;
}

/** Evaluate, returning {ok, value} or {ok:false, error} instead of throwing. */
export function tryEvaluate(src, opts) {
  try { return { ok: true, value: evaluate(src, opts) }; }
  catch (e) { return { ok: false, error: e instanceof CalcError ? e.kind : "Syntax Error" }; }
}

// ─── Result formatting ────────────────────────────────────────────

/**
 * @param {number} x
 * @param {{mode?: "auto"|"fix"|"sci", digits?: number}} [o]
 */
export function formatNumber(x, o = {}) {
  if (!Number.isFinite(x)) return "Math Error";
  const mode = o.mode || "auto";
  const digits = o.digits ?? 4;
  const expForm = (n, d) => {
    const [m, e] = n.toExponential(d).split("e");
    return `${m}E${e.startsWith("-") ? "-" : "+"}${e.replace(/^[+-]/, "")}`;
  };
  if (mode === "fix") return Math.abs(x) >= 1e15 ? expForm(x, digits) : x.toFixed(digits);
  if (mode === "sci") return expForm(x, digits);
  if (x === 0) return "0";
  const r = Number(x.toPrecision(12));
  const abs = Math.abs(r);
  if (abs >= 1e12 || abs < 1e-6) return expForm(r);
  return String(r);
}

/** Best simple fraction for x, or null if there isn't a tidy one. */
export function toFraction(x, maxDen = 9999) {
  if (!Number.isFinite(x) || Number.isInteger(x)) return null;
  const sign = x < 0 ? -1 : 1;
  const v = Math.abs(x);
  let h1 = 1, h0 = 0, k1 = 0, k0 = 1, b = v;
  for (let i = 0; i < 40; i++) {
    const a = Math.floor(b);
    const h2 = a * h1 + h0, k2 = a * k1 + k0;
    if (k2 > maxDen) return null;
    h0 = h1; h1 = h2; k0 = k1; k1 = k2;
    if (Math.abs(v - h1 / k1) < 1e-11 * Math.max(1, v)) return { n: sign * h1, d: k1 };
    const frac = b - a;
    if (frac < 1e-14) break;
    b = 1 / frac;
  }
  return null;
}
export function formatFraction(f) {
  if (!f) return null;
  const whole = Math.trunc(f.n / f.d);
  const rem = Math.abs(f.n) - Math.abs(whole) * f.d;
  if (whole !== 0 && rem !== 0) return `${whole} ${rem}/${f.d}`;
  return `${f.n}/${f.d}`;
}

// ─── Equation solvers ─────────────────────────────────────────────

const fmtC = (re, im) => ({ re: clean(re), im: clean(im) });

/** ax² + bx + c = 0 → two roots, each {re, im}. */
export function solveQuadratic(a, b, c) {
  if (a === 0) {
    if (b === 0) throw math();
    return [fmtC(-c / b, 0)];
  }
  const disc = b * b - 4 * a * c;
  if (disc >= 0) {
    // numerically stable form avoids cancellation when b² >> 4ac
    const q = -0.5 * (b + Math.sign(b || 1) * Math.sqrt(disc));
    const r1 = q / a;
    const r2 = q === 0 ? 0 : c / q;
    return [r1, r2].sort((x, y) => x - y).map((r) => fmtC(r, 0));
  }
  const re = -b / (2 * a);
  const im = Math.sqrt(-disc) / (2 * Math.abs(a));
  return [fmtC(re, -im), fmtC(re, im)];
}

/** ax³ + bx² + cx + d = 0 → three roots (real or complex). */
export function solveCubic(a, b, c, d) {
  if (a === 0) return solveQuadratic(b, c, d);
  const B = b / a, C = c / a, D = d / a;
  const p = C - (B * B) / 3;
  const q = (2 * B * B * B) / 27 - (B * C) / 3 + D;
  const shift = -B / 3;
  const disc = (q * q) / 4 + (p * p * p) / 27;
  const scale = Math.max((q * q) / 4, Math.abs(p * p * p) / 27);
  const eps = 1e-12 * Math.max(1, Math.abs(q), Math.abs(p));
  let roots;
  if (Math.abs(disc) <= 1e-12 * scale || scale === 0) {
    if (Math.abs(p) < eps && Math.abs(q) < eps) roots = [[0, 0], [0, 0], [0, 0]];
    else {
      const u = Math.cbrt(-q / 2);
      roots = [[2 * u, 0], [-u, 0], [-u, 0]];
    }
  } else if (disc > 0) {
    const sq = Math.sqrt(disc);
    const u = Math.cbrt(-q / 2 + sq), v = Math.cbrt(-q / 2 - sq);
    roots = [[u + v, 0], [-(u + v) / 2, (Math.sqrt(3) / 2) * (u - v)], [-(u + v) / 2, -(Math.sqrt(3) / 2) * (u - v)]];
  } else {
    const r = 2 * Math.sqrt(-p / 3);
    const phi = Math.acos(Math.max(-1, Math.min(1, (3 * q) / (p * r))));
    roots = [0, 1, 2].map((k) => [r * Math.cos((phi - 2 * Math.PI * k) / 3), 0]);
  }
  // one Newton polish on real roots to remove last-digit noise
  const f = (x) => ((a * x + b) * x + c) * x + d;
  const df = (x) => (3 * a * x + 2 * b) * x + c;
  const out = roots.map(([re, im]) => {
    let x = re + shift;
    if (im === 0) { const dv = df(x); if (dv !== 0) { const nx = x - f(x) / dv; if (Math.abs(f(nx)) <= Math.abs(f(x))) x = nx; } }
    return fmtC(x, im);
  });
  return out.sort((x, y) => x.re - y.re || x.im - y.im);
}

/** Solve n linear equations in n unknowns. rows are [a1, a2, …, an, constant]. */
export function solveLinear(rows) {
  const n = rows.length;
  const m = rows.map((r) => r.slice());
  for (let col = 0; col < n; col++) {
    let piv = col;
    for (let r = col + 1; r < n; r++) if (Math.abs(m[r][col]) > Math.abs(m[piv][col])) piv = r;
    if (Math.abs(m[piv][col]) < 1e-12) throw math(); // no unique solution
    [m[col], m[piv]] = [m[piv], m[col]];
    for (let r = col + 1; r < n; r++) {
      const f = m[r][col] / m[col][col];
      for (let k = col; k <= n; k++) m[r][k] -= f * m[col][k];
    }
  }
  const x = new Array(n).fill(0);
  for (let r = n - 1; r >= 0; r--) {
    let s = m[r][n];
    for (let k = r + 1; k < n; k++) s -= m[r][k] * x[k];
    x[r] = clean(s / m[r][r]);
  }
  return x;
}

// ─── Statistics ───────────────────────────────────────────────────

export function parseList(text) {
  const parts = String(text).split(/[\s,;]+/).filter(Boolean);
  return parts.map((s) => {
    const r = tryEvaluate(s);
    if (!r.ok) throw syntax();
    return r.value;
  });
}

function quantile(sorted, q) {
  // median-of-halves method, as on calculators and in most textbooks
  const n = sorted.length;
  const med = (arr) => { const k = arr.length; return k % 2 ? arr[(k - 1) / 2] : (arr[k / 2 - 1] + arr[k / 2]) / 2; };
  if (q === 0.5) return med(sorted);
  const half = Math.floor(n / 2);
  return q === 0.25 ? med(sorted.slice(0, half)) : med(sorted.slice(n - half));
}

export function describe(values) {
  const n = values.length;
  if (n === 0) throw math();
  const sum = values.reduce((a, b) => a + b, 0);
  const mean = sum / n;
  const sumSq = values.reduce((a, b) => a + b * b, 0);
  const ss = values.reduce((a, b) => a + (b - mean) ** 2, 0);
  const sorted = values.slice().sort((a, b) => a - b);
  const popVar = ss / n;
  const sampVar = n > 1 ? ss / (n - 1) : null;
  return {
    n, sum: clean(sum), sumSq: clean(sumSq), mean: clean(mean),
    popVar: clean(popVar), popSd: clean(Math.sqrt(popVar)),
    sampVar: sampVar === null ? null : clean(sampVar), sampSd: sampVar === null ? null : clean(Math.sqrt(sampVar)),
    min: sorted[0], q1: n > 1 ? quantile(sorted, 0.25) : sorted[0], median: quantile(sorted, 0.5),
    q3: n > 1 ? quantile(sorted, 0.75) : sorted[0], max: sorted[n - 1], range: clean(sorted[n - 1] - sorted[0]),
  };
}

/** Least squares line y = a + b·x and correlation r. */
export function regression(xs, ys) {
  const n = xs.length;
  if (n !== ys.length || n < 2) throw math();
  const mx = xs.reduce((a, b) => a + b, 0) / n;
  const my = ys.reduce((a, b) => a + b, 0) / n;
  let sxx = 0, syy = 0, sxy = 0;
  for (let i = 0; i < n; i++) { sxx += (xs[i] - mx) ** 2; syy += (ys[i] - my) ** 2; sxy += (xs[i] - mx) * (ys[i] - my); }
  if (sxx === 0) throw math();
  const b = sxy / sxx;
  const a = my - b * mx;
  const r = syy === 0 ? null : sxy / Math.sqrt(sxx * syy);
  return { a: clean(a), b: clean(b), r: r === null ? null : clean(r), n };
}

// ─── Number bases ─────────────────────────────────────────────────

const BASE_DIGITS = { 2: /^[01]+$/, 8: /^[0-7]+$/, 10: /^\d+$/, 16: /^[0-9a-f]+$/i };
export function parseBase(text, base) {
  let s = String(text).trim().replace(/\s+/g, "");
  let neg = false;
  if (s.startsWith("-")) { neg = true; s = s.slice(1); }
  if (!s || !BASE_DIGITS[base].test(s)) throw syntax();
  const prefix = { 2: "0b", 8: "0o", 10: "", 16: "0x" }[base];
  const v = BigInt(prefix + s);
  return neg ? -v : v;
}
export function toBases(v) {
  const neg = v < 0n;
  const a = neg ? -v : v;
  const sign = neg ? "-" : "";
  return { dec: sign + a.toString(10), hex: sign + a.toString(16).toUpperCase(), oct: sign + a.toString(8), bin: sign + a.toString(2) };
}
const MASK32 = (1n << 32n) - 1n;
export function bitwise(op, a, b) {
  // 32-bit two's complement, like a programmer's calculator
  const u = (x) => BigInt.asUintN(32, x);
  const s = (x) => BigInt.asIntN(32, x);
  switch (op) {
    case "AND": return s(u(a) & u(b));
    case "OR": return s(u(a) | u(b));
    case "XOR": return s(u(a) ^ u(b));
    case "NOT": return s(~u(a) & MASK32);
    case "SHL": return s(u(a) << (b & 31n));
    case "SHR": return s(u(a) >> (b & 31n));
    default: throw syntax();
  }
}

// ─── Unit conversion ──────────────────────────────────────────────

// factor = how many base units one of this unit is. Temperature is handled apart.
export const UNIT_GROUPS = {
  Length: { base: "m", units: { m: 1, km: 1000, cm: 0.01, mm: 0.001, "µm": 1e-6, in: 0.0254, ft: 0.3048, yd: 0.9144, mi: 1609.344, "nmi": 1852 } },
  Mass: { base: "kg", units: { kg: 1, g: 0.001, mg: 1e-6, tonne: 1000, lb: 0.45359237, oz: 0.028349523125, "short ton": 907.18474 } },
  Area: { base: "m²", units: { "m²": 1, "km²": 1e6, "cm²": 1e-4, "mm²": 1e-6, ha: 10000, acre: 4046.8564224, "ft²": 0.09290304, "in²": 0.00064516, "mi²": 2589988.110336 } },
  Volume: { base: "m³", units: { "m³": 1, L: 0.001, mL: 1e-6, "cm³": 1e-6, "ft³": 0.028316846592, "gal (US)": 0.003785411784, "qt (US)": 0.000946352946, "pt (US)": 0.000473176473, "fl oz (US)": 2.95735295625e-5, "oil barrel": 0.158987294928 } },
  Time: { base: "s", units: { s: 1, ms: 0.001, min: 60, h: 3600, day: 86400, week: 604800 } },
  Speed: { base: "m/s", units: { "m/s": 1, "km/h": 1 / 3.6, mph: 0.44704, knot: 1852 / 3600, "ft/s": 0.3048 } },
  Force: { base: "N", units: { N: 1, kN: 1000, MN: 1e6, lbf: 4.4482216152605, kgf: 9.80665 } },
  Pressure: { base: "Pa", units: { Pa: 1, kPa: 1000, MPa: 1e6, GPa: 1e9, bar: 1e5, atm: 101325, psi: 6894.757293168, mmHg: 133.322387415 } },
  Energy: { base: "J", units: { J: 1, kJ: 1000, MJ: 1e6, cal: 4.184, kcal: 4184, Wh: 3600, kWh: 3.6e6, BTU: 1055.05585262, eV: 1.602176634e-19 } },
  Power: { base: "W", units: { W: 1, kW: 1000, MW: 1e6, hp: 745.69987158227 } },
  Density: { base: "kg/m³", units: { "kg/m³": 1, "g/cm³": 1000, "t/m³": 1000, "lb/ft³": 16.01846337396014 } },
  Angle: { base: "rad", units: { rad: 1, deg: Math.PI / 180, grad: Math.PI / 200, turn: 2 * Math.PI } },
  Temperature: { base: "K", units: { "°C": 1, "°F": 1, K: 1 }, special: true },
};

const toKelvin = { "°C": (v) => v + 273.15, "°F": (v) => ((v - 32) * 5) / 9 + 273.15, K: (v) => v };
const fromKelvin = { "°C": (k) => k - 273.15, "°F": (k) => ((k - 273.15) * 9) / 5 + 32, K: (k) => k };

export function convertUnit(group, value, from, to) {
  const g = UNIT_GROUPS[group];
  if (!g || !(from in g.units) || !(to in g.units)) throw syntax();
  if (g.special) {
    const k = toKelvin[from](value);
    if (k < 0 && Math.abs(k) > 1e-9) throw math(); // below absolute zero
    return clean(fromKelvin[to](k));
  }
  return clean((value * g.units[from]) / g.units[to]);
}

// Constants a student might need. Only exact SI values or values that do not
// change between recent CODATA releases are listed.
export const CONSTANTS = [
  { sym: "c", name: "Speed of light", value: "299792458", unit: "m/s" },
  { sym: "g", name: "Standard gravity", value: "9.80665", unit: "m/s²" },
  { sym: "G", name: "Gravitational constant", value: "6.6743E-11", unit: "m³/(kg·s²)" },
  { sym: "h", name: "Planck constant", value: "6.62607015E-34", unit: "J·s" },
  { sym: "e", name: "Elementary charge", value: "1.602176634E-19", unit: "C" },
  { sym: "k", name: "Boltzmann constant", value: "1.380649E-23", unit: "J/K" },
  { sym: "Nₐ", name: "Avogadro constant", value: "6.02214076E23", unit: "1/mol" },
  { sym: "R", name: "Gas constant", value: "8.31446261815324", unit: "J/(mol·K)" },
  { sym: "atm", name: "Standard atmosphere", value: "101325", unit: "Pa" },
];
