import type { GlassOptics } from "./glass-layer";

export { getGlassEngine, setGlassTempo, stepSpring, type GlassTempo, type Spring } from "./engine";
export {
  GlassLayer,
  GlassStyles,
  type GlassDroplet,
  type GlassLayerProps,
  type GlassMaterial,
  type GlassOptics,
} from "./glass-layer";
export { GlassLens, type GlassLensProps } from "./glass-lens";
export { GlassPopupAnchor, GlassPopupSurface, GlassPopupText, useGlassPopup, type GlassPopup } from "./glass-popup";
export { drawTrack, scaleOptics } from "./controls/draw";
export { PRESS, pressedLens, saturate, sliderOptics, stepSpring as stepControlSpring } from "./controls/physics";
export { useGlassCanvas } from "./controls/useGlassCanvas";

/** Upstream GlassCard radial refraction preset tuned with a clean white inner rim for light scenes. */
export const CARD_OPTICS: GlassOptics = {
  bendMode: "radial",
  borderColor: "#ffffff",
  borderAlpha: 0.55,
  borderWidth: 1,
  outlineColor: "#000000",
  outlineAlpha: 0,
  outlineWidth: 0.1,
  frostMix: 1,
  frostEdge: 1,
  saturation: 1.5,
  refraction: 1,
  bendDepth: 0.7,
  bendCurve: 12,
  dispersion: 0,
  magnify: 0,
  light: 0,
  cursorLight: false,
  shadow: 0,
};

/** Upstream GlassDialog pane preset layered over Card's radial bend with crisper edge frost. */
export const DIALOG_OPTICS: GlassOptics = {
  ...CARD_OPTICS,
  borderColor: "#ffffff",
  borderAlpha: 0.7,
  borderWidth: 1,
  frostMix: 0.89,
  frostEdge: 1.15,
};

/** Upstream GlassInput / GlassSearch frosted field preset with clear droplet support. */
export const INPUT_OPTICS: GlassOptics = {
  outlineColor: "#000000",
  outlineAlpha: 0.13,
  outlineWidth: 0.85,
  inner: 0.25,
  reflection: 0.25,
  caustic: 0.25,
  rim: 0.75,
  mirror: 0.25,
  saturation: 2,
  shadow: 1.74,
  shadowSoftness: 4.17,
  shadowOffset: 1.82,
  shadowFlush: true,
};
