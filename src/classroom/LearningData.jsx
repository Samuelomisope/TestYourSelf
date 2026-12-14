import { useCallback, useEffect, useRef, useState } from "react";
import { Trash2 } from "lucide-react";
import { apiDelete, apiGet } from "../api";
import { useConfirm, useToast } from "../ui/feedbackContext.js";
import { describeError } from "./classroomUtils";
import { CLEAR_CONFIRM, LEARNING_DATA_FREE, LEARNING_DATA_INTRO, clearedMessage, describeRow, readItems, summaryLine } from "./learningData";

// What UniLib remembers about the student's check-in results, with a real delete (DELETE /classroom/mastery removes the rows on the server).
export default function LearningData() {
  const confirm = useConfirm();
  const toast = useToast();
  const alive = useRef(true);
  const [items, setItems] = useState(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    try {
      const response = await apiGet("/classroom/mastery");
      if (alive.current) { setItems(readItems(response)); setError(""); }
    } catch (err) {
      if (alive.current) setError(describeError(err, "Your learning data could not be loaded. Try again."));
    }
  }, []);

  useEffect(() => {
    alive.current = true;
    const timer = window.setTimeout(load, 0);
    return () => { alive.current = false; window.clearTimeout(timer); };
  }, [load]);

  const clear = async () => {
    if (!items?.length) { toast.info(clearedMessage(0)); return; } // nothing stored: say so instead of a button that does nothing
    if (!(await confirm(CLEAR_CONFIRM))) return;
    setBusy(true);
    try {
      const result = await apiDelete("/classroom/mastery");
      toast.success(clearedMessage(Number(result?.deleted) || 0));
      await load(); // read it back from the server, so the screen shows what is really stored
    } catch (err) {
      toast.error(describeError(err, "Your learning data could not be deleted. Try again."));
    } finally {
      if (alive.current) setBusy(false);
    }
  };

  return (
    <section aria-labelledby="learning-data-heading" className="mt-10 rounded-2xl border border-ink/10 bg-bg-elevated p-5">
      <h2 id="learning-data-heading" className="text-lg font-black">Learning data</h2>
      <p className="mt-2 max-w-2xl text-sm text-ink/65">{LEARNING_DATA_INTRO}</p>
      <p className="mt-2 max-w-2xl text-sm text-ink/65">{LEARNING_DATA_FREE}</p>
      {error && <p role="alert" className="mt-3 rounded-xl border border-red-500/20 bg-red-500/10 px-3 py-2 text-sm text-red-600 dark:text-red-400">{error} <button type="button" onClick={load} className="font-semibold underline">Try again</button></p>}
      {items && (
        <>
          <p role="status" className="mt-4 text-sm font-semibold">{summaryLine(items.length)}</p>
          {items.length > 0 && (
            <ul className="mt-2 divide-y divide-ink/10 text-sm">
              {items.map((row, i) => {
                const { label, detail } = describeRow(row);
                return <li key={`${label}-${i}`} className="flex flex-wrap justify-between gap-x-4 gap-y-1 py-2"><span className="min-w-0 font-medium">{label}</span><span className="text-ink/60">{detail}</span></li>;
              })}
            </ul>
          )}
          <button type="button" onClick={clear} disabled={busy}
            className="mt-4 inline-flex min-h-11 items-center gap-2 rounded-xl border border-red-500/30 px-4 py-2 text-sm font-semibold text-red-600 transition hover:bg-red-500/10 focus-visible:outline-2 focus-visible:outline-red-500 disabled:opacity-50 dark:text-red-400">
            <Trash2 aria-hidden className="h-4 w-4" /> {busy ? "Deleting…" : "Delete my learning data"}
          </button>
          {items.length === 0 && <p className="mt-2 text-xs text-ink/55">There is nothing to delete right now.</p>}
        </>
      )}
    </section>
  );
}
