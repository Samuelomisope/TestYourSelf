import { useState, useRef, useLayoutEffect, useMemo } from "react";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import { faXmark, faDeleteLeft, faClockRotateLeft } from "@fortawesome/free-solid-svg-icons";
import { useModal } from "../ui/useModal.js";
import {
  evaluate, tryEvaluate, formatNumber, toFraction, formatFraction, solveQuadratic, solveCubic, solveLinear,
  describe, regression, parseList, parseBase, toBases, bitwise, convertUnit, UNIT_GROUPS, CONSTANTS, CalcError,
} from "./engine.js";

const CARD = "bg-bg-elevated shadow-[0_1px_2px_rgba(0,0,0,0.3),0_8px_24px_-12px_rgba(0,0,0,0.5)] rounded-2xl";
const FIELD = "w-full rounded-xl bg-ink/[0.04] px-3 py-2 text-sm text-ink outline-none focus:ring-1 focus:ring-violet-500 placeholder:text-ink/30";
const HISTORY_KEY = "unilib.calc.history";
const FORMATS = {
  auto: { label: "Auto", mode: "auto" },
  fix2: { label: "2 decimals", mode: "fix", digits: 2 },
  fix4: { label: "4 decimals", mode: "fix", digits: 4 },
  fix6: { label: "6 decimals", mode: "fix", digits: 6 },
  sci3: { label: "Scientific, 3 d.p.", mode: "sci", digits: 3 },
  sci6: { label: "Scientific, 6 d.p.", mode: "sci", digits: 6 },
};

const TABS = [["calc", "Calculate"], ["solve", "Solve"], ["stats", "Stats"], ["base", "Base-N"], ["convert", "Convert"]];

const fmt = (x) => formatNumber(x);
const fmtComplex = (c) => {
  if (c.im === 0) return fmt(c.re);
  const im = `${fmt(Math.abs(c.im))}i`;
  if (c.re === 0) return `${c.im < 0 ? "−" : ""}${im}`;
  return `${fmt(c.re)} ${c.im < 0 ? "−" : "+"} ${im}`;
};

function readHistory() {
  try {
    const raw = JSON.parse(localStorage.getItem(HISTORY_KEY) || "[]");
    return Array.isArray(raw) ? raw.filter((h) => h && typeof h.expr === "string" && Number.isFinite(h.value)).slice(0, 30) : [];
  } catch { return []; }
}
function saveHistory(list) {
  try { localStorage.setItem(HISTORY_KEY, JSON.stringify(list.slice(0, 30))); } catch { /* storage unavailable */ }
}

function K({ label, onClick, tone = "fn", span = 1, title, active }) {
  const tones = {
    num: "bg-ink/[0.07] text-ink text-base",
    fn: "bg-ink/[0.04] text-ink/70 text-[13px]",
    op: "bg-violet-500/15 text-violet-300 text-base",
    eq: "bg-violet-500 hover:bg-violet-400 text-white text-lg",
    warn: "bg-pink-500/15 text-pink-300 text-sm",
    mem: "bg-transparent text-ink/50 text-xs",
  };
  return (
    <button
      type="button"
      title={title}
      aria-label={title || label}
      aria-pressed={active === undefined ? undefined : active}
      onMouseDown={(e) => e.preventDefault()}
      onClick={onClick}
      className={`rounded-xl py-2.5 font-medium transition active:scale-95 hover:brightness-125 ${tones[tone]} ${active ? "ring-1 ring-violet-400 !bg-violet-500/30 !text-white" : ""} ${span === 2 ? "col-span-2" : ""}`}
    >{label}</button>
  );
}

// ─── Calculate tab ────────────────────────────────────────────────

const DELETE_WHOLE = /(?:asinh|acosh|atanh|asin|acos|atan|sinh|cosh|tanh|sin|cos|tan|log|ln|exp|sqrt|cbrt|nroot|abs|floor|ceil|round|gcd|lcm|nCr|nPr|mod|Ans)\(?$/;

function CalcTab() {
  const [expr, setExpr] = useState("");
  const [angle, setAngle] = useState("DEG");
  const [second, setSecond] = useState(false);
  const [hyp, setHyp] = useState(false);
  const [memory, setMemory] = useState(0);
  const [ans, setAns] = useState(0);
  const [result, setResult] = useState(null); // {value} | {error}
  const [fresh, setFresh] = useState(false);
  const [asFraction, setAsFraction] = useState(false);
  const [fmtKey, setFmtKey] = useState("auto");
  const [history, setHistory] = useState(readHistory);
  const [panel, setPanel] = useState(null); // "history" | "constants" | null
  const inputRef = useRef(null);
  const caret = useRef(null);

  useLayoutEffect(() => {
    if (caret.current !== null && inputRef.current) {
      inputRef.current.setSelectionRange(caret.current, caret.current);
      caret.current = null;
    }
  });

  const opts = { angle, ans, memory };
  const preview = useMemo(() => {
    if (fresh || !expr.trim()) return null;
    const r = tryEvaluate(expr, { angle, ans, memory });
    return r.ok ? r.value : null;
  }, [expr, angle, ans, memory, fresh]);

  const format = (v) => {
    const f = FORMATS[fmtKey];
    if (asFraction) { const fr = formatFraction(toFraction(v)); if (fr) return fr; }
    return formatNumber(v, f);
  };

  function insert(text, kind = "func") {
    const el = inputRef.current;
    let base = expr;
    let start = el ? el.selectionStart ?? expr.length : expr.length;
    let end = el ? el.selectionEnd ?? start : start;
    if (fresh) {
      base = kind === "op" || kind === "postfix" ? "Ans" : "";
      start = end = base.length;
      setFresh(false);
      setResult(null);
    }
    const next = base.slice(0, start) + text + base.slice(end);
    caret.current = start + text.length;
    setExpr(next);
    setSecond(false);
    setHyp(false);
  }

  function backspace() {
    if (fresh) { setFresh(false); setResult(null); return; }
    const el = inputRef.current;
    const start = el ? el.selectionStart ?? expr.length : expr.length;
    const end = el ? el.selectionEnd ?? start : start;
    if (start !== end) { caret.current = start; setExpr(expr.slice(0, start) + expr.slice(end)); return; }
    if (start === 0) return;
    const before = expr.slice(0, start);
    const m = before.match(DELETE_WHOLE);
    const cut = m ? m[0].length : 1;
    caret.current = start - cut;
    setExpr(expr.slice(0, start - cut) + expr.slice(start));
  }

  function clearAll() { setExpr(""); setResult(null); setFresh(false); setSecond(false); setHyp(false); }

  function equals() {
    if (!expr.trim()) return;
    const r = tryEvaluate(expr, opts);
    if (!r.ok) { setResult({ error: r.error }); return; }
    setResult({ value: r.value });
    setAns(r.value);
    setFresh(true);
    setAsFraction(false);
    const next = [{ expr, value: r.value }, ...history.filter((h) => !(h.expr === expr && h.value === r.value))].slice(0, 30);
    setHistory(next);
    saveHistory(next);
  }

  function memoryOp(kind) {
    if (kind === "MC") { setMemory(0); return; }
    if (kind === "MR") { insert("M", "func"); return; }
    let v = result && result.value !== undefined ? result.value : preview;
    if (v === null || v === undefined) {
      const r = tryEvaluate(expr, opts);
      if (!r.ok) return;
      v = r.value;
    }
    setMemory((m) => Number((kind === "M+" ? m + v : m - v).toPrecision(15)));
  }

  const trigFn = (b) => `${second ? "a" : ""}${b}${hyp ? "h" : ""}`;
  const trigLabel = (b) => `${b}${hyp ? "h" : ""}${second ? "⁻¹" : ""}`;

  const shown = result?.error ? result.error : result?.value !== undefined ? format(result.value) : preview !== null ? format(preview) : "";
  const canFraction = result?.value !== undefined && toFraction(result.value) !== null;

  return (
    <div>
      <div className="px-4 pb-2">
        <div className="flex items-center gap-1.5 mb-1 text-[11px] font-semibold">
          <button type="button" onClick={() => setAngle((a) => (a === "DEG" ? "RAD" : a === "RAD" ? "GRAD" : "DEG"))}
            className="px-2 py-0.5 rounded-md bg-violet-500/15 text-violet-300" title="Angle unit for sin, cos and tan">{angle}</button>
          {second && <span className="px-2 py-0.5 rounded-md bg-ink/[0.06] text-ink/60">2nd</span>}
          {hyp && <span className="px-2 py-0.5 rounded-md bg-ink/[0.06] text-ink/60">hyp</span>}
          {memory !== 0 && <span className="px-2 py-0.5 rounded-md bg-ink/[0.06] text-ink/60" title={`Memory: ${fmt(memory)}`}>M</span>}
          <select aria-label="Result format" value={fmtKey} onChange={(e) => setFmtKey(e.target.value)}
            className="ml-auto bg-transparent text-ink/50 outline-none rounded-md px-1 py-0.5">
            {Object.entries(FORMATS).map(([k, f]) => <option key={k} value={k} className="bg-bg-elevated">{f.label}</option>)}
          </select>
        </div>
        <input
          ref={inputRef}
          value={expr}
          onChange={(e) => { setExpr(e.target.value); if (fresh) { setFresh(false); setResult(null); } }}
          onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); equals(); } }}
          inputMode="none"
          autoComplete="off"
          spellCheck={false}
          aria-label="Expression"
          placeholder="0"
          className="w-full bg-transparent text-right text-xl text-ink outline-none placeholder:text-ink/25 font-mono"
        />
        <p className={`text-right text-3xl font-light truncate min-h-[2.5rem] ${result?.error ? "text-pink-400 text-xl leading-10" : result?.value !== undefined ? "text-ink" : "text-ink/35"}`} aria-live="polite">
          {shown || " "}
        </p>
      </div>

      {panel === "history" && (
        <div className="mx-4 mb-2 max-h-40 overflow-y-auto rounded-xl bg-ink/[0.04] p-1.5">
          {history.length === 0 ? <p className="text-xs text-ink/40 p-2">Your calculations will show up here.</p> : (
            <>
              {history.map((h, i) => (
                <button key={i} type="button" onClick={() => { setExpr(h.expr); setResult(null); setFresh(false); setPanel(null); }}
                  className="w-full text-right px-2 py-1 rounded-lg hover:bg-ink/[0.06]">
                  <span className="block text-xs text-ink/45 truncate font-mono">{h.expr}</span>
                  <span className="block text-sm text-ink">= {fmt(h.value)}</span>
                </button>
              ))}
              <button type="button" onClick={() => { setHistory([]); saveHistory([]); }} className="w-full text-xs text-pink-300 py-1.5">Clear history</button>
            </>
          )}
        </div>
      )}
      {panel === "constants" && (
        <div className="mx-4 mb-2 max-h-40 overflow-y-auto rounded-xl bg-ink/[0.04] p-1.5">
          {CONSTANTS.map((c) => (
            <button key={c.sym} type="button" onClick={() => { insert(c.value, "func"); setPanel(null); }}
              className="w-full flex items-baseline gap-2 text-left px-2 py-1 rounded-lg hover:bg-ink/[0.06]">
              <span className="text-sm text-violet-300 w-8">{c.sym}</span>
              <span className="text-xs text-ink flex-1 truncate">{c.name}</span>
              <span className="text-[11px] text-ink/40">{c.unit}</span>
            </button>
          ))}
        </div>
      )}

      <div className="grid grid-cols-5 gap-1.5 px-4 pb-4">
        <K label="2nd" active={second} onClick={() => setSecond((v) => !v)} title="Second function" />
        <K label="hyp" active={hyp} onClick={() => setHyp((v) => !v)} title="Hyperbolic functions" />
        <K label="S⇔D" onClick={() => setAsFraction((v) => !v)} title={canFraction ? "Switch between fraction and decimal" : "Switch between fraction and decimal (when the result is a fraction)"} active={asFraction && canFraction} />
        <K label="Const" onClick={() => setPanel((p) => (p === "constants" ? null : "constants"))} title="Physical constants" active={panel === "constants"} />
        <K label={<FontAwesomeIcon icon={faClockRotateLeft} />} onClick={() => setPanel((p) => (p === "history" ? null : "history"))} title="History" active={panel === "history"} />

        <K label="MC" tone="mem" onClick={() => memoryOp("MC")} title="Clear memory" />
        <K label="MR" tone="mem" onClick={() => memoryOp("MR")} title="Recall memory" />
        <K label="M+" tone="mem" onClick={() => memoryOp("M+")} title="Add to memory" />
        <K label="M−" tone="mem" onClick={() => memoryOp("M-")} title="Subtract from memory" />
        <K label="°" onClick={() => insert("°", "postfix")} title="Degree symbol" />

        <K label={trigLabel("sin")} onClick={() => insert(trigFn("sin") + "(")} />
        <K label={trigLabel("cos")} onClick={() => insert(trigFn("cos") + "(")} />
        <K label={trigLabel("tan")} onClick={() => insert(trigFn("tan") + "(")} />
        <K label="π" onClick={() => insert("π")} />
        <K label="e" onClick={() => insert("e")} />

        <K label={second ? "10ˣ" : "log"} onClick={() => insert(second ? "10^(" : "log(")} title={second ? "Ten to the power" : "Logarithm: log(x) base 10, or log(base, x)"} />
        <K label={second ? "eˣ" : "ln"} onClick={() => insert(second ? "exp(" : "ln(")} />
        <K label={second ? "x³" : "x²"} onClick={() => insert(second ? "^3" : "^2", "postfix")} />
        <K label={second ? "ʸ√x" : "xʸ"} onClick={() => insert(second ? "nroot(" : "^", second ? "func" : "op")} title={second ? "Root: nroot(n, x)" : "Power"} />
        <K label={second ? "∛" : "√"} onClick={() => insert(second ? "∛(" : "√(")} />

        <K label="x!" onClick={() => insert("!", "postfix")} />
        <K label="x⁻¹" onClick={() => insert("^(-1)", "postfix")} />
        <K label="|x|" onClick={() => insert("abs(")} />
        <K label="(" onClick={() => insert("(")} />
        <K label=")" onClick={() => insert(")", "postfix")} />

        <K label="nCr" onClick={() => insert(" nCr ", "op")} />
        <K label="nPr" onClick={() => insert(" nPr ", "op")} />
        <K label="%" onClick={() => insert("%", "postfix")} />
        <K label="mod" onClick={() => insert(" mod ", "op")} />
        <K label="," onClick={() => insert(",")} title="Separator for functions such as log(2, 8)" />

        <K tone="num" label="7" onClick={() => insert("7", "num")} />
        <K tone="num" label="8" onClick={() => insert("8", "num")} />
        <K tone="num" label="9" onClick={() => insert("9", "num")} />
        <K tone="warn" label={<FontAwesomeIcon icon={faDeleteLeft} />} title="Delete" onClick={backspace} />
        <K tone="warn" label="AC" title="Clear all" onClick={clearAll} />

        <K tone="num" label="4" onClick={() => insert("4", "num")} />
        <K tone="num" label="5" onClick={() => insert("5", "num")} />
        <K tone="num" label="6" onClick={() => insert("6", "num")} />
        <K tone="op" label="×" onClick={() => insert("×", "op")} />
        <K tone="op" label="÷" onClick={() => insert("÷", "op")} />

        <K tone="num" label="1" onClick={() => insert("1", "num")} />
        <K tone="num" label="2" onClick={() => insert("2", "num")} />
        <K tone="num" label="3" onClick={() => insert("3", "num")} />
        <K tone="op" label="+" onClick={() => insert("+", "op")} />
        <K tone="op" label="−" onClick={() => insert("−", "op")} />

        <K tone="num" label="0" onClick={() => insert("0", "num")} />
        <K tone="num" label="." onClick={() => insert(".", "num")} />
        <K tone="num" label="ᴇ" title="Times ten to the power (for example 3ᴇ5 is 300000)" onClick={() => insert("ᴇ", "num")} />
        <K label="Ans" onClick={() => insert("Ans", "func")} title="Previous answer" />
        <K tone="eq" label="=" onClick={equals} />
      </div>
    </div>
  );
}

// ─── Solve tab ────────────────────────────────────────────────────

function Field({ label, value, onChange, placeholder }) {
  return (
    <label className="block">
      <span className="text-[11px] font-semibold uppercase tracking-wide text-violet-300">{label}</span>
      <input value={value} onChange={(e) => onChange(e.target.value)} placeholder={placeholder} inputMode="decimal"
        autoComplete="off" spellCheck={false} className={`${FIELD} mt-1 font-mono`} />
    </label>
  );
}

const num = (s) => evaluate(String(s).trim() === "" ? "0" : s);

function SolveTab() {
  const [kind, setKind] = useState("quad");
  const [vals, setVals] = useState({});
  const [out, setOut] = useState(null);
  const set = (k) => (v) => setVals((o) => ({ ...o, [k]: v }));
  const g = (k) => vals[k] ?? "";
  const kinds = {
    quad: "Quadratic  ax² + bx + c = 0",
    cubic: "Cubic  ax³ + bx² + cx + d = 0",
    lin2: "Two equations, two unknowns",
    lin3: "Three equations, three unknowns",
  };

  function solve() {
    try {
      if (kind === "quad") {
        const a = num(g("a")), b = num(g("b")), c = num(g("c"));
        const roots = solveQuadratic(a, b, c);
        setOut({ lines: roots.map((r, i) => [`x${roots.length > 1 ? i + 1 : ""}`, fmtComplex(r)]) });
      } else if (kind === "cubic") {
        const roots = solveCubic(num(g("a")), num(g("b")), num(g("c")), num(g("d")));
        setOut({ lines: roots.map((r, i) => [`x${i + 1}`, fmtComplex(r)]) });
      } else {
        const n = kind === "lin2" ? 2 : 3;
        const rows = [];
        for (let r = 0; r < n; r++) rows.push(Array.from({ length: n + 1 }, (_, c) => num(g(`r${r}c${c}`))));
        const x = solveLinear(rows);
        setOut({ lines: x.map((v, i) => [["x", "y", "z"][i], fmt(v)]) });
      }
    } catch (e) {
      setOut({ error: e instanceof CalcError && e.kind === "Math Error" ? (kind.startsWith("lin") ? "No single answer: the equations are dependent or inconsistent." : "This is not a valid equation (a and b cannot both be zero).") : "Please enter numbers only (fractions such as 1/2 are fine)." });
    }
  }

  const letters = kind === "cubic" ? ["a", "b", "c", "d"] : ["a", "b", "c"];
  const n = kind === "lin2" ? 2 : 3;
  const names = ["x", "y", "z"];

  return (
    <div className="px-4 pb-4 space-y-3">
      <select aria-label="Equation type" value={kind} onChange={(e) => { setKind(e.target.value); setOut(null); }} className={FIELD}>
        {Object.entries(kinds).map(([k, l]) => <option key={k} value={k} className="bg-bg-elevated">{l}</option>)}
      </select>
      {(kind === "quad" || kind === "cubic") && (
        <div className={`grid gap-2 ${kind === "cubic" ? "grid-cols-4" : "grid-cols-3"}`}>
          {letters.map((l) => <Field key={l} label={l} value={g(l)} onChange={set(l)} placeholder="0" />)}
        </div>
      )}
      {kind.startsWith("lin") && (
        <div className="space-y-2">
          {Array.from({ length: n }, (_, r) => (
            <div key={r} className="flex items-center gap-1.5">
              {Array.from({ length: n }, (_, c) => (
                <div key={c} className="flex items-center gap-1 min-w-0 flex-1">
                  <input aria-label={`Equation ${r + 1}, coefficient of ${names[c]}`} value={g(`r${r}c${c}`)} onChange={(e) => set(`r${r}c${c}`)(e.target.value)}
                    inputMode="decimal" placeholder="0" className={`${FIELD} font-mono px-2 text-center min-w-0`} />
                  <span className="text-xs text-ink/50">{names[c]}{c < n - 1 ? " +" : " ="}</span>
                </div>
              ))}
              <input aria-label={`Equation ${r + 1}, right-hand side`} value={g(`r${r}c${n}`)} onChange={(e) => set(`r${r}c${n}`)(e.target.value)}
                inputMode="decimal" placeholder="0" className={`${FIELD} font-mono px-2 text-center min-w-0 flex-1`} />
            </div>
          ))}
        </div>
      )}
      <button type="button" onClick={solve} className="w-full rounded-xl bg-violet-500 hover:bg-violet-400 text-white font-semibold py-2.5 text-sm transition">Solve</button>
      {out?.error && <p role="alert" className="text-sm text-pink-300">{out.error}</p>}
      {out?.lines && (
        <div className="rounded-xl bg-ink/[0.04] p-3 space-y-1" aria-live="polite">
          {out.lines.map(([k, v]) => (
            <p key={k} className="text-ink font-mono text-sm"><span className="text-violet-300">{k}</span> = {v}</p>
          ))}
        </div>
      )}
    </div>
  );
}

// ─── Stats tab ────────────────────────────────────────────────────

function StatsTab() {
  const [two, setTwo] = useState(false);
  const [xs, setXs] = useState("");
  const [ys, setYs] = useState("");
  const [out, setOut] = useState(null);

  function run() {
    try {
      const x = parseList(xs);
      if (x.length === 0) throw new CalcError("Math Error");
      if (two) {
        const y = parseList(ys);
        if (x.length !== y.length) { setOut({ error: `x has ${x.length} values but y has ${y.length}. They must match.` }); return; }
        const r = regression(x, y);
        setOut({ rows: [["n", r.n], ["Line", `y = ${fmt(r.a)} ${r.b < 0 ? "−" : "+"} ${fmt(Math.abs(r.b))}x`], ["a (intercept)", fmt(r.a)], ["b (slope)", fmt(r.b)], ["r (correlation)", r.r === null ? "undefined" : fmt(r.r)]] });
      } else {
        const d = describe(x);
        const f = (v) => (v === null ? "needs 2+ values" : fmt(v));
        setOut({ rows: [["n", d.n], ["Σx", fmt(d.sum)], ["Σx²", fmt(d.sumSq)], ["Mean", fmt(d.mean)], ["Population σ", f(d.popSd)], ["Sample s", f(d.sampSd)], ["Variance (σ²)", f(d.popVar)], ["Min", fmt(d.min)], ["Q1", fmt(d.q1)], ["Median", fmt(d.median)], ["Q3", fmt(d.q3)], ["Max", fmt(d.max)], ["Range", fmt(d.range)]] });
      }
    } catch (e) {
      setOut({ error: e instanceof CalcError && e.kind === "Math Error" ? "Not enough valid data for this calculation." : "Use numbers separated by commas, spaces or new lines." });
    }
  }

  return (
    <div className="px-4 pb-4 space-y-3">
      <div className="flex gap-1.5">
        {[[false, "One variable"], [true, "Two variables (line of best fit)"]].map(([v, l]) => (
          <button key={String(v)} type="button" onClick={() => { setTwo(v); setOut(null); }}
            className={`flex-1 rounded-xl py-2 text-xs font-semibold transition ${two === v ? "bg-violet-500 text-white" : "bg-ink/[0.04] text-ink/60"}`}>{l}</button>
        ))}
      </div>
      <label className="block">
        <span className="text-[11px] font-semibold uppercase tracking-wide text-violet-300">{two ? "x values" : "Data"}</span>
        <textarea value={xs} onChange={(e) => setXs(e.target.value)} rows={3} placeholder="e.g. 12, 15, 9.5, 20" className={`${FIELD} mt-1 font-mono`} />
      </label>
      {two && (
        <label className="block">
          <span className="text-[11px] font-semibold uppercase tracking-wide text-violet-300">y values</span>
          <textarea value={ys} onChange={(e) => setYs(e.target.value)} rows={3} placeholder="Same number of values as x" className={`${FIELD} mt-1 font-mono`} />
        </label>
      )}
      <button type="button" onClick={run} className="w-full rounded-xl bg-violet-500 hover:bg-violet-400 text-white font-semibold py-2.5 text-sm transition">Calculate</button>
      {out?.error && <p role="alert" className="text-sm text-pink-300">{out.error}</p>}
      {out?.rows && (
        <div className="rounded-xl bg-ink/[0.04] p-3 grid grid-cols-[auto_1fr] gap-x-4 gap-y-1" aria-live="polite">
          {out.rows.map(([k, v]) => (
            <div key={k} className="contents"><span className="text-xs text-ink/50">{k}</span><span className="text-sm text-ink font-mono text-right break-all">{v}</span></div>
          ))}
        </div>
      )}
    </div>
  );
}

// ─── Base-N tab ───────────────────────────────────────────────────

const BASES = [[10, "DEC"], [16, "HEX"], [2, "BIN"], [8, "OCT"]];

function BaseTab() {
  const [base, setBase] = useState(10);
  const [a, setA] = useState("");
  const [op, setOp] = useState("none");
  const [b, setB] = useState("");

  let out = null, error = "";
  try {
    if (a.trim()) {
      let v = parseBase(a, base);
      if (op !== "none") {
        if (op === "NOT") v = bitwise("NOT", v);
        else if (b.trim()) {
          const w = parseBase(b, base);
          if (["+", "-", "×"].includes(op)) v = BigInt.asIntN(64, op === "+" ? v + w : op === "-" ? v - w : v * w);
          else v = bitwise(op, v, w);
        }
      }
      out = toBases(v);
    }
  } catch { error = `That is not a valid ${BASES.find(([x]) => x === base)[1]} number.`; }

  return (
    <div className="px-4 pb-4 space-y-3">
      <div className="flex gap-1.5">
        {BASES.map(([v, l]) => (
          <button key={v} type="button" onClick={() => setBase(v)}
            className={`flex-1 rounded-xl py-2 text-xs font-semibold transition ${base === v ? "bg-violet-500 text-white" : "bg-ink/[0.04] text-ink/60"}`}>{l}</button>
        ))}
      </div>
      <Field label={`Number (${BASES.find(([x]) => x === base)[1]})`} value={a} onChange={setA} placeholder={base === 16 ? "e.g. 1F" : "e.g. 255"} />
      <select aria-label="Operation" value={op} onChange={(e) => setOp(e.target.value)} className={FIELD}>
        {[["none", "Just convert"], ["+", "Add"], ["-", "Subtract"], ["×", "Multiply"], ["AND", "AND"], ["OR", "OR"], ["XOR", "XOR"], ["NOT", "NOT (32-bit)"], ["SHL", "Shift left"], ["SHR", "Shift right"]].map(([k, l]) => <option key={k} value={k} className="bg-bg-elevated">{l}</option>)}
      </select>
      {op !== "none" && op !== "NOT" && <Field label={`Second number (${BASES.find(([x]) => x === base)[1]})`} value={b} onChange={setB} placeholder="e.g. 3" />}
      {error && <p role="alert" className="text-sm text-pink-300">{error}</p>}
      {out && (
        <div className="rounded-xl bg-ink/[0.04] p-3 grid grid-cols-[auto_1fr] gap-x-4 gap-y-1" aria-live="polite">
          {[["Decimal", out.dec], ["Hexadecimal", out.hex], ["Binary", out.bin], ["Octal", out.oct]].map(([k, v]) => (
            <div key={k} className="contents"><span className="text-xs text-ink/50">{k}</span><span className="text-sm text-ink font-mono text-right break-all">{v}</span></div>
          ))}
        </div>
      )}
      <p className="text-[11px] text-ink/40">Bitwise operations use 32-bit signed numbers.</p>
    </div>
  );
}

// ─── Convert tab ──────────────────────────────────────────────────

function ConvertTab() {
  const [group, setGroup] = useState("Length");
  const [from, setFrom] = useState("m");
  const [to, setTo] = useState("km");
  const [value, setValue] = useState("1");
  const units = Object.keys(UNIT_GROUPS[group].units);

  function pick(g) {
    const u = Object.keys(UNIT_GROUPS[g].units);
    setGroup(g); setFrom(u[0]); setTo(u[1] || u[0]);
  }

  let out = "", error = "";
  try {
    if (value.trim()) out = fmt(convertUnit(group, evaluate(value), from, to));
  } catch (e) { error = e instanceof CalcError && e.kind === "Math Error" ? "That is below absolute zero." : "Enter a number."; }

  return (
    <div className="px-4 pb-4 space-y-3">
      <div className="flex flex-wrap gap-1.5">
        {Object.keys(UNIT_GROUPS).map((g) => (
          <button key={g} type="button" onClick={() => pick(g)}
            className={`rounded-lg px-2.5 py-1 text-xs font-semibold transition ${group === g ? "bg-violet-500 text-white" : "bg-ink/[0.04] text-ink/60"}`}>{g}</button>
        ))}
      </div>
      <Field label="Value" value={value} onChange={setValue} placeholder="1" />
      <div className="grid grid-cols-[1fr_auto_1fr] gap-2 items-end">
        <label className="block"><span className="text-[11px] font-semibold uppercase tracking-wide text-violet-300">From</span>
          <select value={from} onChange={(e) => setFrom(e.target.value)} className={`${FIELD} mt-1`}>{units.map((u) => <option key={u} className="bg-bg-elevated">{u}</option>)}</select></label>
        <button type="button" aria-label="Swap units" onClick={() => { setFrom(to); setTo(from); }} className="rounded-xl bg-ink/[0.04] text-ink/60 px-3 py-2 text-sm">⇄</button>
        <label className="block"><span className="text-[11px] font-semibold uppercase tracking-wide text-violet-300">To</span>
          <select value={to} onChange={(e) => setTo(e.target.value)} className={`${FIELD} mt-1`}>{units.map((u) => <option key={u} className="bg-bg-elevated">{u}</option>)}</select></label>
      </div>
      {error && <p role="alert" className="text-sm text-pink-300">{error}</p>}
      {out && !error && (
        <div className="rounded-xl bg-ink/[0.04] p-3 text-right" aria-live="polite">
          <p className="text-xs text-ink/50">{value} {from} =</p>
          <p className="text-2xl text-ink font-light break-all">{out} <span className="text-base text-ink/50">{to}</span></p>
        </div>
      )}
    </div>
  );
}

// ─── Shell ────────────────────────────────────────────────────────

export default function ScientificCalculator({ onClose }) {
  const modalRef = useModal(onClose);
  const [tab, setTab] = useState("calc");

  return (
    <div ref={modalRef} role="dialog" aria-modal="true" aria-label="Scientific calculator" tabIndex={-1}
      className="fixed inset-0 bg-black/60 z-50 flex items-center justify-center p-3 sm:p-4">
      <div className={`${CARD} w-full max-w-md max-h-[96vh] overflow-y-auto`}>
        <div className="flex items-center justify-between px-4 pt-4 pb-2">
          <span className="text-ink font-semibold text-sm">Scientific calculator</span>
          <button aria-label="Close" onClick={onClose} className="w-7 h-7 rounded-full flex items-center justify-center text-ink/30 hover:text-ink hover:bg-ink/[0.06] transition">
            <FontAwesomeIcon icon={faXmark} className="text-xs" />
          </button>
        </div>
        <div className="flex gap-1 overflow-x-auto px-4 pb-3" role="tablist">
          {TABS.map(([k, l]) => (
            <button key={k} role="tab" aria-selected={tab === k} type="button" onClick={() => setTab(k)}
              className={`shrink-0 rounded-lg px-3 py-1.5 text-xs font-semibold transition ${tab === k ? "bg-violet-500 text-white" : "bg-ink/[0.04] text-ink/60 hover:text-ink"}`}>{l}</button>
          ))}
        </div>
        {tab === "calc" && <CalcTab />}
        {tab === "solve" && <SolveTab />}
        {tab === "stats" && <StatsTab />}
        {tab === "base" && <BaseTab />}
        {tab === "convert" && <ConvertTab />}
      </div>
    </div>
  );
}
