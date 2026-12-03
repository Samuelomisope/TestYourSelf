import { useEffect, useState } from "react";

const DISMISS_KEY = "install:dismissedAt";
const SNOOZE_MS = 14 * 24 * 60 * 60 * 1000;

function isStandalone() {
  try {
    return window.matchMedia("(display-mode: standalone)").matches || window.navigator.standalone === true;
  } catch {
    return false;
  }
}

function isIosSafari() {
  const ua = window.navigator.userAgent || "";
  const ios = /iPhone|iPad|iPod/.test(ua) || (ua.includes("Macintosh") && navigator.maxTouchPoints > 1);
  const safari = /Safari/.test(ua) && !/CriOS|FxiOS|EdgiOS|OPiOS/.test(ua);
  return ios && safari;
}

function snoozed() {
  try {
    const at = Number(localStorage.getItem(DISMISS_KEY) || 0);
    return at && Date.now() - at < SNOOZE_MS;
  } catch {
    return false;
  }
}

// Offers to install UniLib on the home screen: a real Install button on Android and desktop Chrome,
// and the Share > Add to Home Screen steps on iPhone and iPad (Safari has no install button to call).
export default function InstallPrompt() {
  const [installEvent, setInstallEvent] = useState(null);
  const [hidden, setHidden] = useState(() => isStandalone() || snoozed());
  const [ios] = useState(() => isIosSafari());

  useEffect(() => {
    const onPrompt = (e) => {
      e.preventDefault();
      setInstallEvent(e);
    };
    const onInstalled = () => setHidden(true);
    window.addEventListener("beforeinstallprompt", onPrompt);
    window.addEventListener("appinstalled", onInstalled);
    return () => {
      window.removeEventListener("beforeinstallprompt", onPrompt);
      window.removeEventListener("appinstalled", onInstalled);
    };
  }, []);

  if (hidden || (!installEvent && !ios)) return null;

  const dismiss = () => {
    try {
      localStorage.setItem(DISMISS_KEY, String(Date.now()));
    } catch {
      /* the banner simply shows again next visit */
    }
    setHidden(true);
  };

  const install = async () => {
    if (!installEvent) return;
    installEvent.prompt();
    try {
      await installEvent.userChoice;
    } catch {
      /* ignore */
    }
    setInstallEvent(null);
  };

  return (
    <div className="mb-6 flex items-start gap-3 rounded-2xl border border-violet-500/30 bg-violet-500/10 p-4" role="region" aria-label="Install UniLib">
      <img src="/icon-192.png" alt="" className="h-11 w-11 shrink-0 rounded-xl" />
      <div className="min-w-0 flex-1">
        <p className="text-sm font-semibold text-ink">Install UniLib on your phone</p>
        {ios && !installEvent ? (
          <p className="mt-1 text-sm text-ink/60">
            Tap the <strong>Share</strong> button in Safari, then choose <strong>Add to Home Screen</strong>. UniLib opens like an app, with no app store needed.
          </p>
        ) : (
          <p className="mt-1 text-sm text-ink/60">Open it from your home screen like an app. Free, and no app store needed.</p>
        )}
        <div className="mt-3 flex gap-2">
          {installEvent && (
            <button type="button" onClick={install} className="rounded-xl bg-violet-600 px-4 py-2 text-sm font-semibold text-white hover:bg-violet-500 transition">
              Install
            </button>
          )}
          <button type="button" onClick={dismiss} className="rounded-xl border border-ink/10 px-4 py-2 text-sm text-ink/60 hover:text-ink transition">
            Not now
          </button>
        </div>
      </div>
    </div>
  );
}
