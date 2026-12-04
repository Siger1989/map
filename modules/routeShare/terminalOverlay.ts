export interface ShareOverlayRect {
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface ShareTerminalBadgeOptions {
  x: number;
  y: number;
  label: string;
  accentColor: string;
  canvasWidth: number;
  canvasHeight: number;
  scale: number;
  safeTop?: number;
  safeBottom?: number;
  occupied?: readonly ShareOverlayRect[];
}

function clamp(value: number, min: number, max: number): number {
  return max < min ? min : Math.max(min, Math.min(max, value));
}

function rectsOverlap(a: ShareOverlayRect, b: ShareOverlayRect, gap: number): boolean {
  return (
    a.x < b.x + b.width + gap &&
    a.x + a.width + gap > b.x &&
    a.y < b.y + b.height + gap &&
    a.y + a.height + gap > b.y
  );
}

/**
 * Draw a rounded-rectangle path using explicit quadratic corners so both
 * CanvasRenderingContext2D and lightweight test canvas shims render cleanly.
 */
export function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
): void {
  const radius = Math.max(0, Math.min(r, w / 2, h / 2));
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.lineTo(x + w - radius, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + radius);
  ctx.lineTo(x + w, y + h - radius);
  ctx.quadraticCurveTo(x + w, y + h, x + w - radius, y + h);
  ctx.lineTo(x + radius, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - radius);
  ctx.lineTo(x, y + radius);
  ctx.quadraticCurveTo(x, y, x + radius, y);
  ctx.closePath();
}

/**
 * Draw the frosted obsidian top header card on the shared route image.
 */
export function drawShareHeaderCard(
  ctx: CanvasRenderingContext2D,
  lines: readonly string[],
  canvasWidth: number,
  scale = 1,
): ShareOverlayRect {
  const s = scale > 0 ? scale : 1;
  const margin = Math.round(16 * s);
  const padX = Math.round(16 * s);
  const padY = Math.round(12 * s);
  const fontSize = Math.round(16 * s);
  const lineHeight = Math.round(24 * s);
  const x = margin;
  const y = margin;
  const width = Math.max(40, canvasWidth - margin * 2);
  const height = lines.length > 0 ? padY * 2 + lines.length * lineHeight : padY * 2;

  ctx.save();
  drawRoundedRect(ctx, x, y, width, height, 12 * s);
  ctx.fillStyle = 'rgba(12, 16, 22, 0.86)';
  ctx.fill();
  ctx.lineWidth = 1;
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.14)';
  ctx.stroke();

  if (lines.length > 0) {
    ctx.font = `${fontSize}px sans-serif`;
    ctx.fillStyle = '#f4f7f9';
    ctx.textBaseline = 'middle';
    ctx.textAlign = 'left';
    const maxTextWidth = Math.max(20, width - padX * 2);
    for (let i = 0; i < lines.length; i++) {
      const lineY = y + padY + (i + 0.5) * lineHeight;
      ctx.fillText(lines[i], x + padX, lineY, maxTextWidth);
    }
  }
  ctx.restore();

  return { x, y, width, height };
}

/**
 * Draw a terminal pin dot (with soft outer halo and crisp white ring) and an
 * aligned frosted obsidian capsule badge beside it.
 */
export function drawShareTerminalBadge(
  ctx: CanvasRenderingContext2D,
  opts: ShareTerminalBadgeOptions,
): ShareOverlayRect {
  const { x, y, label, accentColor, canvasWidth, canvasHeight } = opts;
  const s = opts.scale > 0 ? opts.scale : 1;
  const safeSide = 16 * s;
  const safeTop = opts.safeTop ?? 16 * s;
  const safeBottom = opts.safeBottom ?? 16 * s;

  ctx.save();

  // Soft outer halo + crisp pin dot with bright white ring and accent fill.
  const pinRadius = 8.5 * s;
  ctx.save();
  ctx.globalAlpha = 0.28;
  ctx.fillStyle = accentColor;
  ctx.beginPath();
  ctx.arc(x, y, 14 * s, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  ctx.beginPath();
  ctx.arc(x, y, pinRadius, 0, Math.PI * 2);
  ctx.fillStyle = accentColor;
  ctx.fill();
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 2.8 * s;
  ctx.stroke();

  // Capsule pill beside the pin.
  const pillH = 30 * s;
  const radius = pillH / 2;
  const fontSize = Math.round(14 * s);
  const padLeft = 11 * s;
  const dotR = 3.8 * s;
  const dotGap = 7 * s;
  const padRight = 13 * s;

  ctx.font = `600 ${fontSize}px sans-serif`;
  const textWidth = ctx.measureText(label).width;
  const maxPillW = Math.min(380 * s, canvasWidth - safeSide * 2);
  const pillW = Math.min(maxPillW, Math.max(pillH * 2, padLeft + dotR * 2 + dotGap + textWidth + padRight));

  const gap = 10 * s;
  const rightCandidate = x + pinRadius + gap;
  const leftCandidate = x - pinRadius - gap - pillW;
  const prefersLeft = rightCandidate + pillW > canvasWidth - safeSide && leftCandidate >= safeSide;
  const left = clamp(
    prefersLeft ? leftCandidate : rightCandidate,
    safeSide,
    canvasWidth - safeSide - pillW,
  );

  let top = clamp(y - pillH / 2, safeTop, canvasHeight - pillH - safeBottom);
  if (opts.occupied?.length) {
    const step = pillH + 8 * s;
    const minTop = safeTop;
    const maxTop = Math.max(minTop, canvasHeight - pillH - safeBottom);
    const candidateRect = (): ShareOverlayRect => ({ x: left, y: top, width: pillW, height: pillH });
    for (const rect of opts.occupied) {
      if (rectsOverlap(candidateRect(), rect, 4 * s)) {
        const down = rect.y + rect.height + 8 * s;
        const up = rect.y - pillH - 8 * s;
        if (down <= maxTop) {
          top = down;
        } else if (up >= minTop) {
          top = up;
        }
        top = clamp(top, minTop, maxTop);
      }
    }
    // Re-check once after shifting in case we stepped onto another badge.
    for (const rect of opts.occupied) {
      if (rectsOverlap(candidateRect(), rect, 4 * s)) {
        const alt = top + step <= maxTop ? top + step : top - step;
        top = clamp(alt, minTop, maxTop);
      }
    }
  }

  drawRoundedRect(ctx, left, top, pillW, pillH, radius);
  ctx.fillStyle = 'rgba(14, 18, 24, 0.90)';
  ctx.fill();

  ctx.save();
  ctx.globalAlpha = 0.85;
  ctx.lineWidth = 1.5 * s;
  ctx.strokeStyle = accentColor;
  ctx.stroke();
  ctx.restore();

  // Colored indicator dot inside the capsule.
  ctx.beginPath();
  ctx.arc(left + padLeft + dotR, top + pillH / 2, dotR, 0, Math.PI * 2);
  ctx.fillStyle = accentColor;
  ctx.fill();

  // Crisp CJK-centered label text.
  ctx.fillStyle = '#f7f9fb';
  ctx.textBaseline = 'middle';
  ctx.textAlign = 'left';
  const textX = left + padLeft + dotR * 2 + dotGap;
  const maxTextW = Math.max(10, pillW - (padLeft + dotR * 2 + dotGap + padRight));
  ctx.fillText(label, textX, top + pillH / 2 + 0.5 * s, maxTextW);

  ctx.restore();
  return { x: left, y: top, width: pillW, height: pillH };
}
