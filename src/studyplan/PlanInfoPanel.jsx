import { AlertTriangle, Info } from "lucide-react";
import { planFacts, planNotices } from "./studyPlanView";

/** What the student needs to know about a full exam plan: the totals, and plainly, anything that is not fully covered. */
export default function PlanInfoPanel({ info }) {
  if (!info) return null;
  const facts = planFacts(info);
  const notices = planNotices(info);
  const source = info.source;
  return (
    <section aria-label="About this plan" className="rounded-[2rem] border border-white/[0.07] bg-white/[0.02] p-5 sm:p-6">
      <p className="text-[9px] font-bold uppercase tracking-[0.18em] text-violet-400">Exam plan{info.courseCode ? ` · ${info.courseCode}` : ""}</p>
      {source && <p className="mt-1 text-sm text-ink/60">Built from {source.title}{source.totalPages ? `, ${source.pagesRead ?? source.totalPages} of ${source.totalPages} pages read` : ""}.</p>}
      {facts.length > 0 && (
        <dl className="mt-4 grid grid-cols-3 gap-3 sm:grid-cols-7">
          {facts.map((f) => (
            <div key={f.label}><dt className="text-[10px] uppercase tracking-wider text-ink/40">{f.label}</dt><dd className="text-lg font-bold text-ink">{f.value}</dd></div>
          ))}
        </dl>
      )}
      {notices.length > 0 && (
        <ul className="mt-4 space-y-2">
          {notices.map((n, i) => (
            <li key={i} className={`flex items-start gap-2 rounded-xl px-3 py-2 text-sm ${n.kind === "warning" ? "bg-amber-500/10 text-amber-900 dark:text-amber-200" : "bg-ink/5 text-ink/70"}`}>
              {n.kind === "warning" ? <AlertTriangle aria-hidden className="mt-0.5 h-4 w-4 shrink-0" /> : <Info aria-hidden className="mt-0.5 h-4 w-4 shrink-0" />}{n.text}
            </li>
          ))}
        </ul>
      )}
      {info.excluded?.length > 0 && <p className="mt-3 text-xs text-ink/50">Removed by you: {info.excluded.map((t) => t.title).join("; ")}.</p>}
    </section>
  );
}
