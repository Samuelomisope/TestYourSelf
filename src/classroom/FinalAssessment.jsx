import { useCallback, useEffect, useReducer, useRef, useState } from "react";
import { Check, GraduationCap, X } from "lucide-react";
import { apiGet, apiPost } from "../api";
import { buildFinalAnswers, canSubmitFinal, describeFinal, emptyTheory, finalCardView, finalErrorMessage, finalReducer, initialFinal, reviseReason, THEORY_MAX } from "./finalAssessment";
import { isAnswered } from "./checkIn";
import Markdown from "./Markdown";

const option = "flex w-full cursor-pointer items-start gap-3 rounded-xl border border-ink/10 px-3 py-2.5 text-left text-sm transition has-[:checked]:border-violet-500 has-[:checked]:bg-violet-500/10 has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-violet-500";
const button = "rounded-xl px-4 py-2 text-sm font-semibold transition focus-visible:outline-2 focus-visible:outline-violet-500 disabled:opacity-50";
const primary = `${button} bg-violet-600 text-white hover:bg-violet-500`;

function Question({ question, number, total, answer, onAnswer }) {
  const name = `final-${question.id}`;
  return (
    <fieldset>
      <legend className="text-xs font-bold uppercase tracking-wider text-ink/50">Question {number} of {total} · {question.kind === "SHORT" ? "Theory" : "Multiple choice"}</legend>
      <Markdown className="mt-1 text-sm font-semibold text-ink">{question.prompt}</Markdown>
      <div className="mt-3 space-y-2">
        {question.kind === "MCQ" && question.options.map((text, i) => (
          <label key={i} className={option}>
            <input type="radio" name={name} checked={answer?.choice === i} onChange={() => onAnswer({ choice: i })} className="mt-1 accent-violet-600" />
            <span className="min-w-0">{text}</span>
          </label>
        ))}
        {question.kind === "SHORT" && (
          <>
            <label htmlFor={name} className="sr-only">Your answer</label>
            <textarea id={name} rows={6} maxLength={THEORY_MAX} value={answer?.text ?? ""} onChange={(e) => onAnswer({ text: e.target.value })}
              placeholder="Write your answer as you would in an exam" className="w-full rounded-xl border border-ink/15 bg-bg px-3 py-2 text-sm focus-visible:outline-2 focus-visible:outline-violet-500" />
            <p className="text-xs text-ink/50">{(answer?.text ?? "").length} of {THEORY_MAX} characters. Theory answers are marked by AI, so a mark can be wrong. A blank answer scores nothing.</p>
          </>
        )}
      </div>
    </fieldset>
  );
}

function Result({ result, onRevise, headingRef }) {
  return (
    <div className="mt-3">
      <p ref={headingRef} tabIndex={-1} role="status" className="text-sm font-semibold text-ink outline-none">{describeFinal(result.score, result.total)}</p>
      {result.results.some((r) => r.correct === null && r.kind === "SHORT" && r.response) && <p className="mt-1 text-xs text-ink/55">Some theory answers could not be marked this time, so they are not in your score.</p>}

      {result.revise?.length > 0 && (
        <div className="mt-4 rounded-xl border border-amber-500/30 bg-amber-500/10 p-3">
          <h4 className="text-xs font-bold uppercase tracking-wider text-amber-800 dark:text-amber-200">Revise these</h4>
          <ul className="mt-2 space-y-2">
            {result.revise.map((item) => (
              <li key={item.stepIndex} className="flex flex-wrap items-center justify-between gap-2 text-sm">
                <span className="min-w-0"><span className="font-semibold">{item.title || `Step ${item.stepIndex + 1}`}</span><span className="block text-xs text-ink/60">{reviseReason(item.reasons)}</span></span>
                {onRevise && <button type="button" onClick={() => onRevise(item.title || `step ${item.stepIndex + 1}`)} className={`${button} border border-ink/15 !py-1.5 text-xs`}>Ask the tutor</button>}
              </li>
            ))}
          </ul>
        </div>
      )}

      <ol className="mt-4 space-y-3">
        {result.results.map((r, i) => (
          <li key={r.id} className="rounded-xl bg-bg-elevated p-3 text-sm">
            <div className="flex items-start gap-2">
              {r.correct === true ? <Check aria-hidden className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" /> : r.correct === false ? <X aria-hidden className="mt-0.5 h-4 w-4 shrink-0 text-red-600" /> : <span aria-hidden className="mt-0.5 w-4 shrink-0 text-ink/40">–</span>}
              <div className="min-w-0 font-semibold"><span className="sr-only">{r.correct === true ? "Correct. " : r.correct === false ? "Incorrect. " : "Not marked. "}Question {i + 1}. </span><Markdown>{r.prompt}</Markdown></div>
            </div>
            {r.kind === "SHORT" && r.response ? <p className="mt-1 whitespace-pre-wrap text-ink/70"><span className="font-semibold">Your answer: </span>{String(r.response)}</p> : null}
            <p className="mt-1 text-ink/70"><span className="font-semibold">{r.kind === "SHORT" ? "Model answer: " : "Answer: "}</span>{r.kind === "MCQ" ? r.options[r.answer] : r.answer}</p>
            <p className="mt-1 text-ink/70">{r.explanation}</p>
            {r.kind === "SHORT" && <p className="mt-1 text-xs text-ink/50">{r.markedBy === "AI" ? "Marked by AI, so it can be wrong." : r.response ? "This answer could not be marked, so it is not in your score." : "No answer given."}</p>}
          </li>
        ))}
      </ol>
    </div>
  );
}

/**
 * The final assessment, shown at the last step of a lesson. Required for Premium full-coverage lessons, optional otherwise.
 * It shows a card from the status the server returns, and opens the test, the result and the revise list in place.
 * Starting it costs one tutor turn (returned if the tutor fails); marking theory answers costs one more.
 */
export default function FinalAssessment({ sessionId, onRevise, onChanged }) {
  const [status, setStatus] = useState(null);
  const [state, dispatch] = useReducer(finalReducer, initialFinal);
  const [open, setOpen] = useState(false);
  const alive = useRef(true);
  const title = useRef(null);
  const heading = useRef(null);
  useEffect(() => { alive.current = true; return () => { alive.current = false; }; }, []);

  const refresh = useCallback(() => apiGet(`/classroom/sessions/${sessionId}/final-assessment`).then((value) => { if (alive.current) { setStatus(value); onChanged?.(value); } return value; }).catch(() => null), [sessionId, onChanged]);
  useEffect(() => { const timer = window.setTimeout(refresh, 0); return () => window.clearTimeout(timer); }, [refresh]);
  useEffect(() => { if (open) title.current?.focus(); }, [open]);
  useEffect(() => { if (state.phase === "result") heading.current?.focus(); }, [state.phase]);

  const start = () => {
    setOpen(true);
    dispatch({ type: "open" });
    apiPost(`/classroom/sessions/${sessionId}/final-assessment`, {})
      .then((assessment) => { if (alive.current) dispatch({ type: "loaded", assessment }); })
      .catch((error) => { if (alive.current) dispatch({ type: "fail", message: finalErrorMessage(error) }); });
  };
  const showResult = () => { setOpen(true); dispatch({ type: "show", result: status.latest }); };
  const close = () => { setOpen(false); dispatch({ type: "close" }); };

  const questions = state.assessment?.questions ?? [];
  const question = questions[state.index];
  const submit = () => {
    dispatch({ type: "submitting" });
    apiPost(`/classroom/sessions/${sessionId}/final-assessment/attempts`, { answers: buildFinalAnswers(questions, state.answers) })
      .then((result) => { if (alive.current) { dispatch({ type: "result", result }); refresh(); } })
      .catch((error) => { if (alive.current) dispatch({ type: "fail", message: finalErrorMessage(error) }); });
  };

  const card = finalCardView(status);
  if (!card && !open) return null;

  if (!open) {
    return (
      <section aria-label="Final assessment" className="mb-3 rounded-2xl border border-violet-500/30 bg-violet-500/[0.06] p-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="min-w-0">
            <h3 className="flex items-center gap-2 text-sm font-bold text-ink"><GraduationCap aria-hidden className="h-4 w-4 text-violet-600" />{card.title}{card.required && !card.done ? <span className="rounded-full bg-violet-600 px-2 py-0.5 text-[10px] font-bold uppercase text-white">Required</span> : null}</h3>
            <p className="mt-1 text-xs text-ink/65">{card.line}</p>
          </div>
          <div className="flex gap-2">
            {card.secondary && <button type="button" onClick={showResult} className={`${button} border border-ink/15`}>{card.secondary}</button>}
            <button type="button" onClick={start} className={primary}>{card.primary}</button>
          </div>
        </div>
      </section>
    );
  }

  return (
    <section aria-label="Final assessment" className="mb-3 rounded-2xl border border-violet-500/30 bg-violet-500/[0.06] p-4">
      <div className="flex items-start justify-between gap-3">
        <h3 ref={title} tabIndex={-1} className="text-sm font-bold text-ink outline-none">Final assessment</h3>
        <button type="button" onClick={close} className="min-h-9 rounded-lg px-3 text-xs font-semibold text-ink/60 hover:text-ink focus-visible:outline-2 focus-visible:outline-violet-500">{state.phase === "result" ? "Close" : "Not now"}</button>
      </div>

      {state.phase === "loading" && <p role="status" className="mt-3 text-sm text-ink/60 motion-safe:animate-pulse">Writing your assessment. This can take up to a minute…</p>}

      {state.phase === "error" && (
        <div className="mt-3">
          <p role="alert" className="text-sm text-red-600 dark:text-red-400">{state.error}</p>
          <div className="mt-3 flex gap-2">
            <button type="button" onClick={state.assessment ? () => dispatch({ type: "resume" }) : start} className={primary}>Try again</button>
            <button type="button" onClick={close} className={`${button} text-ink/70`}>Not now</button>
          </div>
        </div>
      )}

      {(state.phase === "answering" || state.phase === "submitting") && question && (
        <div className="mt-3">
          <Question key={question.id} question={question} number={state.index + 1} total={questions.length} answer={state.answers[question.id]} onAnswer={(value) => dispatch({ type: "answer", id: question.id, value })} />
          <div className="mt-4 flex flex-wrap items-center gap-2">
            <button type="button" onClick={() => dispatch({ type: "go", index: state.index - 1 })} disabled={state.index === 0 || state.phase === "submitting"} className={`${button} border border-ink/15`}>Back</button>
            {state.index < questions.length - 1
              ? <button type="button" onClick={() => dispatch({ type: "go", index: state.index + 1 })} className={primary}>{isAnswered(question, state.answers) ? "Next" : "Skip for now"}</button>
              : <button type="button" onClick={submit} disabled={!canSubmitFinal(questions, state.answers) || state.phase === "submitting"} className={primary}>{state.phase === "submitting" ? "Marking…" : "Submit assessment"}</button>}
          </div>
          {state.index === questions.length - 1 && !canSubmitFinal(questions, state.answers) && <p className="mt-2 text-xs text-ink/55">Answer every multiple choice question to submit. Use Back to find the ones you skipped.</p>}
          {state.index === questions.length - 1 && canSubmitFinal(questions, state.answers) && emptyTheory(questions, state.answers) > 0 && <p className="mt-2 text-xs text-amber-800 dark:text-amber-300">{emptyTheory(questions, state.answers)} theory {emptyTheory(questions, state.answers) === 1 ? "question is" : "questions are"} blank and will score nothing.</p>}
        </div>
      )}

      {state.phase === "result" && state.result && (
        <>
          <Result result={state.result} onRevise={onRevise ? (name) => { close(); onRevise(name); } : undefined} headingRef={heading} />
          <div className="mt-4 flex gap-2">
            <button type="button" onClick={state.assessment ? () => dispatch({ type: "retry" }) : start} className={`${button} border border-ink/15`}>Take it again</button>
            <button type="button" onClick={close} className={primary}>Done</button>
          </div>
        </>
      )}
    </section>
  );
}
