import { useEffect, useReducer, useState } from "react";
import { Link } from "react-router-dom";
import { AlertTriangle, ArrowLeft, Check, FileText, Loader2, Trash2, Undo2 } from "lucide-react";
import { apiGet, apiPost, apiPostForm } from "../api";
import { WEEKDAYS, buildBody, canBuild, canRead, confirmedTopics, examProblem, initialWizard, previewStudyDays, removedTopics, sourceSummary, todayIso, wizardError, wizardReducer } from "./studyPlanWizard";

const field = "w-full rounded-2xl border border-ink/10 bg-bg px-4 py-2.5 text-sm text-ink outline-none placeholder:text-muted focus:border-violet-500/60";
const label = "mb-2 block text-xs font-semibold uppercase tracking-widest text-violet-400";
const primary = "rounded-xl bg-violet-600 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-violet-500 focus-visible:outline-2 focus-visible:outline-violet-500 disabled:opacity-50";
const quiet = "rounded-xl border border-ink/15 px-4 py-2.5 text-sm font-semibold text-ink/80 transition hover:border-violet-500/40 focus-visible:outline-2 focus-visible:outline-violet-500 disabled:opacity-50";

const STEPS = [["source", "Material"], ["review", "Syllabus"], ["details", "Exam"], ["done", "Plan"]];
const stepIndex = (step) => ({ source: 0, reading: 0, review: 1, details: 2, building: 2, done: 3 })[step];

function Steps({ step }) {
  const at = stepIndex(step);
  return (
    <ol aria-label="Progress" className="flex items-center gap-2 text-xs">
      {STEPS.map(([id, name], i) => (
        <li key={id} aria-current={i === at ? "step" : undefined} className={`flex items-center gap-1.5 rounded-full px-3 py-1 ${i === at ? "bg-violet-600 text-white" : i < at ? "bg-violet-500/15 text-violet-300" : "bg-ink/5 text-ink/45"}`}>
          {i < at ? <Check aria-hidden className="h-3 w-3" /> : <span aria-hidden>{i + 1}</span>}{name}
        </li>
      ))}
    </ol>
  );
}

function Warnings({ list }) {
  if (!list?.length) return null;
  return (
    <ul role="status" className="space-y-1.5 rounded-xl border border-amber-500/30 bg-amber-500/10 p-3 text-sm text-amber-900 dark:text-amber-200">
      {list.map((w, i) => <li key={i} className="flex items-start gap-2"><AlertTriangle aria-hidden className="mt-0.5 h-4 w-4 shrink-0" />{w}</li>)}
    </ul>
  );
}

/**
 * The full exam study plan (Premium): pick a material, review the topics the AI found, set the exam date, and get a plan the server
 * schedules and the AI fills in. Nothing is scheduled until the student confirms the syllabus.
 */
export default function StudyPlanWizard() {
  const [state, dispatch] = useReducer(wizardReducer, initialWizard);
  const [materials, setMaterials] = useState(null);
  const today = todayIso();

  useEffect(() => {
    if (state.sourceMode !== "library" || materials) return undefined;
    let cancelled = false;
    apiGet("/study-material")
      .then((list) => { if (!cancelled) setMaterials((Array.isArray(list) ? list : []).filter((m) => /pdf|wordprocessingml|docx/i.test(m.fileType))); })
      .catch(() => { if (!cancelled) setMaterials([]); });
    return () => { cancelled = true; };
  }, [state.sourceMode, materials]);

  const read = async () => {
    dispatch({ type: "reading" });
    try {
      let syllabus;
      if (state.sourceMode === "upload") {
        const form = new FormData();
        form.append("course", state.course.trim());
        form.append("file", state.file);
        syllabus = await apiPostForm("/ai/study-plan/syllabus", form);
      } else {
        syllabus = await apiPost("/ai/study-plan/syllabus", { course: state.course.trim(), ...(state.sourceMode === "library" ? { materialId: state.materialId } : { text: state.text }) });
      }
      dispatch({ type: "read", syllabus });
    } catch (error) {
      dispatch({ type: "readFailed", message: wizardError(error, "Your material could not be read. Try again.") });
    }
  };
  const build = async () => {
    dispatch({ type: "building" });
    try {
      dispatch({ type: "built", result: await apiPost("/ai/study-plan/build", buildBody(state)) });
    } catch (error) {
      dispatch({ type: "buildFailed", message: wizardError(error, "Your plan could not be made. Try again.") });
    }
  };

  const topics = confirmedTopics(state.syllabus, state.edits);
  const removed = removedTopics(state.syllabus, state.edits);
  const problem = state.examDate ? examProblem(state.examDate, today, state.weekdays) : "";

  return (
    <div className="space-y-5">
      <Steps step={state.step} />
      {state.error && <p role="alert" className="rounded-xl border border-red-500/20 bg-red-500/10 px-3 py-2 text-sm text-red-600 dark:text-red-400">{state.error}</p>}

      {(state.step === "source" || state.step === "reading") && (
        <div className="space-y-4">
          <div className="grid gap-3 sm:grid-cols-[1fr_9rem]">
            <div>
              <label htmlFor="sp-course" className={label}>Course title</label>
              <input id="sp-course" className={field} placeholder="e.g. Materials Science" value={state.course} maxLength={150} onChange={(e) => dispatch({ type: "set", field: "course", value: e.target.value })} />
            </div>
            <div>
              <label htmlFor="sp-code" className={label}>Course code</label>
              <input id="sp-code" className={field} placeholder="MME 311" value={state.courseCode} maxLength={20} onChange={(e) => dispatch({ type: "set", field: "courseCode", value: e.target.value })} />
            </div>
          </div>

          <div role="radiogroup" aria-label="Where the course content comes from" className="flex flex-wrap gap-2">
            {[["library", "UniLib library"], ["upload", "Upload a file"], ["paste", "Paste course outline"]].map(([id, name]) => (
              <button key={id} type="button" role="radio" aria-checked={state.sourceMode === id} onClick={() => dispatch({ type: "mode", mode: id })}
                className={`rounded-full border px-3 py-1.5 text-xs font-medium transition ${state.sourceMode === id ? "border-violet-500 bg-violet-600 text-white" : "border-ink/10 bg-ink/5 text-ink/60 hover:border-violet-500/40"}`}>{name}</button>
            ))}
          </div>

          {state.sourceMode === "library" && (
            materials === null ? <p role="status" className="text-sm text-ink/50">Loading your library…</p>
              : materials.length === 0 ? <p className="text-sm text-ink/50">No PDF or Word materials found in your library. Upload a file or paste your outline instead.</p>
                : (<div><label htmlFor="sp-material" className={label}>Course material</label>
                  <select id="sp-material" className={field} value={state.materialId} onChange={(e) => dispatch({ type: "set", field: "materialId", value: e.target.value })}>
                    <option value="">Choose a material…</option>
                    {materials.map((m) => <option key={m.id} value={m.id}>{m.title}</option>)}
                  </select></div>)
          )}
          {state.sourceMode === "upload" && (
            <div>
              <label htmlFor="sp-file" className={label}>PDF or Word (DOCX), up to 15 MB</label>
              <input id="sp-file" type="file" accept="application/pdf,application/vnd.openxmlformats-officedocument.wordprocessingml.document,.pdf,.docx" className="block w-full text-sm text-ink/70 file:mr-3 file:rounded-lg file:border-0 file:bg-violet-600 file:px-3 file:py-2 file:text-sm file:font-semibold file:text-white"
                onChange={(e) => dispatch({ type: "set", field: "file", value: e.target.files?.[0] ?? null })} />
              {state.file && <p className="mt-2 flex items-center gap-2 text-sm text-ink/70"><FileText aria-hidden className="h-4 w-4" />{state.file.name}</p>}
            </div>
          )}
          {state.sourceMode === "paste" && (
            <div>
              <label htmlFor="sp-text" className={label}>Course outline or syllabus</label>
              <textarea id="sp-text" rows={8} className={`${field} resize-y`} placeholder="Paste your lecturer's course outline, topic list or notes here…" value={state.text} onChange={(e) => dispatch({ type: "set", field: "text", value: e.target.value })} />
              <p className="mt-1 text-xs text-ink/50">At least 300 characters, so there is enough to find topics in.</p>
            </div>
          )}

          <button type="button" onClick={read} disabled={!canRead(state) || state.step === "reading"} className={primary}>
            {state.step === "reading" ? <span className="inline-flex items-center gap-2"><Loader2 aria-hidden className="h-4 w-4 animate-spin" />Reading your material…</span> : "Read my material"}
          </button>
          {state.step === "reading" && <p role="status" className="text-xs text-ink/55">A long document can take a minute or two. Every part is read, so please keep this page open.</p>}
        </div>
      )}

      {state.step === "review" && state.syllabus && (
        <div className="space-y-4">
          <div>
            <h3 className="text-base font-bold text-ink">Check your syllabus</h3>
            <p className="mt-1 text-sm text-ink/60">{sourceSummary(state.syllabus.source)}. {topics.length} topic{topics.length === 1 ? "" : "s"} found. Rename, edit subtopics, or remove anything that is not in your course. Nothing is scheduled until you continue.</p>
          </div>
          <Warnings list={state.syllabus.warnings} />
          <ol className="space-y-3">
            {topics.map((t, i) => (
              <li key={t.id} className="rounded-2xl border border-ink/10 bg-bg-elevated p-3">
                <div className="flex items-start gap-2">
                  <span className="mt-2 w-6 shrink-0 text-xs font-bold text-ink/40">{i + 1}</span>
                  <div className="min-w-0 flex-1">
                    <label className="sr-only" htmlFor={`t-${t.id}`}>Topic {i + 1} title</label>
                    <input id={`t-${t.id}`} className={`${field} !py-2 font-semibold`} value={state.edits[t.id]?.title ?? t.title} maxLength={120} onChange={(e) => dispatch({ type: "rename", id: t.id, title: e.target.value })} />
                    <label className="sr-only" htmlFor={`s-${t.id}`}>Subtopics of topic {i + 1}, one per line</label>
                    <textarea id={`s-${t.id}`} rows={Math.min(6, Math.max(2, t.subtopics.length))} className={`${field} mt-2 !py-2 text-xs`} placeholder="Subtopics, one per line" defaultValue={t.subtopics.join("\n")} onChange={(e) => dispatch({ type: "subtopics", id: t.id, text: e.target.value })} />
                    <p className="mt-1 text-xs text-ink/45">From about {t.startPercent}% to {t.endPercent}% of the document{t.heading ? `, under "${t.heading}"` : ""}{t.calculations ? ". Includes calculations" : ""}.</p>
                  </div>
                  <button type="button" onClick={() => dispatch({ type: "remove", id: t.id })} aria-label={`Remove topic ${i + 1}: ${t.title}`} className="rounded-lg p-2 text-ink/45 hover:bg-red-500/10 hover:text-red-500 focus-visible:outline-2 focus-visible:outline-red-500"><Trash2 aria-hidden className="h-4 w-4" /></button>
                </div>
              </li>
            ))}
          </ol>
          {removed.length > 0 && (
            <div className="rounded-xl border border-ink/10 p-3">
              <p className="text-xs font-bold uppercase tracking-wider text-ink/50">Removed by you. These will not be in the plan.</p>
              <ul className="mt-2 space-y-1">
                {removed.map((t) => <li key={t.id} className="flex items-center justify-between gap-2 text-sm text-ink/65"><span className="min-w-0 truncate">{t.title}</span><button type="button" onClick={() => dispatch({ type: "restore", id: t.id })} className="inline-flex items-center gap-1 text-xs font-semibold text-violet-500"><Undo2 aria-hidden className="h-3 w-3" />Restore</button></li>)}
              </ul>
            </div>
          )}
          <div className="flex gap-2">
            <button type="button" onClick={() => dispatch({ type: "back" })} className={quiet}><ArrowLeft aria-hidden className="mr-1 inline h-4 w-4" />Back</button>
            <button type="button" onClick={() => dispatch({ type: "confirm" })} disabled={topics.length === 0} className={primary}>Confirm {topics.length} topic{topics.length === 1 ? "" : "s"}</button>
          </div>
        </div>
      )}

      {(state.step === "details" || state.step === "building") && (
        <div className="space-y-4">
          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label htmlFor="sp-exam" className={label}>Exam date (required)</label>
              <input id="sp-exam" type="date" min={today} className={field} value={state.examDate} aria-invalid={!!problem} onChange={(e) => dispatch({ type: "set", field: "examDate", value: e.target.value })} />
            </div>
            <div>
              <label htmlFor="sp-hours" className={label}>Study hours per day</label>
              <input id="sp-hours" type="number" min="0.5" max="12" step="0.5" className={field} value={state.hoursPerDay} onChange={(e) => dispatch({ type: "set", field: "hoursPerDay", value: e.target.value })} />
            </div>
          </div>
          {problem && <p role="alert" className="text-sm text-red-600 dark:text-red-400">{problem}</p>}
          <fieldset>
            <legend className={label}>Days you can study</legend>
            <div className="flex flex-wrap gap-2">
              {WEEKDAYS.map((d) => (
                <button key={d.id} type="button" aria-pressed={state.weekdays.includes(d.id)} aria-label={d.long} onClick={() => dispatch({ type: "toggleDay", day: d.id })}
                  className={`rounded-full border px-3 py-1.5 text-xs font-medium transition ${state.weekdays.includes(d.id) ? "border-violet-500 bg-violet-600 text-white" : "border-ink/10 bg-ink/5 text-ink/60"}`}>{d.short}</button>
              ))}
            </div>
          </fieldset>
          {state.examDate && !problem && (
            <p className="text-sm text-ink/60">About {previewStudyDays(today, state.examDate, state.weekdays)} study days before your exam, for {topics.length} topic{topics.length === 1 ? "" : "s"}. The server plans learning days, practice days, weekly recaps and final exam preparation for you.</p>
          )}
          <div className="flex gap-2">
            <button type="button" onClick={() => dispatch({ type: "back" })} disabled={state.step === "building"} className={quiet}><ArrowLeft aria-hidden className="mr-1 inline h-4 w-4" />Back</button>
            <button type="button" onClick={build} disabled={!canBuild(state, today) || state.step === "building"} className={primary}>
              {state.step === "building" ? <span className="inline-flex items-center gap-2"><Loader2 aria-hidden className="h-4 w-4 animate-spin" />Writing your daily tasks…</span> : "Make my study plan"}
            </button>
          </div>
          {state.step === "building" && <p role="status" className="text-xs text-ink/55">Writing detailed tasks for every study day. This can take a minute or two.</p>}
        </div>
      )}

      {state.step === "done" && state.result && (
        <div className="space-y-4">
          <h3 className="text-base font-bold text-ink">Your plan is ready</h3>
          <p className="text-sm text-ink/65">{state.result.summary.studyDays} study days: {state.result.summary.learnDays} learning, {state.result.summary.practiceDays} practice, {state.result.summary.recapDays} weekly recaps and {state.result.summary.finalDays} final preparation days, {state.result.summary.totalHours} hours in all.</p>
          <Warnings list={state.result.warnings} />
          <div className="flex gap-2">
            <Link to="/study-plan" className={`${primary} inline-block`}>Open my study plan</Link>
            <button type="button" onClick={() => dispatch({ type: "restart" })} className={quiet}>Make another</button>
          </div>
        </div>
      )}
    </div>
  );
}
