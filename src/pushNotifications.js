import { apiGet, apiPost, apiPatch } from "./api";

function toKey(base64) {
  const pad = "=".repeat((4 - (base64.length % 4)) % 4);
  const raw = atob((base64 + pad).replace(/-/g, "+").replace(/_/g, "/"));
  return Uint8Array.from(raw, (c) => c.charCodeAt(0));
}

export function pushSupported() {
  return typeof window !== "undefined" && "serviceWorker" in navigator && "PushManager" in window && "Notification" in window;
}

/** iPhones only allow web push once the app is added to the home screen. */
export function needsHomeScreenInstall() {
  const ios = /iphone|ipad|ipod/i.test(navigator.userAgent);
  const standalone = window.matchMedia?.("(display-mode: standalone)").matches || navigator.standalone === true;
  return ios && !standalone;
}

async function registration() {
  return navigator.serviceWorker.ready;
}

export async function currentSubscription() {
  if (!pushSupported()) return null;
  try { return await (await registration()).pushManager.getSubscription(); } catch { return null; }
}

/** Asks permission, subscribes this device and tells the server. Returns "on" | "denied" | "unavailable". */
export async function enablePush() {
  if (!pushSupported()) return "unavailable";
  const config = await apiGet("/push/config");
  if (!config?.enabled || !config.publicKey) return "unavailable";
  const permission = Notification.permission === "granted" ? "granted" : await Notification.requestPermission();
  if (permission !== "granted") return "denied";
  const reg = await registration();
  let sub = await reg.pushManager.getSubscription();
  if (!sub) sub = await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: toKey(config.publicKey) });
  await apiPost("/push/subscribe", sub.toJSON());
  return "on";
}

export async function disablePush() {
  const sub = await currentSubscription();
  if (!sub) return;
  const endpoint = sub.endpoint;
  await sub.unsubscribe().catch(() => {});
  await apiPost("/push/unsubscribe", { endpoint }).catch(() => {});
}

export const getPushPrefs = () => apiGet("/push/prefs");
export const setPushPrefs = (patch) => apiPatch("/push/prefs", patch);
export const sendTestPush = () => apiPost("/push/test", {});
