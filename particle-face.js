import { createPosterRenderer } from './particle-fallback.js?v=ef83a31cbb';

// A surface sample stores position and normal as six normalized signed shorts.
const vertexSource = `
  precision highp float;
  attribute vec3 position;
  attribute vec3 normal;
  uniform vec2 size;
  uniform vec2 pointer;
  uniform float strength;
  uniform float seconds;
  uniform float pixelRatio;
  varying vec4 color;

  float hash(vec3 p) {
    p = fract(p * vec3(443.897, 441.423, 437.195));
    p += dot(p, p.yzx + 19.19);
    return fract((p.x + p.y) * p.z);
  }

  vec3 pose(vec3 p, float yaw, float lift) {
    vec3 tilted = vec3(p.x, p.y * cos(lift) + p.z * sin(lift), p.z * cos(lift) - p.y * sin(lift));
    return vec3(tilted.x * cos(yaw) + tilted.z * sin(yaw), tilted.y, tilted.z * cos(yaw) - tilted.x * sin(yaw));
  }

  void main() {
    float seed = hash(position);
    float yaw = .59 + .043 * sin(seconds * .50);
    float lift = .36 + .021 * sin(seconds * .40);
    vec3 p = pose(position, yaw, lift);
    vec3 n = normalize(pose(normal, yaw, lift));
    float perspective = 1.0 / (1.0 - p.z * .065);
    vec2 screen = vec2(.50 * size.x, .58 * size.y) + vec2(p.x, -p.y) * size.y * .584 * perspective;
    vec2 away = screen - pointer;
    float distanceToPointer = length(away);
    float radius = clamp(size.y * .16, 44., 132.);
    float d = distanceToPointer / radius;
    float falloff = 1. - smoothstep(.08, 1.48, d);
    float reaction = strength * falloff;
    vec2 radial = away / max(distanceToPointer, .3);
    vec2 tangent = vec2(-radial.y, radial.x);
    float grain = hash(position.zxy + 1.74);
    float pulse = sin(seconds * 2.1 + grain * 6.283);
    float ripple = sin(radial.y * 3.5 + radial.x * 2.9 + seconds * .85);
    float mobility = .48 + .52 * smoothstep(.02, .38, grain);
    screen += radius * reaction * mobility * (radial * (.65 + .44 * (seed - .40) + .12 * ripple)
                                             + tangent * (.16 + .22 * pulse + .08 * ripple));
    float edgeLight = pow(1. - clamp(n.z, 0., 1.), 2.45);
    float diffuse = max(dot(n, normalize(vec3(.48, .64, .72))), 0.);
    float fill = max(dot(n, normalize(vec3(-.75, .18, .35))), 0.);
    float lit = clamp(.13 + .78 * pow(diffuse, 1.45) + fill * .17 + edgeLight * .30, 0., 1.);
    float spark = pow(seed, 5.);
    float hot = clamp(lit * (.57 + seed * .45) + spark * .2 + reaction * .72, 0., 1.);
    vec3 cool = mix(vec3(.08, .28, .46), vec3(.34, .78, .96), lit);
    vec3 ink = mix(cool, vec3(.88, .99, 1.), pow(hot, 2.45));
    float visible = smoothstep(-.065, .18, n.z);
    float alpha = visible * (.45 + .40 * lit + .15 * seed);
    color = vec4(ink, clamp(alpha + reaction * visible * .18, 0., 1.));
    vec2 clip = screen / size * 2. - 1.;
    gl_Position = vec4(clip.x, -clip.y, 0., 1.);
    gl_PointSize = clamp(size.y / 695., .70, 1.46) * pixelRatio * (.88 + .96 * seed + .69 * lit + .60 * reaction);
  }
`;

const fragmentSource = `
  precision mediump float;
  varying vec4 color;
  void main() {
    float dist = length(gl_PointCoord - .5) * 2.;
    float coverage = 1. - smoothstep(.42, 1., dist);
    gl_FragColor = vec4(color.rgb, color.a * coverage);
  }
`;

function compile(gl, type, source) {
  const shader = gl.createShader(type);
  gl.shaderSource(shader, source);
  gl.compileShader(shader);
  if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) throw new Error('Particle shader could not compile');
  return shader;
}

async function createPointRenderer(canvas) {
  const gl = canvas.getContext('webgl', {
    alpha: true, antialias: false, depth: false,
    powerPreference: 'low-power', failIfMajorPerformanceCaveat: true
  });
  if (!gl) throw new Error('WebGL unavailable');
  const program = gl.createProgram();
  for (const [type, source] of [[gl.VERTEX_SHADER, vertexSource], [gl.FRAGMENT_SHADER, fragmentSource]]) {
    const shader = compile(gl, type, source);
    gl.attachShader(program, shader);
    gl.deleteShader(shader);
  }
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) throw new Error('Particle shader could not link');
  gl.useProgram(program);
  const response = await fetch(new URL('./assets/studio/face-points.bin', import.meta.url));
  if (!response.ok) throw new Error('Point cloud unavailable');
  const samples = new Int16Array(await response.arrayBuffer());
  if (!samples.length || samples.length % 6) throw new Error('Incomplete point cloud');
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, samples, gl.STATIC_DRAW);
  for (const [name, offset] of [['position', 0], ['normal', 6]]) {
    const location = gl.getAttribLocation(program, name);
    gl.enableVertexAttribArray(location);
    gl.vertexAttribPointer(location, 3, gl.SHORT, true, 12, offset);
  }
  const size = gl.getUniformLocation(program, 'size');
  const ratio = gl.getUniformLocation(program, 'pixelRatio');
  const pointer = gl.getUniformLocation(program, 'pointer');
  const strength = gl.getUniformLocation(program, 'strength');
  const seconds = gl.getUniformLocation(program, 'seconds');
  gl.enable(gl.BLEND);
  gl.blendFuncSeparate(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA, gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
  gl.clearColor(0, 0, 0, 0);
  let count = samples.length / 6;
  return {
    resize(width, height, density) {
      canvas.width = Math.max(1, Math.round(width * density));
      canvas.height = Math.max(1, Math.round(height * density));
      gl.viewport(0, 0, canvas.width, canvas.height);
      gl.uniform2f(size, width, height);
      gl.uniform1f(ratio, density);
      count = Math.min(samples.length / 6, height < 460 ? 60000 : 100000);
    },
    draw(frame) {
      gl.clear(gl.COLOR_BUFFER_BIT);
      gl.uniform2f(pointer, frame.x, frame.y);
      gl.uniform1f(strength, frame.strength);
      gl.uniform1f(seconds, frame.time);
      gl.drawArrays(gl.POINTS, 0, count);
    }
  };
}

function mountPortrait(stage) {
  const frame = stage.querySelector('.face-frame');
  const poster = frame.querySelector('img');
  const flatCanvas = frame.querySelector('canvas');
  let canvas = flatCanvas;
  let renderer, started = false, inView = true, request = 0, previous = 0;
  let width = 0, height = 0, density = 1;
  let targetX = 0, targetY = 0, targetStrength = 0;
  const state = { x: 0, y: 0, strength: 0, time: 0 };
  const enabled = () => !document.hidden && inView && document.body.classList.contains('allow-motion');

  function resize() {
    const box = frame.getBoundingClientRect();
    width = box.width; height = box.height;
    density = Math.min(window.devicePixelRatio || 1, 2);
    if (renderer && width && height) renderer.resize(width, height, density);
    wake();
  }

  function tick(now) {
    request = 0;
    if (!enabled() || !renderer || !width || !height) { previous = 0; return; }
    // A lower idle cadence leaves the GPU free when nobody is interacting.
    const interval = targetStrength || state.strength > .005 ? 1000/60 : 1000/28;
    if (previous && now - previous + .8 < interval) { wake(); return; }
    const dt = previous ? Math.min((now - previous) / 1000, .08) : 1/60;
    previous = now;
    state.time += dt;
    const follow = 1 - Math.exp(-dt * 19);
    state.x += (targetX - state.x) * follow;
    state.y += (targetY - state.y) * follow;
    state.strength += (targetStrength - state.strength) * (1 - Math.exp(-dt * (targetStrength ? 9 : 6)));
    if (!targetStrength && state.strength < .002) state.strength = 0;
    renderer.draw(state);
    frame.classList.add('is-live');
    wake();
  }

  function wake() {
    if (enabled() && renderer && !request) request = requestAnimationFrame(tick);
  }

  function activate(nextCanvas, nextRenderer) {
    if (canvas !== nextCanvas) {
      nextCanvas.id = canvas.id;
      canvas.removeAttribute('id');
      canvas.replaceWith(nextCanvas);
      canvas = nextCanvas;
    }
    renderer = nextRenderer;
    resize();
  }

  function initialize() {
    started = true;
    const gpuCanvas = document.createElement('canvas');
    let gpuLost = false;
    async function startFlat() {
      if (!poster.complete || !poster.naturalWidth) await poster.decode();
      if (canvas === gpuCanvas && !gpuLost) return;
      activate(flatCanvas, createPosterRenderer(flatCanvas, poster));
    }
    function usePoster() {
      // The image remains visible even if the browser blocks both canvas contexts.
      if (!renderer) frame.classList.remove('is-live');
    }
    // The local image can respond immediately, including while the 3D scan loads.
    startFlat().catch(usePoster);
    gpuCanvas.addEventListener('webglcontextlost', event => {
      event.preventDefault();
      gpuLost = true;
      if (canvas !== gpuCanvas) return;
      renderer = null;
      usePoster();
      startFlat().catch(usePoster);
    }, { once: true });
    createPointRenderer(gpuCanvas).then(gpu => {
      if (gpuLost) return;
      activate(gpuCanvas, gpu);
      flatCanvas.width = flatCanvas.height = 1;
    }).catch(usePoster);
  }

  function sync() {
    frame.classList.remove('has-pointer-light');
    if (!enabled()) {
      cancelAnimationFrame(request);
      request = 0; previous = 0;
      targetStrength = 0; state.strength = 0;
      if (document.body.classList.contains('reduce-motion')) frame.classList.remove('is-live');
      return;
    }
    if (!started) initialize();
    wake();
  }

  function move(event) {
    const lightOnly = document.body.classList.contains('portrait-light-only');
    if (!lightOnly && !enabled()) return;
    const bounds = frame.getBoundingClientRect();
    const x = event.clientX - bounds.left, y = event.clientY - bounds.top;
    const inside = x >= 0 && x <= bounds.width && y >= 0 && y <= bounds.height;
    if (lightOnly) {
      frame.style.setProperty('--light-x', x + 'px');
      frame.style.setProperty('--light-y', y + 'px');
      frame.classList.toggle('has-pointer-light', inside);
      return;
    }
    if (!targetStrength && state.strength < .12) { state.x = x; state.y = y; }
    targetX = x; targetY = y;
    targetStrength = inside ? 1 : 0;
    wake();
  }
  function release() { frame.classList.remove('has-pointer-light'); targetStrength = 0; wake(); }
  stage.addEventListener('pointerenter', move, { passive: true });
  stage.addEventListener('pointermove', move, { passive: true });
  stage.addEventListener('pointerdown', move, { passive: true });
  stage.addEventListener('pointerleave', release);
  stage.addEventListener('pointercancel', release);
  stage.addEventListener('pointerup', event => { if (event.pointerType !== 'mouse') release(); });
  document.addEventListener('site-motion-change', sync);
  document.addEventListener('visibilitychange', sync);
  window.addEventListener('pageshow', sync);
  if ('ResizeObserver' in window) new ResizeObserver(resize).observe(frame);
  else window.addEventListener('resize', resize);
  if ('IntersectionObserver' in window) {
    new IntersectionObserver(([entry]) => { inView = entry.isIntersecting; sync(); }).observe(stage);
  }
  resize(); sync();
}

const stage = document.getElementById('portrait-stage');
if (stage) mountPortrait(stage);
