/** Draw a small north arrow into the same canvas used for the screen and export frames. */
export function drawNorthCompass(
  context: CanvasRenderingContext2D,
  width: number,
  height: number,
) {
  if (!Number.isFinite(width) || !Number.isFinite(height) || width < 1 || height < 1) return;
  const x = width - 28;
  const y = 62;
  context.save();
  context.beginPath();
  context.arc(x, y, 20, 0, Math.PI * 2);
  context.fillStyle = 'rgba(14,26,34,.82)';
  context.fill();
  context.lineWidth = 1;
  context.strokeStyle = 'rgba(238,243,235,.7)';
  context.stroke();

  context.textAlign = 'center';
  context.textBaseline = 'middle';
  context.font = 'bold 11px sans-serif';
  context.fillStyle = '#f8faf4';
  context.fillText('N', x, y - 8);

  context.beginPath();
  context.moveTo(x, y - 1);
  context.lineTo(x + 7, y + 12);
  context.lineTo(x, y + 9);
  context.lineTo(x - 7, y + 12);
  context.closePath();
  context.fillStyle = '#ffcd70';
  context.fill();
  context.restore();
}

/** Clear the reserved compass footprint when the view changes or the canvas redraws. */
export function clearNorthCompass(
  context: CanvasRenderingContext2D,
  width: number,
  height: number,
  scaleX = 1,
  scaleY = 1,
) {
  context.clearRect((width - 50) * scaleX, 40 * scaleY, 44 * scaleX, 44 * scaleY);
}
