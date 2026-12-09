// Wording and small rules for the "Learning data" panel. What UniLib remembers about a student's check-in results, and the real delete.
// Plain, neutral language on purpose: scores are shown as numbers, never as labels about the student.

export const LEARNING_DATA_INTRO = "For Premium students, UniLib remembers how your check-ins go on each topic and lesson step. A Premium lesson can use this to teach at a pace that suits you, for example more worked examples or a faster start. It is only a guide, one low score never decides anything, and it is never shown to other students.";
export const LEARNING_DATA_FREE = "Free accounts are not recorded. If you upgrade, UniLib starts remembering from that point on.";
export const REMEMBER_NOTE = "Premium: UniLib remembers your check-in results to tailor your lessons. See or delete them in My learning.";

export const CLEAR_CONFIRM = {
  title: "Delete your learning data?",
  message: "This permanently deletes everything UniLib has remembered about your check-in results on each topic. Your lessons, notes and check-in history stay. Premium lessons will start from the beginning again. This cannot be undone.",
  confirmLabel: "Delete my learning data",
  danger: true,
};

/** "Rock Mechanics — Stress: 72% over 3 check-ins". Numbers only. */
export function describeRow(row) {
  const attempts = Number(row?.attempts) || 0;
  const score = Math.max(0, Math.min(100, Math.round(Number(row?.score) || 0)));
  return { label: String(row?.topicLabel || "A topic"), detail: `${score}% across ${attempts} check-in${attempts === 1 ? "" : "s"}` };
}

/** What the panel says above the list. */
export function summaryLine(count) {
  if (!count) return "Nothing is stored about you right now.";
  return `${count} topic${count === 1 ? "" : "s"} remembered.`;
}

export function clearedMessage(deleted) {
  return deleted > 0 ? `Deleted ${deleted} remembered topic${deleted === 1 ? "" : "s"}.` : "Nothing was stored, so there was nothing to delete.";
}

/** The server returns { items }; anything else counts as an empty list. */
export function readItems(response) {
  return Array.isArray(response?.items) ? response.items : [];
}
