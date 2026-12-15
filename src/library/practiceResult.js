// What is sent to the server when a practice session ends. Pure. Only questions the server tagged with a plan topic are counted per topic;
// untagged questions still count in the total.

/** Per-topic tallies from the scored rows and the tagged questions. */
export function topicTallies(questions, rows) {
  const by = new Map();
  (Array.isArray(questions) ? questions : []).forEach((q, i) => {
    if (typeof q?.topicId !== "string" || !q.topicId) return;
    const row = by.get(q.topicId) || { topicId: q.topicId, correct: 0, asked: 0 };
    row.asked += 1;
    if (rows?.[i]?.ok) row.correct += 1;
    by.set(q.topicId, row);
  });
  return [...by.values()];
}

/** The request body, or null when there is nothing valid to save. */
export function resultBody({ paperId, planId, result, questions }) {
  if (!paperId || !result || !(result.total >= 1) || result.total > 50) return null;
  const body = { materialId: paperId, score: result.correct, total: result.total };
  if (planId) {
    body.planId = planId;
    const topics = topicTallies(questions, result.rows);
    if (topics.length) body.topics = topics;
  }
  return body;
}
