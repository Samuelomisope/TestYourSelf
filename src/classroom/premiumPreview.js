// The "Meet your AI lecturer" card shown to Free students in Classroom 2.1. It is only a preview: it never blocks a turn,
// never appears during a check-in, and is remembered per device. Nothing here grants or removes any feature.
export const PREVIEW_KEY = "unilib.premiumPreview";
const DAY = 24 * 60 * 60 * 1000;
export const SHOW_EVERY_MS = 7 * DAY;
export const DISMISS_FOR_MS = 30 * DAY;

const empty = () => ({ completed: [], shownAt: 0, dismissedAt: 0 });

/** The saved state, or a clean one when it is missing or not what we wrote. */
export function readPreview(storage) {
  try {
    const v = JSON.parse(storage?.getItem(PREVIEW_KEY) ?? "null");
    if (!v || typeof v !== "object") return empty();
    return {
      completed: Array.isArray(v.completed) ? v.completed.filter((id) => typeof id === "string").slice(-20) : [],
      shownAt: Number.isFinite(v.shownAt) ? v.shownAt : 0,
      dismissedAt: Number.isFinite(v.dismissedAt) ? v.dismissedAt : 0,
    };
  } catch { return empty(); }
}

export function writePreview(storage, state) {
  try { storage?.setItem(PREVIEW_KEY, JSON.stringify(state)); } catch { /* storage blocked: the card just behaves as new next time */ }
}

/** Remembers that a lesson was finished (once per lesson). */
export function recordCompleted(state, sessionId) {
  if (!sessionId || state.completed.includes(sessionId)) return state;
  return { ...state, completed: [...state.completed, sessionId].slice(-20) };
}

/**
 * Free students only, after at least one finished lesson, at most once a week, and not for 30 days after a dismissal.
 * `premiumKnown` stops the card flashing at a Premium student while the plan is still loading.
 */
export function shouldShowPreview({ premium, premiumKnown, state, now = Date.now() }) {
  if (premium || !premiumKnown) return false;
  if (state.completed.length < 1) return false;
  if (state.dismissedAt && now - state.dismissedAt < DISMISS_FOR_MS) return false;
  if (state.shownAt && now - state.shownAt < SHOW_EVERY_MS) return false;
  return true;
}
