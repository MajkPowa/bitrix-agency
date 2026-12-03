// A softly turning portrait and a local lens, using only Canvas 2D drawing operations.
export function createPosterRenderer(canvas, poster) {
  const context = canvas.getContext('2d');
  if (!context) throw new Error('Canvas 2D is unavailable');
  const source = document.createElement('canvas');
  const pose = document.createElement('canvas');
  const sourceContext = source.getContext('2d');
  const poseContext = pose.getContext('2d');
  let pixelRatioX = 1;
  let pixelRatioY = 1;
  let radius = 0;

  function resize(cssWidth, cssHeight, ratio) {
    if (!(cssWidth > 0 && cssHeight > 0)) return;
    const density = Math.min(ratio || 1, 1.5, 1500 / Math.max(cssWidth, cssHeight));
    const width = Math.max(1, Math.round(cssWidth * density));
    const height = Math.max(1, Math.round(cssHeight * density));
    canvas.width = source.width = pose.width = width;
    canvas.height = source.height = pose.height = height;
    pixelRatioX = width / cssWidth;
    pixelRatioY = height / cssHeight;
    radius = Math.max(1, Math.min(125, cssHeight * .17, cssWidth * .2) * density);
    sourceContext.drawImage(poster, 0, 0, width, height);
  }

  function drawPose(destination, time) {
    const { width, height } = source;
    destination.clearRect(0, 0, width, height);
    // The brow and nose travel farther than the shoulders as the head turns.
    const turn = Math.sin(time * .62) * height * .013;
    const lean = Math.sin(time * .46) * height * .004;
    const bands = 24;
    let offset = turn * .76;
    for (let i = 0; i < bands; i++) {
      const t = (i + 1) / bands;
      const top = Math.round(i * height / bands);
      const bottom = Math.round(t * height);
      if (bottom === top) continue;
      const next = turn * (1 - t) * (.76 + .70 * Math.sin(Math.PI * t)) + lean * Math.sin(Math.PI * t);
      const shear = (next - offset) / (bottom - top);
      destination.setTransform(1, 0, shear, 1, offset - shear * top, 0);
      destination.drawImage(source, 0, top, width, bottom - top, 0, top, width, bottom - top);
      offset = next;
    }
    destination.resetTransform();
  }

  function draw({ x, y, strength, time }) {
    if (!radius) return;
    const power = Math.max(0, Math.min(1, strength || 0));
    const cx = x * pixelRatioX;
    const cy = y * pixelRatioY;
    if (power < .002 || !Number.isFinite(cx) || !Number.isFinite(cy)) {
      drawPose(context, time);
      return;
    }

    drawPose(poseContext, time);
    context.clearRect(0, 0, canvas.width, canvas.height);
    context.drawImage(pose, 0, 0);
    context.save();
    context.translate(cx, cy);
    context.beginPath();
    context.arc(0, 0, radius, 0, 2 * Math.PI);
    context.clip();
    context.clearRect(-radius, -radius, 2 * radius, 2 * radius);

    // Inverse-map narrow concentric bands to the current pose. The outside
    // edge stays attached while the points inside spread and swirl outward.
    const bands = 36;
    for (let i = bands; i > 0; i--) {
      const u = (i - .5) / bands;
      const falloff = (1 - u) ** 2 * (1 + 2 * u);
      const outer = radius * i / bands;
      const inner = Math.max(0, radius * (i - 1) / bands - .65);
      const zoom = 1 + power * falloff * (.85 + .8 * falloff);
      const twist = power * falloff * (.78 + .09 * Math.sin(time * 2.4));
      context.save();
      context.beginPath();
      context.arc(0, 0, outer, 0, 2 * Math.PI);
      if (inner > 0) context.arc(0, 0, inner, 0, 2 * Math.PI, true);
      context.clip('evenodd');
      context.rotate(twist);
      context.scale(zoom, zoom);
      const sample = outer / zoom + 1;
      const area = [cx - sample, cy - sample, sample * 2, sample * 2, -sample, -sample, sample * 2, sample * 2];
      // Fewer particles remain in the eye of the vortex, and the compressed
      // band brightens where the displaced particles gather.
      context.globalAlpha = 1 - .9 * power * Math.exp(-((u / .47) ** 4));
      context.drawImage(pose, ...area);
      const rim = power * Math.exp(-(((u - .61) / .16) ** 2));
      if (rim > .03) {
        context.globalAlpha = rim;
        context.globalCompositeOperation = 'lighter';
        context.drawImage(pose, ...area);
      }
      context.restore();
    }
    context.restore();
  }

  return { resize, draw };
}
