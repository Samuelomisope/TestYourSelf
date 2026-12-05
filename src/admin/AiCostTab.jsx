import { useEffect, useState } from "react";
import { apiGet } from "../api";

const WINDOWS = [7, 30, 90];
const chip = (active) => `min-h-11 rounded-full border px-4 text-sm font-medium transition ${active ? "border-violet-500 bg-violet-600 text-white" : "border-line text-ink hover:border-violet-500/50"}`;
const naira = (n) => `₦${Math.round(Number(n) || 0).toLocaleString("en-NG")}`;
const tokens = (n) => (n >= 1e6 ? `${(n / 1e6).toFixed(1)}M` : n >= 1e3 ? `${Math.round(n / 1e3)}k` : String(n));

function Stat({ label, value, hint, warn }) {
  return (
    <div className={`rounded-2xl border p-4 ${warn ? "border-red-500/40 bg-red-500/5" : "border-line bg-surface"}`}>
      <p className="text-xs text-ink/60">{label}</p>
      <p className="mt-1 text-xl font-bold">{value}</p>
      {hint && <p className="mt-1 text-xs text-ink/60">{hint}</p>}
    </div>
  );
}

function Bars({ rows, labelOf, valueOf, sub }) {
  const top = Math.max(1, ...rows.map(valueOf));
  return (
    <ul className="space-y-3">
      {rows.map((r, i) => (
        <li key={i} className="rounded-2xl border border-line bg-surface p-4">
          <div className="flex items-baseline justify-between gap-3">
            <p className="min-w-0 break-words text-sm font-semibold">{labelOf(r)}</p>
            <p className="shrink-0 text-sm font-bold">{r.priced ? naira(r.costNgn) : <span className="text-xs font-normal text-ink/60">no price set</span>}</p>
          </div>
          <div className="mt-2 h-2 rounded-full bg-ink/10" role="presentation">
            <div className="h-2 rounded-full bg-violet-500" style={{ width: `${Math.max(2, (valueOf(r) / top) * 100)}%` }} />
          </div>
          <p className="mt-2 text-xs text-ink/60">{sub(r)}</p>
        </li>
      ))}
    </ul>
  );
}

/** Admin: what the AI costs, by section, model and student, compared with the Premium price. */
export default function AiCostTab() {
  const [days, setDays] = useState(30);
  const [report, setReport] = useState(null);
  const [state, setState] = useState("loading");

  useEffect(() => {
    let cancelled = false;
    // eslint-disable-next-line react-hooks/set-state-in-effect -- show the loading state again when the window changes
    setState("loading");
    apiGet(`/admin/ai-usage?days=${days}`)
      .then((d) => { if (!cancelled) { setReport(d); setState("ready"); } })
      .catch(() => { if (!cancelled) setState("error"); });
    return () => { cancelled = true; };
  }, [days]);

  const r = report;
  const cost = (row) => (row.priced ? row.costNgn : 0);
  const usage = (row) => `${row.calls.toLocaleString()} calls${row.kind === "voice" || row.chars ? ` · ${row.chars.toLocaleString()} voice characters` : ` · ${tokens(row.inputTokens)} in, ${tokens(row.outputTokens)} out`}`;

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center gap-2" role="group" aria-label="Time period">
        {WINDOWS.map((d) => <button key={d} type="button" aria-pressed={days === d} onClick={() => setDays(d)} className={chip(days === d)}>Last {d} days</button>)}
      </div>

      {state === "loading" && <p role="status" className="py-10 text-center text-sm text-ink/60">Loading…</p>}
      {state === "error" && <p role="alert" className="py-10 text-center text-sm text-ink/70">The AI cost report could not be loaded. Try again in a moment.</p>}

      {state === "ready" && r && (
        <>
          {!r.pricingConfigured && (
            <p role="alert" className="rounded-xl border border-amber-500/40 bg-amber-500/10 px-4 py-3 text-sm">
              Prices are not set yet, so only usage is shown. Add <code>AI_PRICING_JSON</code> in Render with the Groq prices and the dollar rate to see naira costs.
            </p>
          )}
          {r.pricingConfigured && r.unpricedModels.length > 0 && (
            <p role="status" className="rounded-xl border border-amber-500/40 bg-amber-500/10 px-4 py-3 text-sm">
              No price set for: {r.unpricedModels.join(", ")}. Their cost is left out of the totals below.
            </p>
          )}
          <p className="text-xs text-ink/60">Recording started when this feature was deployed, so earlier usage is not included. Costs are estimates from the prices you set.</p>

          <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
            <Stat label="Total AI cost" value={naira(r.totalCostNgn)} hint={`${r.totalCalls.toLocaleString()} calls`} />
            <Stat label="Average per Premium student" value={naira(r.premium.averageCostNgn)} hint={`of ${naira(r.priceNgn)} price · ${r.premium.users} students`} warn={r.premium.averageCostNgn > r.priceNgn} />
            <Stat label="Heaviest Premium student" value={naira(r.premium.highestCostNgn)} hint={r.premium.overPriceUsers ? `${r.premium.overPriceUsers} cost more than ${naira(r.priceNgn)}` : `none above ${naira(r.priceNgn)}`} warn={r.premium.overPriceUsers > 0} />
            <Stat label="Average per free student" value={naira(r.free.averageCostNgn)} hint={`${r.free.users} students · ${naira(r.free.totalCostNgn)} total`} />
          </div>

          <section aria-labelledby="ai-feature-h">
            <h3 id="ai-feature-h" className="mb-3 text-sm font-semibold">By section of the app</h3>
            {r.byFeature.length === 0 ? <p className="text-sm text-ink/60">No AI calls recorded in this period yet.</p> : <Bars rows={r.byFeature} valueOf={cost} labelOf={(f) => f.feature} sub={usage} />}
          </section>

          <section aria-labelledby="ai-model-h">
            <h3 id="ai-model-h" className="mb-3 text-sm font-semibold">By model</h3>
            <Bars rows={r.byModel} valueOf={cost} labelOf={(m) => `${m.model} (${m.provider}${m.kind === "voice" ? ", voice" : ""})`} sub={usage} />
          </section>

          <section aria-labelledby="ai-top-h">
            <h3 id="ai-top-h" className="mb-3 text-sm font-semibold">Heaviest students</h3>
            <ul className="space-y-2">
              {r.topUsers.map((u) => (
                <li key={u.userId} className="flex items-center justify-between gap-3 rounded-2xl border border-line bg-surface px-4 py-3">
                  <div className="min-w-0">
                    <p className="truncate text-sm font-semibold">{u.name} {u.premium && <span className="ml-1 rounded-full bg-violet-500/15 px-2 py-0.5 text-xs text-violet-600">Premium</span>}</p>
                    <p className="truncate text-xs text-ink/60">{u.email} · {u.calls.toLocaleString()} calls</p>
                  </div>
                  <p className={`shrink-0 text-sm font-bold ${u.premium && u.costNgn > r.priceNgn ? "text-red-600" : ""}`}>{u.priced ? naira(u.costNgn) : "—"}</p>
                </li>
              ))}
              {r.topUsers.length === 0 && <li className="text-sm text-ink/60">Nobody yet.</li>}
            </ul>
          </section>

          {r.daily.length > 0 && (
            <section aria-labelledby="ai-daily-h">
              <h3 id="ai-daily-h" className="mb-3 text-sm font-semibold">Cost per day</h3>
              <div className="flex h-28 items-end gap-1 rounded-2xl border border-line bg-surface p-3" role="img" aria-label="Daily AI cost">
                {(() => { const top = Math.max(1, ...r.daily.map((d) => d.costNgn)); return r.daily.map((d) => <div key={d.day} title={`${d.day}: ${naira(d.costNgn)}`} className="min-w-1 flex-1 rounded-t bg-violet-500" style={{ height: `${Math.max(3, (d.costNgn / top) * 100)}%` }} />); })()}
              </div>
            </section>
          )}
        </>
      )}
    </div>
  );
}
