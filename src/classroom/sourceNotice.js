// A lesson made from general knowledge ignores the materials added to it. Before the plan is prepared the server switches the lesson to the
// student's notes when a document is ready; once a plan exists it is left alone, so the student needs to know why their notes are not used.
export function ignoresMaterials({ sourceMode, hasPlan, documents }) {
  if (sourceMode !== "GENERAL" || !hasPlan) return false;
  return (Array.isArray(documents) ? documents : []).some((d) => d && d.status === "READY");
}

export const IGNORED_MATERIALS_MESSAGE =
  "This lesson was made from general knowledge, so the tutor is not using these materials. Start a new lesson and choose “My notes” to learn from them.";
