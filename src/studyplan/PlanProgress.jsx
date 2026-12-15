import { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { apiGet, apiPost } from "../api";
import { catchUpLines, classroomRequest, needsCatchUp, weakMessage, progressFacts, progressMessage, resourceLinks, sortedTopics, topicStatusLabel } from "./planProgress";

const TONE = { DONE: "bg-emerald-500/15 text-emerald-800 dark:text-emerald-300", IN_PROGRESS: "bg-violet-500/15 text-violet-800 dark:text-violet-300", NOT_STARTED: "bg-ink/10 text-ink/60" };

/** Progress and study links for a full exam plan. Quiet when the server has nothing to show; never invents a link. */
export default function PlanProgress({ plan, onChanged }) {
  const navigate = useNavigate();
  const [progress, setProgress] = useState(null);
  const [resources, setResources] = useState(null);
  const [busyTopic, setBusyTopic] = useState("");
  const [error, setError] = useState("");
  const [preview, setPreview] = useState(null);
  const [catching, setCatching] = useState(false);
  const id = plan?.id;
  const tickKey = JSON.stringify(plan?.completedTasks || {});

  useEffect(() => {
    if (!id) return undefined;
    let alive = true;
    apiGet(`/ai/study-plan/${id}/progress`).then((r) => { if (alive) setProgress(r); }).catch(() => {});
    return () => { alive = false; };
  }, [id, tickKey]);
  useEffect(() => {
    if (!id) return undefined;
    let alive = true;
    apiGet(`/ai/study-plan/${id}/resources`).then((r) => { if (alive) setResources(r); }).catch(() => {});
    return () => { alive = false; };
  }, [id]);

  async function openClassroom(topic) {
    const req = classroomRequest(topic, resources);
    if (!req) return;
    setBusyTopic(topic.id); setError("");
    try {
      const created = await apiPost("/classroom/sessions", req.session);
      await apiPost(`/classroom/sessions/${created.id}/materials`, { materialId: req.materialId });
      navigate(`/classroom/${created.id}`);
    } catch (e) {
      setError(e?.message || "Could not start the lesson. Try again from the Classroom.");
    } finally { setBusyTopic(""); }
  }

  async function previewCatchUp() {
    setCatching(true); setError("");
    try { setPreview(await apiPost(`/ai/study-plan/${id}/reschedule`, {})); }
    catch (e) { setError(e?.message || "Could not plan the catch-up."); }
    finally { setCatching(false); }
  }
  async function confirmCatchUp() {
    setCatching(true); setError("");
    try {
      await apiPost(`/ai/study-plan/${id}/reschedule`, { confirm: true });
      setPreview(null);
      onChanged?.();
    } catch (e) { setError(e?.message || "Could not save the new plan. Nothing was changed."); }
    finally { setCatching(false); }
  }

  if (!progress?.topics?.length) return null;
  const facts = progressFacts(progress);
  const message = progressMessage(progress);
  const links = resourceLinks(resources, id);
  const canTeach = Boolean(resources?.material);
  return (
    <section aria-label="Plan progress" className="rounded-[2rem] border border-white/[0.07] bg-white/[0.02] p-5 sm:p-6">
      <p className="text-[9px] font-bold uppercase tracking-[0.18em] text-violet-400">Progress</p>
      <dl className="mt-3 grid grid-cols-2 gap-3 sm:grid-cols-5">
        {facts.map((f) => (<div key={f.label}><dt className="text-[10px] uppercase tracking-wider text-ink/40">{f.label}</dt><dd className="text-lg font-bold text-ink">{f.value}</dd></div>))}
      </dl>
      <div className="mt-3 h-2 overflow-hidden rounded-full bg-ink/10" role="progressbar" aria-valuenow={progress.overall.percent} aria-valuemin={0} aria-valuemax={100} aria-label="Plan completion">
        <div className="h-full rounded-full bg-violet-500" style={{ width: `${progress.overall.percent}%` }} />
      </div>
      {message && <p className="mt-3 text-sm text-ink/70">{message}</p>}
      {weakMessage(progress) && <p className="mt-2 rounded-xl bg-amber-500/10 px-3 py-2 text-sm text-amber-900 dark:text-amber-200">{weakMessage(progress)}</p>}
      {needsCatchUp(progress) && !preview && (
        <button type="button" disabled={catching} onClick={previewCatchUp} className="mt-3 min-h-11 rounded-xl bg-violet-600 px-4 text-sm font-semibold text-white hover:bg-violet-500 disabled:opacity-50">{catching ? "Planning…" : "Catch up: plan the days that are left"}</button>
      )}
      {preview && (
        <div className="mt-3 rounded-2xl border border-violet-500/30 p-4">
          <p className="text-sm font-semibold text-ink">New plan for the days left</p>
          <ul className="mt-2 list-disc space-y-1 pl-5 text-sm text-ink/70">{catchUpLines(preview).map((l, i) => <li key={i}>{l}</li>)}</ul>
          <div className="mt-3 flex flex-wrap gap-2">
            <button type="button" disabled={catching} onClick={confirmCatchUp} className="min-h-11 rounded-xl bg-violet-600 px-4 text-sm font-semibold text-white hover:bg-violet-500 disabled:opacity-50">{catching ? "Saving…" : "Use this plan"}</button>
            <button type="button" disabled={catching} onClick={() => setPreview(null)} className="min-h-11 rounded-xl px-4 text-sm font-semibold text-ink/60 hover:bg-ink/5">Keep my current plan</button>
          </div>
        </div>
      )}
      {links.length > 0 && (
        <ul className="mt-4 flex flex-wrap gap-2">
          {links.map((l) => l.available
            ? <li key={l.key}><Link to={l.to} state={l.state} className="inline-flex min-h-11 items-center rounded-xl bg-violet-500/15 px-4 text-sm font-semibold text-violet-800 hover:bg-violet-500/25 dark:text-violet-300">{l.label}</Link></li>
            : <li key={l.key} className="inline-flex min-h-11 items-center rounded-xl bg-ink/5 px-4 text-xs text-ink/50">{l.note}</li>)}
        </ul>
      )}
      {error && <p role="alert" className="mt-3 text-sm text-red-600">{error}</p>}
      <ul className="mt-4 divide-y divide-ink/10">
        {sortedTopics(progress).map((t) => (
          <li key={t.id} className="flex flex-wrap items-center gap-x-3 gap-y-2 py-2.5">
            <span className="min-w-0 flex-1 text-sm text-ink">{t.title}{t.behind && <span className="ml-2 rounded-full bg-amber-500/15 px-2 py-0.5 text-[10px] font-bold text-amber-800 dark:text-amber-300">Behind</span>}</span>
            <span className="text-xs text-ink/50">{t.tasksDone}/{t.tasksTotal}</span>
            <span className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${TONE[t.status] || TONE.NOT_STARTED}`}>{topicStatusLabel(t.status)}</span>
            {canTeach && <button type="button" disabled={Boolean(busyTopic)} onClick={() => openClassroom(t)} className="min-h-11 rounded-lg px-3 text-xs font-semibold text-violet-700 hover:bg-violet-500/10 disabled:opacity-50 dark:text-violet-300">{busyTopic === t.id ? "Opening…" : "Open an AI Classroom lesson"}</button>}
          </li>
        ))}
      </ul>
      {canTeach && <p className="mt-2 text-xs text-ink/50">A Classroom lesson teaches from your whole linked material, not only the topic you picked.</p>}
    </section>
  );
}
