// Pure helpers for the announcement banner, kept apart from React so they can be tested.

export const DISMISSED_KEY = "unilib.banner.dismissed";
const MAX_REMEMBERED = 30;

/** A link may stay inside the app ("/classroom") or be a plain https address. Anything else is refused. */
export function safeBannerLink(url) {
  if (typeof url !== "string") return null;
  const v = url.trim();
  if (/^\/(?!\/)\S*$/.test(v)) return { kind: "internal", href: v };
  try {
    const u = new URL(v);
    if (u.protocol === "https:" && !u.username && !u.password) return { kind: "external", href: u.href };
  } catch { /* not a URL */ }
  return null;
}

export function readDismissed(storage) {
  try {
    const raw = storage?.getItem(DISMISSED_KEY);
    const list = raw ? JSON.parse(raw) : [];
    return Array.isArray(list) ? list.filter((x) => typeof x === "string") : [];
  } catch {
    return [];
  }
}

export function rememberDismissed(storage, id) {
  const next = [id, ...readDismissed(storage).filter((x) => x !== id)].slice(0, MAX_REMEMBERED);
  try { storage?.setItem(DISMISSED_KEY, JSON.stringify(next)); } catch { /* private mode: it just shows again next visit */ }
  return next;
}

/** Shows the banner when it is well formed and this browser has not dismissed it. */
export function bannerToShow(banner, dismissed) {
  if (!banner || typeof banner !== "object") return null;
  if (typeof banner.id !== "string" || typeof banner.title !== "string" || typeof banner.message !== "string") return null;
  if (!banner.title.trim() || !banner.message.trim()) return null;
  if (dismissed.includes(banner.id)) return null;
  const link = banner.ctaLabel && banner.ctaUrl ? safeBannerLink(banner.ctaUrl) : null;
  return { id: banner.id, title: banner.title, message: banner.message, cta: link ? { label: banner.ctaLabel, ...link } : null };
}
