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
    context.moveTo(13.1, 6.0);
    context.quadraticCurveTo?.(14, 4.4, 14.9, 6.0);
    context.quadraticCurveTo?.(19.5, 11.4, 22.8, 17.6);
    context.quadraticCurveTo?.(23.2, 19.0, 21.1, 18.8);
    context.quadraticCurveTo?.(17.5, 14.6, 14.8, 12.6);
    context.quadraticCurveTo?.(14, 12.0, 13.2, 12.6);
    context.quadraticCurveTo?.(10.5, 14.6, 6.9, 18.8);
    context.quadraticCurveTo?.(4.8, 19.0, 5.2, 17.6);
    context.quadraticCurveTo?.(8.5, 11.4, 13.1, 6.0);
    context.closePath?.();
  };

  // Outer soft luminous bloom + subtle translucent golden rim stroke
  context.shadowBlur = 7;
  context.shadowColor = color === '#ffffff' ? 'rgba(255, 210, 90, 0.88)' : 'rgba(255, 170, 50, 0.88)';
  context.strokeStyle = color === '#ffffff' ? 'rgba(217, 119, 6, 0.38)' : 'rgba(180, 83, 9, 0.38)';
  context.lineWidth = 1.4;
  traceChevron();
  context.stroke();
  context.shadowBlur = 0;
  context.shadowColor = 'transparent';

  // Soft apex-to-tail luminous fill
  traceChevron();
  let fillStyle: string | CanvasGradient = color === '#ffffff' ? '#fffdf5' : '#ffe0a3';
  if (typeof context.createLinearGradient === 'function') {
    const gradient = context.createLinearGradient(0, 4.5, 0, 19.5);
    if (color === '#ffffff') {
      gradient.addColorStop(0, 'rgba(255, 253, 245, 0.96)');
      gradient.addColorStop(1, 'rgba(255, 231, 168, 0.54)');
    } else {
      gradient.addColorStop(0, 'rgba(255, 224, 163, 0.96)');
      gradient.addColorStop(1, 'rgba(255, 196, 107, 0.54)');
    }
    fillStyle = gradient;
  }
  context.fillStyle = fillStyle;
  context.fill();

  // Crisp bright specular highlight along the leading curved V-tip
  context.beginPath();
  context.moveTo(6.0, 17.2);
  context.quadraticCurveTo?.(10.0, 11.2, 14, 5.2);
  context.quadraticCurveTo?.(18.0, 11.2, 22.0, 17.2);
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
      context.moveTo(12.2, 5.4 + yOffset);
      context.quadraticCurveTo?.(13, 3.9 + yOffset, 13.8, 5.4 + yOffset);
      context.quadraticCurveTo?.(18.4, 10.6 + yOffset, 21.6, 16.5 + yOffset);
      context.quadraticCurveTo?.(22.0, 17.8 + yOffset, 20.0, 17.6 + yOffset);
      context.quadraticCurveTo?.(16.4, 13.7 + yOffset, 13.7, 11.7 + yOffset);
      context.quadraticCurveTo?.(13, 11.1 + yOffset, 12.3, 11.7 + yOffset);
      context.quadraticCurveTo?.(9.6, 13.7 + yOffset, 6.0, 17.6 + yOffset);
      context.quadraticCurveTo?.(4.0, 17.8 + yOffset, 4.4, 16.5 + yOffset);
      context.quadraticCurveTo?.(7.6, 10.6 + yOffset, 12.2, 5.4 + yOffset);
      context.closePath?.();
    }
  };

  // Soft amber outer bloom + subtle translucent golden rim
  context.shadowBlur = 7;
  context.shadowColor = 'rgba(254, 195, 67, 0.92)';
  context.strokeStyle = 'rgba(217, 119, 6, 0.38)';
  context.lineWidth = 1.4;
  traceStackedChevrons();
  context.stroke();
  context.shadowBlur = 0;
  context.shadowColor = 'transparent';

  // Soft apex-to-tail luminous core fill
  traceStackedChevrons();
  let fillStyle: string | CanvasGradient = '#fffdf5';
  if (typeof context.createLinearGradient === 'function') {
    const gradient = context.createLinearGradient(0, 4, 0, 30);
    gradient.addColorStop(0, 'rgba(255, 253, 245, 0.96)');
    gradient.addColorStop(1, 'rgba(255, 231, 168, 0.54)');
    fillStyle = gradient;
  }
  context.fillStyle = fillStyle;
  context.fill();

  // Crisp specular highlight along both leading curved V-tips
  context.beginPath();
  for (const yOffset of [0, 12]) {
    context.moveTo(5.2, 16.2 + yOffset);
    context.quadraticCurveTo?.(9.2, 10.4 + yOffset, 13, 4.7 + yOffset);
    context.quadraticCurveTo?.(16.8, 10.4 + yOffset, 20.8, 16.2 + yOffset);
  }
  context.strokeStyle = 'rgba(255, 255, 255, 0.92)';
  context.lineWidth = 1.0;
  context.stroke();

  return context.getImageData(0, 0, canvas.width, canvas.height);
}
