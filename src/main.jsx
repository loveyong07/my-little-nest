import React from "react";
import { createRoot } from "react-dom/client";
import { ContactDraftProvider } from "./components/ContactDrafts.jsx";
import { App } from "./App.jsx";
import { htmlLang } from "./constants/languages.js";
import { isLanguageLoaded, preloadLanguage, readStoredLanguage } from "./hooks/useI18n.js";
import "./styles.css";

const root = createRoot(document.getElementById("root"));
const initialLanguage = readStoredLanguage();
document.documentElement.lang = htmlLang(initialLanguage);
if (!isLanguageLoaded(initialLanguage)) {
  // Give a fast language chunk the first paint. On slow connections the app
  // becomes usable in the bundled language while useI18n finishes the request.
  root.render(
    <div className="language-startup" role="status">
      {initialLanguage === "ja" ? "読み込み中…" : "Loading…"}
    </div>,
  );
  let timer;
  const fallback = new Promise((resolve) => {
    timer = window.setTimeout(resolve, 1200);
  });
  await Promise.race([preloadLanguage(initialLanguage).catch(() => {}), fallback]);
  window.clearTimeout(timer);
}

root.render(
  <React.StrictMode>
    <ContactDraftProvider>
      <App />
    </ContactDraftProvider>
  </React.StrictMode>,
);
