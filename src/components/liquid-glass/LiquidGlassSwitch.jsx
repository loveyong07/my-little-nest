import { useEffect, useRef } from "react";
import { useLiquidGlassCore } from "./loader.js";

const TRACK = { w: 137, h: 60 };
const KNOB = { w: 81, h: 51 };
const PAD = (TRACK.h - KNOB.h) / 2;
const MARGIN = { x: 60, top: 50, bottom: 130 };
const HEIGHT_PX = 20;
const FLICK = { speed: 0.11, window: 80 };

function LiquidGlassSwitchCanvas({ core, checked, onToggle, disabled, color }) {
  const { useGlassCanvas, drawTrack, scaleOptics, PRESS, pressedLens, saturate, sliderOptics, stepControlSpring } =
    core;
  const unit = HEIGHT_PX / TRACK.h;
  const w = TRACK.w * unit;
  const h = TRACK.h * unit;
  const travel = TRACK.w - KNOB.w - PAD * 2;
  const lensScale = 1.55;
  const refraction = 26;
  const knobBounce = 0.3;

  const checkedRef = useRef(checked);
  const sim = useRef({
    pos: { x: checked ? 1 : 0, v: 0 },
    press: { x: 0, v: 0 },
    pressed: false,
    dragPos: null,
  });
  const drag = useRef(null);
  const suppressClick = useRef(false);

  const { canvasRef, invalidate } = useGlassCanvas({
    width: (TRACK.w + MARGIN.x * 2) * unit,
    height: (TRACK.h + MARGIN.top + MARGIN.bottom) * unit,
    unit,
    cursorLight: true,
    step(dt, reduced) {
      const s = sim.current;
      const target = s.dragPos ?? (checkedRef.current ? 1 : 0);
      if (reduced) {
        s.pos = { x: target, v: 0 };
        s.press = { x: s.pressed ? 1 : 0, v: 0 };
        return false;
      }
      const travelling = s.dragPos === null && Math.abs(s.pos.x - target) > 0.08;
      const a =
        s.dragPos !== null
          ? stepControlSpring(s.pos, target, 40, 1, dt)
          : stepControlSpring(s.pos, target, 15, 1 - knobBounce, dt);
      const b = stepControlSpring(s.press, s.pressed || travelling ? 1 : 0, PRESS.omega, PRESS.zeta, dt);
      return a || b;
    },
    draw(bg, _fg, tokens) {
      const s = sim.current;
      drawTrack(bg, {
        x: MARGIN.x * unit,
        y: (MARGIN.top + TRACK.h / 2) * unit,
        length: w,
        height: h,
        fillEnd: (MARGIN.x + TRACK.w) * unit,
        track: "#c7d3e2",
        accent: color || tokens.accent,
        fillOpacity: saturate(s.pos.x),
      });
      const k = (KNOB.h * lensScale) / 120;
      const o = { ...scaleOptics(sliderOptics, k), refraction, cornerRadius: 999 };
      const lens = pressedLens(s.press.x, KNOB, { w: KNOB.w * lensScale, h: KNOB.h * lensScale }, 1, o);
      return {
        ...lens,
        x: MARGIN.x + PAD + KNOB.w / 2 + s.pos.x * travel,
        y: MARGIN.top + TRACK.h / 2,
        stretchX: 1,
        stretchY: 1,
        shiftX: 0,
        frostCenter: "#ffffff",
        frostEdge: "#eef3fa",
      };
    },
  });

  useEffect(() => {
    checkedRef.current = checked;
    invalidate();
  }, [checked, invalidate]);

  const localX = (event) => event.clientX - event.currentTarget.getBoundingClientRect().left;

  function onPointerDown(event) {
    if (disabled || event.button !== 0 || drag.current) return;
    suppressClick.current = false;
    event.currentTarget.setPointerCapture?.(event.pointerId);
    sim.current.pressed = true;
    drag.current = {
      id: event.pointerId,
      startX: localX(event),
      startPos: checkedRef.current ? 1 : 0,
      moved: false,
      trail: [{ x: localX(event), t: event.timeStamp }],
    };
    invalidate();
  }

  function onPointerMove(event) {
    const d = drag.current;
    if (!d || event.pointerId !== d.id) return;
    const x = localX(event);
    d.trail.push({ x, t: event.timeStamp });
    while (d.trail.length > 2 && event.timeStamp - d.trail[0].t > FLICK.window) d.trail.shift();
    const dx = x - d.startX;
    if (!d.moved && Math.abs(dx) < 3) return;
    d.moved = true;
    sim.current.dragPos = saturate(d.startPos + dx / (travel * unit));
    invalidate();
  }

  function onPointerUp(event) {
    const d = drag.current;
    if (d && event.pointerId !== d.id) return;
    drag.current = null;
    const s = sim.current;
    s.pressed = false;
    if (!d) return;
    if (event.type === "pointercancel") {
      s.dragPos = null;
      invalidate();
      return;
    }
    const first = d.trail[0];
    const span = event.timeStamp - first.t;
    const speed = span > 0 && span <= FLICK.window * 2 ? (localX(event) - first.x) / span : 0;
    const next = !d.moved ? checkedRef.current : Math.abs(speed) >= FLICK.speed ? speed > 0 : (s.dragPos ?? 0) > 0.5;
    s.dragPos = null;
    if (d.moved) {
      suppressClick.current = true;
      if (next !== checkedRef.current) onToggle?.();
    }
    invalidate();
  }

  function onClick(event) {
    if (suppressClick.current) {
      suppressClick.current = false;
      event.preventDefault();
      event.stopPropagation();
    }
  }

  return (
    <span
      className="liquid-switch-track"
      aria-hidden="true"
      style={{ width: `${w}px`, height: `${h}px` }}
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={onPointerUp}
      onPointerCancel={onPointerUp}
      onClick={onClick}
    >
      <canvas
        ref={canvasRef}
        className="liquid-switch-canvas"
        style={{
          left: `${-MARGIN.x * unit}px`,
          top: `${-MARGIN.top * unit}px`,
          width: `${(TRACK.w + MARGIN.x * 2) * unit}px`,
          height: `${(TRACK.h + MARGIN.top + MARGIN.bottom) * unit}px`,
        }}
      />
    </span>
  );
}

export function LiquidGlassSwitch({ checked, onToggle, disabled = false, color = "#8b6eb8" }) {
  const core = useLiquidGlassCore();
  if (!core) {
    return <i className="liquid-switch-fallback" aria-hidden="true" />;
  }
  return (
    <span className="liquid-switch-shell" aria-hidden="true">
      <LiquidGlassSwitchCanvas core={core} checked={checked} onToggle={onToggle} disabled={disabled} color={color} />
    </span>
  );
}
