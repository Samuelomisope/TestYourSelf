// State and rules for the full exam study plan wizard (Premium). Pure: the component only renders and calls the API.

export const WEEKDAYS = [
  { id: 1, short: "Mon", long: "Monday" }, { id: 2, short: "Tue", long: "Tuesday" }, { id: 3, short: "Wed", long: "Wednesday" },
  { id: 4, short: "Thu", long: "Thursday" }, { id: 5, short: "Fri", long: "Friday" }, { id: 6, short: "Sat", long: "Saturday" }, { id: 0, short: "Sun", long: "Sunday" },
];
export const MIN_PASTE_CHARS = 300;

export const initialWizard = {
  step: "source", // source -> reading -> review -> details -> building -> done
  course: "", courseCode: "", sourceMode: "library", materialId: "", file: null, text: "",
  syllabus: null, edits: {},
  examDate: "", hoursPerDay: "2", weekdays: [1, 2, 3, 4, 5, 6, 0],
  error: "", result: null,
};

export function wizardReducer(state, action) {
  switch (action.type) {
    case "set": return { ...state, [action.field]: action.value, error: "" };
    case "mode": return { ...state, sourceMode: action.mode, materialId: "", file: null, text: "", error: "" };
    case "toggleDay": {
      const on = state.weekdays.includes(action.day);
      return { ...state, weekdays: on ? state.weekdays.filter((d) => d !== action.day) : [...state.weekdays, action.day], error: "" };
    }
    case "reading": return { ...state, step: "reading", error: "" };
    case "read": return { ...state, step: "review", syllabus: action.syllabus, edits: {}, error: "" };
    case "readFailed": return { ...state, step: "source", error: action.message };
    case "rename": return { ...state, edits: { ...state.edits, [action.id]: { ...state.edits[action.id], title: action.title } } };
    case "subtopics": return { ...state, edits: { ...state.edits, [action.id]: { ...state.edits[action.id], subtopics: parseSubtopics(action.text) } } };
    case "remove": return { ...state, edits: { ...state.edits, [action.id]: { ...state.edits[action.id], removed: true } } };
    case "restore": return { ...state, edits: { ...state.edits, [action.id]: { ...state.edits[action.id], removed: false } } };
    case "confirm": return { ...state, step: "details", error: "" };
    case "back": return { ...state, step: state.step === "details" ? "review" : "source", error: "" };
    case "building": return { ...state, step: "building", error: "" };
    case "built": return { ...state, step: "done", result: action.result, error: "" };
    case "buildFailed": return { ...state, step: "details", error: action.message };
    case "restart": return { ...initialWizard };
    default: return state;
  }
}

/** One subtopic per line, trimmed, no blanks or repeats, at most 12. */
export function parseSubtopics(text) {
  return [...new Set(String(text ?? "").split(/\r?\n/).map((s) => s.trim().slice(0, 100)).filter(Boolean))].slice(0, 12);
}

/** True when exactly one source is given and it is usable. */
export function canRead(state) {
  if (!state.course.trim()) return false;
  if (state.sourceMode === "library") return !!state.materialId;
  if (state.sourceMode === "upload") return !!state.file;
  return state.text.trim().length >= MIN_PASTE_CHARS;
}

/** The topics the student keeps, with their edits applied. */
export function confirmedTopics(syllabus, edits) {
  return (syllabus?.topics ?? [])
    .filter((t) => !edits[t.id]?.removed)
    .map((t) => ({ ...t, title: (edits[t.id]?.title ?? t.title).trim() || t.title, subtopics: edits[t.id]?.subtopics ?? t.subtopics }));
}
export const removedTopics = (syllabus, edits) => (syllabus?.topics ?? []).filter((t) => edits[t.id]?.removed);

const iso = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
export const todayIso = (now = new Date()) => iso(now);

/** Study days between today and the day before the exam that fall on the chosen weekdays. The server decides the real schedule. */
export function previewStudyDays(today, examDate, weekdays) {
  const start = new Date(`${today}T12:00:00`);
  const end = new Date(`${examDate}T12:00:00`);
  if (Number.isNaN(start.getTime()) || Number.isNaN(end.getTime())) return 0;
  let n = 0;
  for (const d = new Date(start); d < end; d.setDate(d.getDate() + 1)) if (weekdays.includes(d.getDay())) n += 1;
  return n;
}

/** What is wrong with the exam date, in words, or an empty string. */
export function examProblem(examDate, today, weekdays = [0, 1, 2, 3, 4, 5, 6]) {
  if (!examDate) return "Enter your exam date. The plan cannot be paced without it.";
  if (!/^\d{4}-\d{2}-\d{2}$/.test(examDate)) return "Enter a valid exam date.";
  if (examDate <= today) return "The exam date must be after today.";
  if (previewStudyDays(today, examDate, weekdays) < 2) return "There are fewer than 2 study days before the exam. Choose more study days or a later exam date.";
  const days = Math.round((new Date(`${examDate}T12:00:00`) - new Date(`${today}T12:00:00`)) / 86400000);
  if (days > 239) return "The exam is too far away for one plan. Plan the final 8 months.";
  return "";
}

export function canBuild(state, today = todayIso()) {
  const hours = Number(state.hoursPerDay);
  return confirmedTopics(state.syllabus, state.edits).length > 0 && !examProblem(state.examDate, today, state.weekdays) && hours >= 0.5 && hours <= 12 && state.weekdays.length > 0;
}

export function buildBody(state) {
  return {
    syllabusId: state.syllabus.syllabusId,
    course: state.course.trim(),
    courseCode: state.courseCode.trim() || undefined,
    examDate: state.examDate,
    hoursPerDay: Number(state.hoursPerDay),
    studyWeekdays: state.weekdays,
    topics: confirmedTopics(state.syllabus, state.edits).map((t) => ({ id: t.id, title: t.title, subtopics: t.subtopics })),
  };
}

/** One line about what was read, so the student knows how much of the material the topics come from. */
export function sourceSummary(source) {
  if (!source) return "";
  const pages = source.totalPages ? `${source.pagesRead ?? source.totalPages} of ${source.totalPages} pages, ` : "";
  return `${source.title}: ${pages}${Number(source.chars).toLocaleString("en-US")} characters read`;
}

/** A message the student can act on, from an API error. */
export function wizardError(error, fallback) {
  const text = String(error?.serverMessage || "");
  if (error?.status === 403) return "The full exam study plan is a Premium feature. The quick plan is free.";
  if (error?.status === 404) return text || "Your syllabus has expired. Read the material again to continue.";
  if (error?.status === 429) return "That was too fast. Wait a moment and try again.";
  if (error?.status === 502) return text || "The tutor could not do that right now. Nothing was saved. Try again in a moment.";
  if (error?.status === 400 && text) return text;
  // An unexpected status (500, 504 on a timeout) or no answer at all: say which, so it can be reported.
  if (error?.status) return `${fallback} (error ${error.status})`;
  return `${fallback} (no answer from the server; check your connection)`;
}
