// Display rules for the full exam plan's progress and links. Pure: the server computes the numbers, this decides what to say.
// A link is only offered when the thing it opens exists. Nothing is shown that the server did not confirm.

const STATUS = { DONE: "Done", IN_PROGRESS: "Started", NOT_STARTED: "Not started" };
export const topicStatusLabel = (status) => STATUS[status] || STATUS.NOT_STARTED;

/** Headline numbers for the dashboard strip. */
export function progressFacts(p) {
  if (!p?.days) return [];
  const facts = [
    { label: "Done", value: `${p.overall?.percent ?? 0}%` },
    { label: "Days finished", value: `${p.days.completedDays} of ${p.days.studyDays}` },
    { label: "Days left", value: p.days.remainingDays },
  ];
  if (p.days.missedDays > 0) facts.push({ label: "Missed", value: p.days.missedDays });
  if (p.topicTotals) facts.push({ label: "Topics done", value: `${p.topicTotals.done} of ${(p.topics || []).length}` });
  return facts;
}

/** One honest sentence about where the student stands, or null when there is nothing to say. */
export function progressMessage(p) {
  if (!p?.days) return null;
  const behind = (p.behindTopicIds || []).length;
  if (behind > 0) return `You are behind on ${behind} topic${behind === 1 ? "" : "s"}. Finish ${behind === 1 ? "it" : "them"} first; they are marked below.`;
  if (p.days.missedDays > 0) return `You missed ${p.days.missedDays} day${p.days.missedDays === 1 ? "" : "s"}. Their tasks are still open.`;
  if (p.days.completedDays > 0) return "You are on track.";
  return null;
}

/** Topics ordered so the ones that need attention come first: behind, then started, then not started, then done. */
export function sortedTopics(p) {
  const rank = (t) => (t.behind ? 0 : t.status === "IN_PROGRESS" ? 1 : t.status === "NOT_STARTED" ? 2 : 3);
  return [...(Array.isArray(p?.topics) ? p.topics : [])].sort((a, b) => rank(a) - rank(b));
}

/** Study links from the resources the server found. Each has a to/state for the router, or a reason it is missing. */
export function resourceLinks(r, planId) {
  if (!r) return [];
  const out = [];
  if (r.material) out.push({ key: "material", label: "Open your material", to: `/study-material?open=${encodeURIComponent(r.material.id)}`, available: true });
  if (r.pastQuestions?.course) {
    out.push(r.pastQuestions.available
      ? { key: "practice", label: `Practise ${r.pastQuestions.course} past questions (${r.pastQuestions.count})`, to: "/practice", state: { filter: r.pastQuestions.course, ...(planId ? { planId } : {}) }, available: true }
      : { key: "practice", label: "Past questions", available: false, note: `No ${r.pastQuestions.course} past questions on UniLib yet.` });
  }
  if (r.flashcards?.available) out.push({ key: "flashcards", label: `Review flashcards (${r.flashcards.count})`, to: "/flashcards", available: true });
  else if (r.material) out.push({ key: "flashcards", label: "Flashcards", available: false, note: "No flashcards made from this material yet." });
  return out;
}

/** What to send to the Classroom to start a lesson on a topic. Null when the plan has no library material to teach from. */
export function classroomRequest(topic, resources) {
  const materialId = resources?.material?.id;
  if (!topic?.title || !materialId) return null;
  return { materialId, session: { topic: String(topic.title).slice(0, 160), title: String(topic.title).slice(0, 160), sourceMode: "LIBRARY" } };
}

/** Whether to offer a catch-up: something is behind or days were missed. */
export const needsCatchUp = (p) => Boolean(p && ((p.behindTopicIds || []).length > 0 || (p.days?.missedDays || 0) > 0));

/** Weak topics as one honest line, or null. */
export function weakMessage(p) {
  const weak = Array.isArray(p?.weakTopics) ? p.weakTopics : [];
  if (!weak.length) return null;
  return `Your scores in lesson check-ins and practice were low on: ${weak.map((w) => `${w.title} (${w.percent}%)`).join("; ")}. Go over ${weak.length === 1 ? "it" : "them"} again.`;
}

/** What the catch-up preview says, in plain lines. */
export function catchUpLines(preview) {
  if (!preview || preview.applied) return [];
  const lines = [];
  const days = Array.isArray(preview.days) ? preview.days : [];
  const study = days.filter((d) => d.topics?.length && (d.type === "LEARN" || d.type === "PRACTICE")).length;
  lines.push(`${preview.topics?.length ?? 0} topic${preview.topics?.length === 1 ? "" : "s"} left to cover over ${days.length} day${days.length === 1 ? "" : "s"} (${study} learning and practice day${study === 1 ? "" : "s"}).`);
  if (preview.notCovered?.length) lines.push(`There is not enough time for: ${preview.notCovered.join("; ")}.`);
  for (const w of preview.warnings || []) lines.push(String(w));
  if (preview.note) lines.push(preview.note);
  return lines;
}
