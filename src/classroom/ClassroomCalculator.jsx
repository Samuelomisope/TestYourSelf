import { useState } from "react";
import { createPortal } from "react-dom";
import { Calculator } from "lucide-react";
import ScientificCalculator from "../calculator/ScientificCalculator";

// A calculator button for the lesson screen, so a student can work out a number without leaving the lecture.
// It is drawn on the page body so it sits above the app header whatever wraps the button.
// The lecture keeps its place (and any voice keeps playing) while the calculator is open.
export default function ClassroomCalculator({ className = "" }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button type="button" onClick={() => setOpen(true)} aria-label="Open calculator" title="Calculator"
        className={`inline-flex min-h-10 items-center gap-1.5 rounded-lg border border-ink/20 px-3 text-xs font-bold transition hover:bg-ink/10 focus-visible:outline-2 focus-visible:outline-violet-400 ${className}`}>
        <Calculator aria-hidden="true" className="h-4 w-4" /> <span className="hidden sm:inline">Calculator</span>
      </button>
      {open && createPortal(<ScientificCalculator onClose={() => setOpen(false)} />, document.body)}
    </>
  );
}
