import { useLiquidGlassCore } from "./loader.js";

export function LiquidGlassSurface({
  variant = "button",
  material = "clear",
  tint = undefined,
  blur = undefined,
  pull = undefined,
  swell = undefined,
  droplet = undefined,
  live = false,
  disabled = false,
  optics = undefined,
}) {
  const core = useLiquidGlassCore();
  if (!core || disabled) return null;
  const { GlassLayer, CARD_OPTICS, DIALOG_OPTICS, INPUT_OPTICS } = core;

  if (variant === "card") {
    return (
      <GlassLayer
        material={material}
        tint={tint ?? 0.42}
        blur={blur ?? 3}
        swell={swell ?? false}
        pull={pull ?? false}
        live={live}
        optics={optics ? { ...CARD_OPTICS, ...optics } : CARD_OPTICS}
      />
    );
  }
  if (variant === "dialog") {
    return (
      <GlassLayer
        material={material}
        tint={tint ?? 0.68}
        blur={blur ?? 10.25}
        swell={swell ?? false}
        pull={pull ?? false}
        live={live}
        optics={optics ? { ...DIALOG_OPTICS, ...optics } : DIALOG_OPTICS}
      />
    );
  }
  if (variant === "input") {
    return (
      <GlassLayer
        material={material}
        tint={tint ?? 0.74}
        blur={blur ?? 3.5}
        swell={swell ?? false}
        pull={pull ?? false}
        droplet={droplet ?? "merged"}
        live={live}
        optics={optics ? { ...INPUT_OPTICS, ...optics } : INPUT_OPTICS}
      />
    );
  }
  return (
    <GlassLayer
      material={material}
      tint={tint}
      blur={blur}
      swell={swell ?? true}
      pull={pull ?? true}
      live={live}
      optics={optics}
    />
  );
}
