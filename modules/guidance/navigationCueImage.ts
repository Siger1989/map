/** Rasterize Option C's soft glowing swept ground chevron pointing north for MapLibre symbols. */
export function createNavigationCueChevronImage(color: '#ffffff' | '#ffd08a'): ImageData | null {
  if (typeof document === 'undefined') return null;
  const canvas = document.createElement('canvas');
  const pixelRatio = 2;
  canvas.width = 28 * pixelRatio;
  canvas.height = 28 * pixelRatio;
  const context = canvas.getContext('2d');
  if (!context) return null;
  context.scale(pixelRatio, pixelRatio);
  context.lineCap = 'round';
  context.lineJoin = 'round';

  const traceChevron = () => {
    context.beginPath();
    context.moveTo(14, 5);
    context.lineTo(23, 17.5);
    context.lineTo(19.6, 19.6);
    context.lineTo(14, 12.2);
    context.lineTo(8.4, 19.6);
    context.lineTo(5, 17.5);
    context.closePath?.();
  };

  // Outer soft luminous bloom + subtle warm-amber rim stroke
  context.shadowBlur = 5;
  context.shadowColor = color === '#ffffff' ? 'rgba(255, 210, 90, 0.85)' : 'rgba(255, 170, 50, 0.85)';
  context.strokeStyle = color === '#ffffff' ? 'rgba(217, 119, 6, 0.65)' : 'rgba(180, 83, 9, 0.65)';
  context.lineWidth = 1.4;
  traceChevron();
  context.stroke();
  context.shadowBlur = 0;
  context.shadowColor = 'transparent';

  // Bright warm ivory / golden-peach fill
  traceChevron();
  context.fillStyle = color === '#ffffff' ? '#fffdf5' : '#ffe0a3';
  context.fill();

  // Crisp bright specular highlight along the leading V-tip
  context.beginPath();
  context.moveTo(5.6, 17);
  context.lineTo(14, 5.4);
  context.lineTo(22.4, 17);
  context.strokeStyle = 'rgba(255, 255, 255, 0.92)';
  context.lineWidth = 1.0;
  context.stroke();

  return context.getImageData(0, 0, canvas.width, canvas.height);
}

/** Rasterize Option C's sleek luminous stacked double-chevron (>>) with warm-amber glow. */
export function createNavigationCueLeadImage(): ImageData | null {
  if (typeof document === 'undefined') return null;
  const canvas = document.createElement('canvas');
  const pixelRatio = 2;
  canvas.width = 26 * pixelRatio;
  canvas.height = 36 * pixelRatio;
  const context = canvas.getContext('2d');
  if (!context) return null;
  context.scale(pixelRatio, pixelRatio);
  context.lineJoin = 'round';
  context.lineCap = 'round';

  const traceStackedChevrons = () => {
    context.beginPath();
    for (const yOffset of [0, 12]) {
      context.moveTo(13, 4.5 + yOffset);
      context.lineTo(22.2, 16.5 + yOffset);
      context.lineTo(18.9, 18.5 + yOffset);
      context.lineTo(13, 11.2 + yOffset);
      context.lineTo(7.1, 18.5 + yOffset);
      context.lineTo(3.8, 16.5 + yOffset);
      context.closePath?.();
    }
  };

  // Soft amber outer bloom + subtle warm-amber rim
  context.shadowBlur = 5;
  context.shadowColor = 'rgba(254, 195, 67, 0.92)';
  context.strokeStyle = 'rgba(217, 119, 6, 0.65)';
  context.lineWidth = 1.4;
  traceStackedChevrons();
  context.stroke();
  context.shadowBlur = 0;
  context.shadowColor = 'transparent';

  // Bright warm ivory core fill
  traceStackedChevrons();
  context.fillStyle = '#fffef7';
  context.fill();

  // Crisp specular highlight along both leading V-tips
  context.beginPath();
  for (const yOffset of [0, 12]) {
    context.moveTo(4.4, 16 + yOffset);
    context.lineTo(13, 4.9 + yOffset);
    context.lineTo(21.6, 16 + yOffset);
  }
  context.strokeStyle = 'rgba(255, 255, 255, 0.92)';
  context.lineWidth = 1.0;
  context.stroke();

  return context.getImageData(0, 0, canvas.width, canvas.height);
}
