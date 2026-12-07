import { useEffect, useSyncExternalStore } from "react";

let coreModule = null;
let loadPromise = null;
const listeners = new Set();

function notify() {
  for (const listener of listeners) listener();
}

export function isLiquidGlassSupported() {
  if (typeof window === "undefined" || typeof document === "undefined") return false;
  if (typeof navigator !== "undefined" && /jsdom/i.test(navigator.userAgent)) return false;
  if (typeof window.matchMedia === "function" && window.matchMedia("(forced-colors: active)").matches) return false;
  try {
    const canvas = document.createElement("canvas");
    const gl = canvas.getContext("webgl2", { failIfMajorPerformanceCaveat: true }) || canvas.getContext("webgl2");
    return Boolean(gl);
  } catch {
    return false;
  }
}

export function preloadLiquidGlass() {
  if (coreModule || loadPromise) return loadPromise;
  if (!isLiquidGlassSupported()) {
    if (typeof document !== "undefined") {
      document.documentElement.dataset.liquidGlass = "fallback";
    }
    return null;
  }
  loadPromise = import("../../liquid-glass/core/bundle")
    .then((mod) => {
      coreModule = mod;
      if (typeof document !== "undefined") {
        document.documentElement.dataset.liquidGlass = "ready";
      }
      notify();
      return mod;
    })
    .catch(() => {
      if (typeof document !== "undefined") {
        document.documentElement.dataset.liquidGlass = "fallback";
      }
      loadPromise = null;
      return null;
    });
  return loadPromise;
}

function subscribe(listener) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

function getSnapshot() {
  return coreModule;
}

export function useLiquidGlassCore() {
  const core = useSyncExternalStore(subscribe, getSnapshot, () => null);
  useEffect(() => {
    if (core || loadPromise) return undefined;
    if (!isLiquidGlassSupported()) {
      if (typeof document !== "undefined") {
        document.documentElement.dataset.liquidGlass = "fallback";
      }
      return undefined;
    }
    let cancelled = false;
    const frame = window.requestAnimationFrame(() => {
      if (!cancelled) preloadLiquidGlass();
    });
    return () => {
      cancelled = true;
      window.cancelAnimationFrame(frame);
    };
  }, [core]);
  return core;
}
