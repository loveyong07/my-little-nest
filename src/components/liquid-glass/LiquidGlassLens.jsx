import { useLiquidGlassCore } from "./loader.js";

export function LiquidGlassLens({ value, disabled = false, externalSwipe = false }) {
  const core = useLiquidGlassCore();
  if (!core || disabled) return null;
  const { GlassLens } = core;
  return <GlassLens value={value} disabled={disabled} externalSwipe={externalSwipe} />;
}
