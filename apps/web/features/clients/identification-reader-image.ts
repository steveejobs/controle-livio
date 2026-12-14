const maximumSkewDegrees = 18;
const samplingSide = 320;

// Estimate the angle of text lines by projecting dark pixels onto rows.
export function estimateIdentificationSkew(
  rgba: Uint8ClampedArray,
  width: number,
  height: number,
): number {
  if (width < 2 || height < 2 || rgba.length !== width * height * 4) return 0;
  const step = Math.max(1, Math.ceil(Math.max(width, height) / samplingSide));
  const points: Array<{ x: number; y: number }> = [];
  for (let y = Math.ceil(height * 0.08); y < height * 0.92; y += step) {
    for (let x = 0; x < width; x += step) {
      const index = (y * width + x) * 4;
      const light = (rgba[index]! * 3 + rgba[index + 1]! * 6 + rgba[index + 2]!) / 10;
      if (rgba[index + 3]! >= 128 && light < 160)
        points.push({ x: (x - width / 2) / step, y: y / step });
    }
  }
  if (points.length < 80 || points.length > (width * height) / (step * step * 3)) return 0;

  const padding = Math.ceil(width / step);
  const bins = new Uint32Array(Math.ceil(height / step) + padding * 2 + 1);
  const projectionScore = (angle: number) => {
    const slope = Math.tan((angle * Math.PI) / 180);
    bins.fill(0);
    for (const { x, y } of points) {
      const bin = Math.round(y - x * slope) + padding;
      bins[bin] = bins[bin]! + 1;
    }
    return bins.reduce((score, count) => score + count * count, 0);
  };
  const horizontal = projectionScore(0);
  let bestScore = horizontal;
  let bestAngle = 0;
  for (let angle = -maximumSkewDegrees; angle <= maximumSkewDegrees; angle++) {
    if (Math.abs(angle) < 3) continue;
    const score = projectionScore(angle);
    if (score > bestScore) {
      bestScore = score;
      bestAngle = angle;
    }
  }
  return bestScore >= horizontal * 1.15 ? bestAngle : 0;
}

function drawRotation(image: ImageBitmap, angle: number): HTMLCanvasElement | undefined {
  const canvas = document.createElement('canvas');
  const ctx = canvas.getContext('2d');
  if (!ctx) return undefined;
  const scale = Math.min(1, 1800 / Math.max(image.width, image.height));
  const width = image.width * scale;
  const height = image.height * scale;
  const rotation = (angle * Math.PI) / 180;
  const sin = Math.abs(Math.sin(rotation));
  const cos = Math.abs(Math.cos(rotation));
  canvas.width = Math.ceil(width * cos + height * sin);
  canvas.height = Math.ceil(height * cos + width * sin);
  ctx.fillStyle = '#fff';
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.translate(canvas.width / 2, canvas.height / 2);
  ctx.rotate(rotation);
  ctx.drawImage(image, -width / 2, -height / 2, width, height);
  return canvas;
}

function imageSkew(image: ImageBitmap): number {
  const canvas = document.createElement('canvas');
  const ctx = canvas.getContext('2d');
  if (!ctx) return 0;
  const sampleScale = Math.min(1, samplingSide / Math.max(image.width, image.height));
  canvas.width = Math.max(1, Math.round(image.width * sampleScale));
  canvas.height = Math.max(1, Math.round(image.height * sampleScale));
  ctx.fillStyle = '#fff';
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.drawImage(image, 0, 0, canvas.width, canvas.height);
  return estimateIdentificationSkew(
    ctx.getImageData(0, 0, canvas.width, canvas.height).data,
    canvas.width,
    canvas.height,
  );
}

export async function orientIdentificationImage(file: File, mode: 'deskew' | 'rotate') {
  if (typeof createImageBitmap !== 'function') return [];
  const image = await createImageBitmap(file);
  try {
    const angles =
      mode === 'deskew' ? [-imageSkew(image)] : image.width < image.height ? [-90, 90] : [180];
    return angles
      .filter((angle) => angle !== 0)
      .map((angle) => drawRotation(image, angle))
      .filter((value): value is HTMLCanvasElement => value !== undefined);
  } finally {
    image.close();
  }
}
