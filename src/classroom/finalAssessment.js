// State and helpers for the final assessment. Pure: the component only renders and calls the API.
// It reuses the check-in question rules, but its typed (theory) questions are longer and are marked together by the server.
import { isAnswered } from "./checkIn.js";

export const THEORY_MAX = 800;

export const initialFinal = { phase: "idle", assessment: null, answers: {}, index: 0, result: null, error: "" };

export function finalReducer(state, action) {
  switch (action.type) {
    case "open": return { ...initialFinal, phase: "loading" };
    case "loaded": return state.phase === "loading" ? { ...initialFinal, phase: "answering", assessment: action.assessment } : state;
    case "fail": return { ...state, phase: "error", error: action.message || "Something went wrong." };
    case "answer": return state.phase === "answering" ? { ...state, answers: { ...state.answers, [action.id]: { ...state.answers[action.id], ...action.value } } } : state;
    case "go": {
      const last = (state.assessment?.questions.length ?? 1) - 1;
      return state.phase === "answering" ? { ...state, index: Math.min(Math.max(action.index, 0), last) } : state;
    }
    case "submitting": return state.phase === "answering" ? { ...state, phase: "submitting" } : state;
    case "result": return state.phase === "submitting" ? { ...state, phase: "result", result: action.result } : state;
    // Look at an earlier result without taking the test again.
    case "show": return { ...initialFinal, phase: "result", result: action.result };
    case "retry": return state.assessment ? { ...state, phase: "answering", answers: {}, index: 0, result: null, error: "" } : state;
    // After a failed send the student keeps what they typed and can send again.
    case "resume": return state.assessment && state.phase === "error" ? { ...state, phase: "answering", error: "" } : state;
    case "close": return initialFinal;
    default: return state;
  }
}

/** Multiple choice must all be answered; theory questions may be left, and then count as not answered. */
export const canSubmitFinal = (questions, answers) => questions.length > 0 && questions.every((q) => q.kind === "SHORT" || isAnswered(q, answers));

/** How many theory questions are still empty, so the student is told before sending. */
export const emptyTheory = (questions, answers) => questions.filter((q) => q.kind === "SHORT" && !isAnswered(q, answers)).length;

/** The request body: only answered questions, theory text trimmed to the server's limit. */
export function buildFinalAnswers(questions, answers) {
  return questions.filter((q) => isAnswered(q, answers)).map((q) => {
    const a = answers[q.id];
    return q.kind === "MCQ" ? { questionId: q.id, choice: a.choice } : { questionId: q.id, text: a.text.trim().slice(0, THEORY_MAX) };
  });
}

/** An honest line for the score. The theory part is marked by AI, so the percentage is not presented as exact. */
export function describeFinal(score, total) {
  if (!(total > 0)) return "Your answers were saved, but nothing could be marked this time.";
  const percent = Math.round((score / total) * 100);
  if (percent >= 80) return `Strong result: ${score} of ${total} (${percent}%).`;
  if (percent >= 50) return `${score} of ${total} (${percent}%). You have most of it. Go through the topics below, then try again.`;
  return `${score} of ${total} (${percent}%). Go through the topics below with your tutor, then try again.`;
}

const REASONS = {
  FINAL_WRONG: "a question on it was answered wrongly",
  NOT_FULLY_TAUGHT: "the tutor did not cover all of it",
  LOW_CHECK_IN: "your check-in score was low",
};

/** Why a topic is on the revise list, in plain words. */
export function reviseReason(reasons) {
  const text = (reasons ?? []).map((r) => REASONS[r]).filter(Boolean);
  if (!text.length) return "";
  const joined = text.length === 1 ? text[0] : `${text.slice(0, -1).join(", ")} and ${text[text.length - 1]}`;
  return joined.charAt(0).toUpperCase() + joined.slice(1);
}

/** What the card on the last step says and which button it shows, from the status the server returns. */
export function finalCardView(status) {
  if (!status || !status.available) return null;
  const required = status.required === true;
  if (status.taken && status.latest) return { title: "Final assessment", line: `Last score: ${status.latest.score} of ${status.latest.total}.`, primary: "Take it again", secondary: "See my result", required, done: true };
  return {
    title: "Final assessment",
    line: required ? "Required to complete this lesson. It has multiple choice and theory questions across the whole lesson." : "Optional. It has multiple choice and theory questions across the whole lesson.",
    primary: status.created ? "Continue the assessment" : "Start the assessment",
    secondary: null,
    required,
    done: false,
  };
}

/** A message the student can act on, from an API error. */
export function finalErrorMessage(error) {
  const text = String(error?.serverMessage || "");
  if (/quota/i.test(text)) return "You have used today's tutor turns. Try again tomorrow.";
  if (error?.status === 409 && text) return text;
  if (error?.status === 429) return "That was too fast. Wait a moment and try again.";
  if (error?.status === 502) return "The tutor could not write the assessment just now. Your turn was not used. Try again in a moment.";
  return "The final assessment could not load. Try again.";
}
