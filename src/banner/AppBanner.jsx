import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { X } from "lucide-react";
import { apiGet } from "../api";
import { useAuth } from "../useAuth";
import { bannerToShow, readDismissed, rememberDismissed } from "./bannerLogic";

const storage = () => { try { return window.localStorage; } catch { return null; } };

// One request per visit is enough; later pages reuse it. A failure just means no banner.
let cache = null;
function loadBanner() {
  if (!cache || Date.now() - cache.at > 5 * 60_000) {
    cache = { at: Date.now(), promise: apiGet("/banners/active").catch(() => null) };
  }
  return cache.promise;
}

export default function AppBanner() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [banner, setBanner] = useState(null);
  const [dismissed, setDismissed] = useState(() => readDismissed(storage()));
  const active = Boolean(user) && !user.offlineMode;

  useEffect(() => {
    if (!active) return undefined;
    let cancelled = false;
    loadBanner().then((b) => { if (!cancelled) setBanner(b); });
    return () => { cancelled = true; };
  }, [active]);

  const shown = active ? bannerToShow(banner, dismissed) : null;
  if (!shown) return null;

  const close = () => setDismissed(rememberDismissed(storage(), shown.id));
  const cta = shown.cta;

  return (
    <section aria-label="Announcement" className="fixed inset-x-3 top-3 z-[60] mx-auto flex max-w-xl items-start gap-3 rounded-2xl border border-violet-500/40 bg-bg p-4 shadow-2xl shadow-black/30">
      <div className="min-w-0 flex-1">
        <p className="text-sm font-bold text-ink">{shown.title}</p>
        <p className="mt-0.5 text-sm text-ink/70">{shown.message}</p>
        {cta && (cta.kind === "external" ? (
          <a href={cta.href} target="_blank" rel="noopener noreferrer" onClick={close} className="btn-primary mt-3 inline-flex min-h-[44px] items-center rounded-full px-5 text-sm font-semibold text-white">{cta.label}</a>
        ) : (
          <button type="button" onClick={() => { close(); navigate(cta.href); }} className="btn-primary mt-3 inline-flex min-h-[44px] items-center rounded-full px-5 text-sm font-semibold text-white">{cta.label}</button>
        ))}
      </div>
      <button type="button" aria-label="Dismiss announcement" onClick={close} className="-m-2 flex h-11 w-11 flex-none items-center justify-center rounded-full text-ink/50 hover:text-ink">
        <X size={18} aria-hidden="true" />
      </button>
    </section>
  );
}
