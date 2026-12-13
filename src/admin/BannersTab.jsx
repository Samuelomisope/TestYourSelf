import { useCallback, useEffect, useState } from "react";
import { apiFetch, apiGet } from "../api";

const inputCls = "w-full rounded-xl border border-ink/10 bg-black/30 px-4 py-2.5 text-sm text-ink placeholder:text-ink/30 focus:outline-none focus:border-violet-500/50";
const AUDIENCES = [
  { value: "ALL", label: "Everyone" },
  { value: "PREMIUM", label: "Premium students only" },
  { value: "FREE", label: "Free students only" },
];
const empty = { title: "", message: "", ctaLabel: "", ctaUrl: "", audience: "ALL", startsAt: "", endsAt: "" };

// The browser's datetime-local value is the admin's own time; the server stores the exact moment.
const toIso = (v) => (v ? new Date(v).toISOString() : undefined);
const when = (v) => (v ? new Date(v).toLocaleString("en-NG", { dateStyle: "medium", timeStyle: "short" }) : "");

function state(b) {
  const now = Date.now();
  if (!b.active) return { label: "Off", cls: "text-ink/60 border-ink/20" };
  if (new Date(b.startsAt).getTime() > now) return { label: "Scheduled", cls: "text-amber-400 border-amber-500/30" };
  if (b.endsAt && new Date(b.endsAt).getTime() <= now) return { label: "Ended", cls: "text-ink/60 border-ink/20" };
  return { label: "Live", cls: "text-emerald-400 border-emerald-500/30" };
}

export default function BannersTab() {
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [form, setForm] = useState(empty);
  const [status, setStatus] = useState(null);
  const [saving, setSaving] = useState(false);
  const set = (key) => (e) => setForm((f) => ({ ...f, [key]: e.target.value }));

  const load = useCallback(async () => {
    try { setItems(await apiGet("/banners")); } catch { setStatus({ ok: false, text: "Could not load banners." }); }
    setLoading(false);
  }, []);
  useEffect(() => {
    let live = true;
    apiGet("/banners")
      .then((d) => { if (live) setItems(d); })
      .catch(() => { if (live) setStatus({ ok: false, text: "Could not load banners." }); })
      .finally(() => { if (live) setLoading(false); });
    return () => { live = false; };
  }, []);

  const create = async () => {
    setSaving(true); setStatus(null);
    try {
      const body = { title: form.title, message: form.message, audience: form.audience, startsAt: toIso(form.startsAt), endsAt: toIso(form.endsAt) };
      if (form.ctaLabel.trim() || form.ctaUrl.trim()) { body.ctaLabel = form.ctaLabel; body.ctaUrl = form.ctaUrl; }
      await apiFetch("/banners", { method: "POST", body: JSON.stringify(body) });
      setForm(empty); setStatus({ ok: true, text: "Banner saved. Students see it the next time they open the app." });
      await load();
    } catch (err) {
      setStatus({ ok: false, text: err.serverMessage || "Could not save the banner." });
    }
    setSaving(false);
  };

  const toggle = async (b) => {
    try { await apiFetch(`/banners/${b.id}`, { method: "PATCH", body: JSON.stringify({ active: !b.active }) }); await load(); }
    catch { setStatus({ ok: false, text: "Could not change the banner." }); }
  };
  const remove = async (b) => {
    if (!window.confirm(`Delete the banner "${b.title}"? This cannot be undone.`)) return;
    try { await apiFetch(`/banners/${b.id}`, { method: "DELETE" }); await load(); }
    catch { setStatus({ ok: false, text: "Could not delete the banner." }); }
  };

  return (
    <div className="space-y-6">
      <div className="space-y-4 rounded-2xl border border-ink/10 bg-white/[0.03] p-5">
        <p className="text-xs font-semibold uppercase tracking-wider text-ink/50">New banner</p>
        <p className="text-sm text-ink/60">A banner appears at the top of the app for signed-in students until they dismiss it. Only one is shown at a time: the newest live one.</p>
        <div>
          <label htmlFor="bn-title" className="mb-1.5 block text-xs text-ink/60">Title (up to 120 characters)</label>
          <input id="bn-title" className={inputCls} maxLength={120} value={form.title} onChange={set("title")} placeholder="e.g. New: calculator in AI Classroom" />
        </div>
        <div>
          <label htmlFor="bn-message" className="mb-1.5 block text-xs text-ink/60">Message (up to 400 characters)</label>
          <textarea id="bn-message" className={`${inputCls} resize-none`} rows={3} maxLength={400} value={form.message} onChange={set("message")} placeholder="One or two short sentences." />
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label htmlFor="bn-label" className="mb-1.5 block text-xs text-ink/60">Button label (optional)</label>
            <input id="bn-label" className={inputCls} maxLength={40} value={form.ctaLabel} onChange={set("ctaLabel")} placeholder="Try it now" />
          </div>
          <div>
            <label htmlFor="bn-url" className="mb-1.5 block text-xs text-ink/60">Button link (starts with / or https://)</label>
            <input id="bn-url" className={inputCls} maxLength={300} value={form.ctaUrl} onChange={set("ctaUrl")} placeholder="/classroom" />
          </div>
          <div>
            <label htmlFor="bn-aud" className="mb-1.5 block text-xs text-ink/60">Who sees it</label>
            <select id="bn-aud" className={inputCls} value={form.audience} onChange={set("audience")}>
              {AUDIENCES.map((a) => <option key={a.value} value={a.value}>{a.label}</option>)}
            </select>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label htmlFor="bn-start" className="mb-1.5 block text-xs text-ink/60">Starts (optional)</label>
              <input id="bn-start" type="datetime-local" className={inputCls} value={form.startsAt} onChange={set("startsAt")} />
            </div>
            <div>
              <label htmlFor="bn-end" className="mb-1.5 block text-xs text-ink/60">Ends (optional)</label>
              <input id="bn-end" type="datetime-local" className={inputCls} value={form.endsAt} onChange={set("endsAt")} />
            </div>
          </div>
        </div>
        {status && (
          <div role="status" className={`rounded-xl border px-4 py-2.5 text-sm ${status.ok ? "border-emerald-500/20 bg-emerald-500/10 text-emerald-400" : "border-pink-500/20 bg-pink-500/10 text-pink-400"}`}>{status.text}</div>
        )}
        <button type="button" onClick={create} disabled={saving || !form.title.trim() || !form.message.trim()} className="btn-primary min-h-[44px] rounded-full px-6 text-sm font-semibold text-white disabled:opacity-50">
          {saving ? "Saving…" : "Publish banner"}
        </button>
      </div>

      <div className="rounded-2xl border border-ink/10 bg-white/[0.03] p-5">
        <p className="mb-3 text-xs font-semibold uppercase tracking-wider text-ink/50">Banners</p>
        {loading ? <p className="text-sm text-ink/60">Loading…</p> : !items.length ? <p className="text-sm text-ink/60">No banners yet.</p> : (
          <ul className="space-y-3">
            {items.map((b) => {
              const s = state(b);
              return (
                <li key={b.id} className="rounded-xl border border-ink/10 p-4">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className={`rounded-full border px-2.5 py-0.5 text-xs font-medium ${s.cls}`}>{s.label}</span>
                    <span className="text-xs text-ink/60">{AUDIENCES.find((a) => a.value === b.audience)?.label}</span>
                    <span className="text-xs text-ink/60">From {when(b.startsAt)}{b.endsAt ? `, until ${when(b.endsAt)}` : ""}</span>
                  </div>
                  <p className="mt-2 text-sm font-semibold text-ink">{b.title}</p>
                  <p className="text-sm text-ink/70">{b.message}</p>
                  {b.ctaLabel && <p className="mt-1 text-xs text-ink/60">Button: {b.ctaLabel} → {b.ctaUrl}</p>}
                  <div className="mt-3 flex gap-2">
                    <button type="button" onClick={() => toggle(b)} className="min-h-[44px] rounded-full border border-ink/15 px-4 text-sm text-ink/80 hover:border-violet-500/40">{b.active ? "Turn off" : "Turn on"}</button>
                    <button type="button" onClick={() => remove(b)} className="min-h-[44px] rounded-full border border-pink-500/30 px-4 text-sm text-pink-400 hover:bg-pink-500/10">Delete</button>
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </div>
    </div>
  );
}
