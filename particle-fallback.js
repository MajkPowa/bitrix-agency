// Warp only the disk under the pointer. The unmodified portrait is sampled once per size.
export function createPosterRenderer(canvas, poster) {
  const context = canvas.getContext('2d');
  if (!context) throw new Error('Canvas 2D is unavailable');
  const backdrop = document.createElement('canvas');
  const background = backdrop.getContext('2d', { willReadFrequently: true });

  const tableSize = 512;
  const warpX = new Float32Array(tableSize + 1);
  const warpY = new Float32Array(tableSize + 1);
  let basePixels;
  let disk;
  let diskPixels;
  let radius = 0;
  let scaleX = 1;
  let scaleY = 1;
  let previousArea;

  function resize(cssWidth, cssHeight, ratio) {
    if (!(cssWidth > 0 && cssHeight > 0)) return;
    const density = Math.min(ratio || 1, 1.5, 1600 / Math.max(cssWidth, cssHeight));
    const width = Math.max(1, Math.round(cssWidth * density));
    const height = Math.max(1, Math.round(cssHeight * density));
    canvas.width = backdrop.width = width;
    canvas.height = backdrop.height = height;
    scaleX = width / cssWidth;
    scaleY = height / cssHeight;
    radius = Math.max(1, Math.round(Math.min(125, cssWidth * .20, cssHeight * .17) * density));

    background.drawImage(poster, 0, 0, width, height);
    const portrait = background.getImageData(0, 0, width, height);
    basePixels = new Uint32Array(portrait.data.buffer);
    const diameter = radius * 2 + 2;
    disk = context.createImageData(diameter, diameter);
    diskPixels = new Uint32Array(disk.data.buffer);
    previousArea = null;
    context.drawImage(backdrop, 0, 0);
  }

  function restore() {
    if (!previousArea) return;
    const { left, top, width, height } = previousArea;
    context.clearRect(left, top, width, height);
    context.drawImage(backdrop, left, top, width, height, left, top, width, height);
    previousArea = null;
  }

  function draw({ x, y, strength }) {
    if (!basePixels) return;
    const power = Math.max(0, Math.min(1, strength || 0));
    const cx = x * scaleX;
    const cy = y * scaleY;
    if (previousArea && previousArea.cx === cx && previousArea.cy === cy && previousArea.power === power) return;
    restore();
    if (power < .002 || !Number.isFinite(cx) || !Number.isFinite(cy)) return;
    const left = Math.max(0, Math.floor(cx - radius));
    const top = Math.max(0, Math.floor(cy - radius));
    const right = Math.min(canvas.width, Math.ceil(cx + radius));
    const bottom = Math.min(canvas.height, Math.ceil(cy + radius));
    if (left >= right || top >= bottom) return;

    // Inverse radial expansion opens up the core and compresses its particles into the rim.
    // Rotation and displacement both fade to zero at the boundary of the disk.
    for (let i = 0; i <= tableSize; i++) {
      const u = Math.sqrt(i / tableSize);
      const falloff = (1 - u) ** 2 * (1 + 2 * u);
      const twist = -.9 * power * falloff;
      const inward = 1 - .78 * power * falloff * Math.exp(-2.2 * u * u);
      warpX[i] = inward * Math.cos(twist);
      warpY[i] = inward * Math.sin(twist);
    }

    const radiusSquared = radius * radius;
    const tableScale = tableSize / radiusSquared;
    for (let py = top; py < bottom; py++) {
      const dy = py - cy;
      const dySquared = dy * dy;
      const sourceRow = py * canvas.width;
      let output = (py - top) * disk.width;
      for (let px = left; px < right; px++, output++) {
        const dx = px - cx;
        const distanceSquared = dx * dx + dySquared;
        if (distanceSquared >= radiusSquared) {
          diskPixels[output] = basePixels[sourceRow + px];
          continue;
        }
        const i = Math.round(distanceSquared * tableScale);
        const sx = Math.round(cx + dx * warpX[i] - dy * warpY[i]);
        const sy = Math.round(cy + dx * warpY[i] + dy * warpX[i]);
        diskPixels[output] = sx >= 0 && sx < canvas.width && sy >= 0 && sy < canvas.height
          ? basePixels[sy * canvas.width + sx] : 0;
      }
    }
    const width = right - left, height = bottom - top;
    context.putImageData(disk, left, top, 0, 0, width, height);
    previousArea = { left, top, width, height, cx, cy, power };
  }

  return { resize, draw };
}
