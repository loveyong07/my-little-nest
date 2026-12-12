import { useEffect, useRef, useState } from "react";
import { GEO_LANGUAGE_STORAGE_KEY, VISITOR_LANGUAGE_ENDPOINT } from "../../shared/geo-language.mjs";
import zhLocale from "../constants/locales/zh.js";
import zhFantasy from "../constants/fantasy/zh.js";
import { DEFAULT_LANGUAGE, LANGUAGES, LANGUAGE_STORAGE_KEY, htmlLang } from "../constants/languages.js";

const VALID_LANGUAGES = new Set(LANGUAGES.map(({ code }) => code));
const localeCache = { zh: zhLocale };
const fantasyCache = { zh: zhFantasy };
const inflight = new Map();

const loaders = {
  ja: () => Promise.all([import("../constants/locales/ja.js"), import("../constants/fantasy/ja.js")]),
  en: () => Promise.all([import("../constants/locales/en.js"), import("../constants/fantasy/en.js")]),
};

export function detectBrowserLanguage(navigatorLike = typeof navigator === "undefined" ? null : navigator) {
  const candidates =
    Array.isArray(navigatorLike?.languages) && navigatorLike.languages.length
      ? navigatorLike.languages
      : navigatorLike?.language
        ? [navigatorLike.language]
        : [];
  for (const entry of candidates) {
    if (typeof entry !== "string") continue;
    const primary = entry.trim().toLowerCase().split(/[-_]/)[0];
    if (VALID_LANGUAGES.has(primary)) return primary;
  }
  return DEFAULT_LANGUAGE;
}

export function hasManualLanguagePreference() {
  try {
    return VALID_LANGUAGES.has(window.localStorage.getItem(LANGUAGE_STORAGE_KEY));
  } catch {
    return false;
  }
}

export function readGeoLanguage() {
  try {
    const cached = window.sessionStorage.getItem(GEO_LANGUAGE_STORAGE_KEY);
    if (VALID_LANGUAGES.has(cached)) return cached;
  } catch {
    /* Storage is optional. */
  }
  return null;
}

export function readStoredLanguage() {
  try {
    const saved = window.localStorage.getItem(LANGUAGE_STORAGE_KEY);
    if (VALID_LANGUAGES.has(saved)) return saved;
  } catch {
    /* Storage is optional. */
  }
  const geo = readGeoLanguage();
  if (geo) return geo;
  return detectBrowserLanguage(typeof window === "undefined" ? null : window.navigator);
}

export function isLanguageLoaded(code) {
  return Boolean(localeCache[code] && fantasyCache[code]);
}

export function preloadLanguage(code) {
  if (isLanguageLoaded(code)) return Promise.resolve();
  const load = loaders[code];
  if (!load) return Promise.resolve();
  if (!inflight.has(code)) {
    const pending = load()
      .then(([localeMod, fantasyMod]) => {
        localeCache[code] = localeMod.default;
        fantasyCache[code] = fantasyMod.default;
      })
      .finally(() => {
        inflight.delete(code);
      });
    inflight.set(code, pending);
  }
  return inflight.get(code);
}

export function useI18n() {
  const [state, setState] = useState(() => {
    const initial = readStoredLanguage();
    return {
      language: isLanguageLoaded(initial) ? initial : DEFAULT_LANGUAGE,
      requested: initial,
      source: "initial",
      failed: false,
    };
  });
  const manualRef = useRef(hasManualLanguagePreference());
  const { language, requested, source, failed } = state;

  useEffect(() => {
    document.documentElement.lang = htmlLang(language);
  }, [language]);

  useEffect(() => {
    if (language !== requested || failed || source === "initial") return;
    try {
      if (source === "manual") window.localStorage.setItem(LANGUAGE_STORAGE_KEY, language);
      else window.sessionStorage.setItem(GEO_LANGUAGE_STORAGE_KEY, language);
    } catch {
      /* Storage is optional. */
    }
  }, [language, requested, source, failed]);

  function requestLanguage(code, source) {
    setState((current) => ({
      language: isLanguageLoaded(code) ? code : current.language,
      requested: code,
      source,
      failed: false,
    }));
  }

  useEffect(() => {
    if (manualRef.current || readGeoLanguage() || typeof fetch !== "function") return undefined;
    let active = true;
    const controller = new AbortController();
    fetch(VISITOR_LANGUAGE_ENDPOINT, { cache: "no-store", signal: controller.signal })
      .then((response) => (response.ok ? response.json() : null))
      .then((data) => {
        if (!active || manualRef.current || data?.status !== "ok" || !VALID_LANGUAGES.has(data.language)) return;
        requestLanguage(data.language, "geo");
      })
      .catch(() => {});
    return () => {
      active = false;
      controller.abort();
    };
  }, []);

  useEffect(() => {
    if (language === requested) return undefined;
    let active = true;
    preloadLanguage(requested)
      .then(() => {
        if (active)
          setState((current) => (current.requested === requested ? { ...current, language: requested } : current));
      })
      .catch(() => {
        if (active)
          setState((current) =>
            current.requested === requested
              ? { ...current, requested: current.language, failed: true, source: "initial" }
              : current,
          );
      });
    return () => {
      active = false;
    };
  }, [language, requested]);

  useEffect(() => {
    if (!failed) return undefined;
    const timer = window.setTimeout(() => setState((current) => ({ ...current, failed: false })), 6000);
    return () => window.clearTimeout(timer);
  }, [failed]);

  function changeLanguage(code) {
    if (!VALID_LANGUAGES.has(code)) return;
    manualRef.current = true;
    requestLanguage(code, "manual");
  }

  const t = localeCache[language] ?? zhLocale;
  return {
    language,
    t,
    f: fantasyCache[language] ?? zhFantasy,
    languageNotice: failed ? t.languageFailed : language !== requested ? t.languageLoading : "",
    changeLanguage,
  };
}
