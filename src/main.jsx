import ReactDom from 'react-dom/client'
import React from 'react';
import './index.css'
import App from './App.jsx'
import { AuthProvider } from './AuthProvider.jsx';
import { DarkModeProvider } from './DarkModeContext.jsx';

ReactDom.createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    <AuthProvider>
      <DarkModeProvider>
        <App />
      </DarkModeProvider>
    </AuthProvider>
  </React.StrictMode>,
)


// Keeps UniLib installable and shows an offline page. Skipped in development so it never serves stale code.
if (import.meta.env.PROD && "serviceWorker" in navigator) {
  window.addEventListener("load", () => {
    navigator.serviceWorker
      .register("/sw.js")
      .then(() => navigator.serviceWorker.ready)
      .then((reg) => {
        // Give the worker the list of app files already loaded, so the app can open offline after one visit.
        setTimeout(() => {
          const urls = performance
            .getEntriesByType("resource")
            .map((e) => e.name)
            .filter((n) => n.startsWith(location.origin) && n.includes("/assets/"));
          reg.active && reg.active.postMessage({ type: "CACHE_URLS", urls });
        }, 3000);
      })
      .catch(() => {});
  });
}
