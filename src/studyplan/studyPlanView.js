// How the saved plan is read for display. Pure. Plans made by the simple generator have only { day, focus, tasks }; plans made by the
// full exam plan also carry type, date, minutes, activities, outcome and, on the first entry, planInfo. Both must display.

const TYPE_LABELS = { LEARN: "Learning day", PRACTICE: "Practice day", RECAP: "Weekly recap", FINAL: "Final exam preparation", REST: "Rest day", EXAM: "Exam day" };

export const dayTypeLabel = (type) => TYPE_LABELS[type] || null;

/** What to say for a day with no tasks. */
export function emptyDayText(entry) {
  if (entry?.type === "EXAM") return "Exam day. Eat, rest and go in calm. Good luck.";
  if (entry?.type === "REST") return "Rest day. No study is planned today. Rest helps you remember.";
  return "No specific tasks for this day.";
}

/** The plan-level information stored on the first entry by the full exam plan, or null for a simple plan. */
export function readPlanInfo(plan) {
  const entries = Array.isArray(plan?.entries) ? plan.entries : [];
  // Newer plans keep it in plan.meta; plans saved by the first release kept it on the first entry.
  const info = plan?.meta && typeof plan.meta === "object" ? plan.meta : entries[0]?.planInfo;
  return info && typeof info === "object" && info.version === 1 ? info : null;
}

/** Plain lines for the notice panel: what the student needs to know before trusting the plan. */
export function planNotices(info) {
  if (!info) return [];
  const list = [];
  for (const w of Array.isArray(info.warnings) ? info.warnings : []) list.push({ kind: "warning", text: String(w) });
  if (info.notCovered?.length) list.push({ kind: "warning", text: `Not covered: ${info.notCovered.map((t) => t.title).join("; ")}.` });
  for (const group of Array.isArray(info.combined) ? info.combined : []) list.push({ kind: "info", text: `Studied together: ${group.join("; ")}.` });
  return list;
}

/** Topic counts and study totals for the summary strip. */
export function planFacts(info) {
  if (!info?.summary) return [];
  const s = info.summary;
  return [
    { label: "Topics", value: info.topics?.length ?? 0 },
    { label: "Study days", value: s.studyDays },
    { label: "Learning", value: s.learnDays },
    { label: "Practice", value: s.practiceDays },
    { label: "Recaps", value: s.recapDays },
    { label: "Final prep", value: s.finalDays },
    { label: "Hours", value: s.totalHours },
  ];
}

/** The tasks of an entry with their minutes, for display. Simple plans have none, so only the text is returned. */
export function activityRows(entry) {
  const tasks = Array.isArray(entry?.tasks) ? entry.tasks : [];
  return tasks.map((text, i) => ({ text, minutes: Number.isFinite(entry?.activities?.[i]?.minutes) ? entry.activities[i].minutes : null }));
}

/** A note on a day whose tasks the AI could not write in detail. */
export const plainDayNote = (entry) => (entry?.aiWritten === false && entry?.tasks?.length ? "These instructions are plainer than usual: the AI could not write this day in detail. They come from your syllabus." : null);
