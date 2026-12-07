/**
 * Synchronous Canvas2D SVG vector drawer for Liquid Glass snapshots.
 * Avoids `data:image/svg+xml` URLs so strict `img-src 'self'` CSP policies are never violated.
 */

function parseViewBox(svg: SVGSVGElement): [number, number, number, number] {
  const raw = svg.getAttribute("viewBox");
  if (raw) {
    const parts = raw
      .trim()
      .split(/[\s,]+/)
      .map(Number);
    if (parts.length === 4 && parts.every((n) => Number.isFinite(n)) && parts[2] > 0 && parts[3] > 0) {
      return [parts[0], parts[1], parts[2], parts[3]];
    }
  }
  const w = parseFloat(svg.getAttribute("width") || "") || svg.clientWidth || 24;
  const h = parseFloat(svg.getAttribute("height") || "") || svg.clientHeight || 24;
  return [0, 0, w > 0 ? w : 24, h > 0 ? h : 24];
}

function resolvePaint(raw: string | null, computed: string, currentColor: string): string | null {
  const value = raw?.trim() || computed?.trim() || "";
  if (!value || value === "none" || value === "transparent") return null;
  if (value === "currentColor" || value === "currentcolor") return currentColor;
  return value;
}

function applyTransform(ctx: CanvasRenderingContext2D, raw: string | null) {
  if (!raw) return;
  const ops = raw.matchAll(/([a-z]+)\(([^)]*)\)/gi);
  for (const [, name, argsRaw] of ops) {
    const args = argsRaw
      .trim()
      .split(/[\s,]+/)
      .map(Number)
      .filter((n) => Number.isFinite(n));
    const fn = name.toLowerCase();
    if (fn === "translate" && args.length >= 1) {
      ctx.translate(args[0], args[1] ?? 0);
    } else if (fn === "scale" && args.length >= 1) {
      ctx.scale(args[0], args[1] ?? args[0]);
    } else if (fn === "rotate" && args.length >= 1) {
      const rad = (args[0] * Math.PI) / 180;
      if (args.length >= 3) {
        ctx.translate(args[1], args[2]);
        ctx.rotate(rad);
        ctx.translate(-args[1], -args[2]);
      } else {
        ctx.rotate(rad);
      }
    } else if (fn === "matrix" && args.length === 6) {
      ctx.transform(args[0], args[1], args[2], args[3], args[4], args[5]);
    }
  }
}

function numAttr(el: Element, name: string, fallback = 0): number {
  const raw = el.getAttribute(name);
  if (!raw) return fallback;
  const value = parseFloat(raw);
  return Number.isFinite(value) ? value : fallback;
}

function buildElementPath(el: Element): Path2D | null {
  const tag = el.tagName.toLowerCase();
  if (tag === "path") {
    const d = el.getAttribute("d");
    return d ? new Path2D(d) : null;
  }
  const path = new Path2D();
  if (tag === "circle") {
    const r = numAttr(el, "r");
    if (r <= 0) return null;
    path.arc(numAttr(el, "cx"), numAttr(el, "cy"), r, 0, Math.PI * 2);
    return path;
  }
  if (tag === "ellipse") {
    const rx = numAttr(el, "rx");
    const ry = numAttr(el, "ry");
    if (rx <= 0 || ry <= 0) return null;
    path.ellipse(numAttr(el, "cx"), numAttr(el, "cy"), rx, ry, 0, 0, Math.PI * 2);
    return path;
  }
  if (tag === "rect") {
    const x = numAttr(el, "x");
    const y = numAttr(el, "y");
    const w = numAttr(el, "width");
    const h = numAttr(el, "height");
    if (w <= 0 || h <= 0) return null;
    const rx = numAttr(el, "rx", numAttr(el, "ry"));
    const ry = numAttr(el, "ry", rx);
    const r = Math.min(Math.max(0, rx, ry), w / 2, h / 2);
    path.roundRect(x, y, w, h, r);
    return path;
  }
  if (tag === "line") {
    path.moveTo(numAttr(el, "x1"), numAttr(el, "y1"));
    path.lineTo(numAttr(el, "x2"), numAttr(el, "y2"));
    return path;
  }
  if (tag === "polyline" || tag === "polygon") {
    const pts = (el.getAttribute("points") || "")
      .trim()
      .split(/[\s,]+/)
      .map(Number)
      .filter((n) => Number.isFinite(n));
    if (pts.length < 4) return null;
    path.moveTo(pts[0], pts[1]);
    for (let i = 2; i + 1 < pts.length; i += 2) {
      path.lineTo(pts[i], pts[i + 1]);
    }
    if (tag === "polygon") path.closePath();
    return path;
  }
  return null;
}

type InheritedSvgState = {
  fill: string | null;
  stroke: string | null;
  strokeWidth: number;
  lineCap: CanvasLineCap;
  lineJoin: CanvasLineJoin;
  fillRule: CanvasFillRule;
  opacity: number;
};

function drawSvgNode(ctx: CanvasRenderingContext2D, el: Element, currentColor: string, parent: InheritedSvgState) {
  const style = getComputedStyle(el);
  if (style.display === "none" || style.visibility === "hidden") return;

  const opacityAttr = el.getAttribute("opacity");
  const opacityFactor = opacityAttr !== null ? parseFloat(opacityAttr) : parseFloat(style.opacity || "1");
  const opacity = parent.opacity * (Number.isFinite(opacityFactor) ? opacityFactor : 1);
  if (opacity <= 0.01) return;

  const rawFill = el.getAttribute("fill");
  const rawStroke = el.getAttribute("stroke");
  const fill =
    rawFill !== null
      ? resolvePaint(rawFill, style.fill, currentColor)
      : (resolvePaint(null, style.fill, currentColor) ?? parent.fill);
  const stroke =
    rawStroke !== null
      ? resolvePaint(rawStroke, style.stroke, currentColor)
      : (resolvePaint(null, style.stroke, currentColor) ?? parent.stroke);

  const swRaw = el.getAttribute("stroke-width") ?? style.strokeWidth;
  const swParsed = swRaw ? parseFloat(swRaw) : NaN;
  const strokeWidth = Number.isFinite(swParsed) && swParsed > 0 ? swParsed : parent.strokeWidth;

  const capAttr = (el.getAttribute("stroke-linecap") || style.strokeLinecap || parent.lineCap) as CanvasLineCap;
  const joinAttr = (el.getAttribute("stroke-linejoin") || style.strokeLinejoin || parent.lineJoin) as CanvasLineJoin;
  const ruleAttr = (el.getAttribute("fill-rule") || style.fillRule || parent.fillRule) as CanvasFillRule;

  const nextState: InheritedSvgState = {
    fill,
    stroke,
    strokeWidth,
    lineCap: capAttr === "round" || capAttr === "square" ? capAttr : "butt",
    lineJoin: joinAttr === "round" || joinAttr === "bevel" ? joinAttr : "miter",
    fillRule: ruleAttr === "evenodd" ? "evenodd" : "nonzero",
    opacity,
  };

  ctx.save();
  applyTransform(ctx, el.getAttribute("transform"));

  const tag = el.tagName.toLowerCase();
  if (tag === "g" || tag === "svg") {
    for (const child of el.children) {
      drawSvgNode(ctx, child, currentColor, nextState);
    }
    ctx.restore();
    return;
  }

  const shape = buildElementPath(el);
  if (shape) {
    ctx.globalAlpha *= opacity;
    if (fill) {
      ctx.fillStyle = fill;
      ctx.fill(shape, nextState.fillRule);
    }
    if (stroke && strokeWidth > 0) {
      ctx.strokeStyle = stroke;
      ctx.lineWidth = strokeWidth;
      ctx.lineCap = nextState.lineCap;
      ctx.lineJoin = nextState.lineJoin;
      ctx.stroke(shape);
    }
  }
  ctx.restore();
}

export function drawSvgVector(
  ctx: CanvasRenderingContext2D,
  svg: SVGSVGElement,
  color: string,
  x: number,
  y: number,
  w: number,
  h: number,
) {
  if (w <= 0 || h <= 0) return;
  const [vx, vy, vw, vh] = parseViewBox(svg);
  if (vw <= 0 || vh <= 0) return;
  const scale = Math.min(w / vw, h / vh);
  const dx = x + (w - vw * scale) / 2;
  const dy = y + (h - vh * scale) / 2;

  const rootStyle = getComputedStyle(svg);
  const initialState: InheritedSvgState = {
    fill: resolvePaint(svg.getAttribute("fill"), rootStyle.fill, color) ?? color,
    stroke: resolvePaint(svg.getAttribute("stroke"), rootStyle.stroke, color),
    strokeWidth: parseFloat(svg.getAttribute("stroke-width") || rootStyle.strokeWidth || "1") || 1,
    lineCap: "butt",
    lineJoin: "miter",
    fillRule: "nonzero",
    opacity: 1,
  };

  ctx.save();
  ctx.translate(dx, dy);
  ctx.scale(scale, scale);
  ctx.translate(-vx, -vy);
  for (const child of svg.children) {
    drawSvgNode(ctx, child, color, initialState);
  }
  ctx.restore();
}
