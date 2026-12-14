// The exam countdown on the home page. Pure: given the active plan, say what to show.
import { daysToExam } from "../library/continueView.js";

/** What the countdown card shows, or null when the plan has no exam date. `tone` drives the colour: more urgent as the exam nears. */
export function countdownView(plan, now = new Date()) {
  const days = daysToExam(plan?.examDate, now);
  if (days == null) return null;
  const subject = String(plan?.subject || "your exam");
  if (days < 0) return { days, big: "Done", label: `${subject}: the exam date has passed`, tone: "passed", detail: "Make a new plan for your next exam." };
  if (days === 0) return { days, big: "Today", label: `${subject}: exam day`, tone: "today", detail: "Stay calm. Light revision only, then go and do your best." };
  const tone = days <= 3 ? "urgent" : days <= 14 ? "soon" : "calm";
  const weeks = Math.floor(days / 7);
  const detail = days >= 14 ? `About ${weeks} weeks to go.` : days === 1 ? "Tomorrow. Revise lightly and rest." : `${days} days left. Keep to your plan.`;
  return { days, big: String(days), label: `${days === 1 ? "day" : "days"} to ${subject}`, tone, detail };
}
