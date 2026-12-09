import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { X } from "lucide-react";
import { browserStorage } from "./voicePrefs";
import { readPreview, recordCompleted, shouldShowPreview, writePreview } from "./premiumPreview";

// Decided once per visit, from what is saved on this device, when the card first mounts.
function PreviewCard({ premium }) {
  const [visible, setVisible] = useState(() => shouldShowPreview({ premium, premiumKnown: true, state: readPreview(browserStorage()) }));
  useEffect(() => {
    if (!visible) return;
    const storage = browserStorage();
    writePreview(storage, { ...readPreview(storage), shownAt: Date.now() });
  }, [visible]);
  if (!visible) return null;
  const dismiss = () => {
    const storage = browserStorage();
    writePreview(storage, { ...readPreview(storage), dismissedAt: Date.now() });
    setVisible(false);
  };
  return (
    <aside aria-label="Premium preview" className="relative rounded-2xl border border-violet-400/30 bg-violet-500/10 p-2.5 text-ink">
      <button type="button" onClick={dismiss} aria-label="Dismiss the Premium preview" className="absolute right-0 top-0 inline-flex h-11 w-11 items-center justify-center rounded-full text-ink/70 hover:bg-violet-500/20">
        <X size={16} aria-hidden="true" />
      </button>
      <div className="flex gap-2.5 pr-9">
        <img src="/premium/lecturer-preview.webp" alt="" width="40" height="61" loading="lazy" className="h-[61px] w-10 shrink-0 rounded-md object-cover object-top" />
        <div className="min-w-0">
          <p className="text-[11px] font-bold uppercase tracking-wider text-violet-300">Premium preview</p>
          <h3 className="text-sm font-extrabold leading-tight">Meet your AI lecturer</h3>
          <p className="mt-0.5 text-xs text-ink/75">A realistic 3D lecturer, a natural voice and higher daily limits.</p>
          <Link to="/premium" className="inline-flex min-h-[44px] items-center text-xs font-bold text-violet-300 underline underline-offset-2">See what Premium includes</Link>
        </div>
      </div>
    </aside>
  );
}

/**
 * A small preview of Premium for Free students (Classroom 2.1). It sits under the lecturer, can be dismissed, and never
 * covers the lesson, a check-in or the input. It only links to the Premium page; nothing here is a purchase.
 */
export default function PremiumPreview({ premium, premiumKnown, sessionId, lessonDone }) {
  // A finished lesson makes the card eligible on a later visit.
  useEffect(() => {
    if (!lessonDone || !sessionId) return;
    const storage = browserStorage();
    const state = readPreview(storage);
    const next = recordCompleted(state, sessionId);
    if (next !== state) writePreview(storage, next);
  }, [lessonDone, sessionId]);
  // premiumKnown stops the card flashing at a Premium student while the plan is still loading.
  return premiumKnown && !premium ? <PreviewCard premium={premium} /> : null;
}
